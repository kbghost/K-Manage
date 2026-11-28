import { Types } from "mongoose";
import { randomUUID } from "node:crypto";
import { runTx } from "../../db/tx.js";
import { Business, Membership } from "../businesses/models.js";
import { User } from "../auth/models.js";
import { Subscription, BillingPayment } from "./models.js";
import { PlatformConfig } from "../admin/models.js";
import { AppError, forbidden, notFound } from "../../utils/errors.js";
import type { Env } from "../../config/env.js";
import { sendMail } from "../../utils/mailer.js";
import { TtlCache } from "../../utils/cache.js";

export const MONTHLY_PRICE = 7000;
export const TRIAL_DAYS = 21;

const DAY_MS = 24 * 60 * 60 * 1000;
const subCache = new TtlCache<NonNullable<Awaited<ReturnType<typeof ensureSubscription>>>>(15_000, 2000);
const configCache = new TtlCache<{
  trialDays: number;
  monthlyPrice: number;
  manualPaymentEnabled: boolean;
  paymentInstructions: string;
  mtnMomoNumber: string;
  moovMoneyNumber: string;
  celtiisNumber: string;
  supportPhone: string;
  supportEmail: string;
}>(60_000, 5);

export function invalidateSubscriptionCache(businessId: Types.ObjectId | string) {
  subCache.delete(String(businessId));
}

export function invalidatePlatformConfigCache() {
  configCache.clear();
}

export async function getPlatformConfig() {
  const cached = configCache.get("default");
  if (cached) return cached;
  let doc = await PlatformConfig.findOne({ key: "default" }).lean();
  if (!doc) {
    try {
      doc = (await PlatformConfig.create({ key: "default" })).toObject();
    } catch {
      doc = await PlatformConfig.findOne({ key: "default" }).lean();
    }
  }
  const value = {
    trialDays: doc?.trialDays ?? TRIAL_DAYS,
    monthlyPrice: doc?.monthlyPrice ?? MONTHLY_PRICE,
    manualPaymentEnabled: doc?.manualPaymentEnabled ?? true,
    paymentInstructions:
      doc?.paymentInstructions ??
      "Effectuez votre règlement Mobile Money puis soumettez votre demande ci-dessous. L'administrateur validera votre abonnement dès vérification.",
    mtnMomoNumber: doc?.mtnMomoNumber ?? "",
    moovMoneyNumber: doc?.moovMoneyNumber ?? "",
    celtiisNumber: doc?.celtiisNumber ?? "",
    supportPhone: doc?.supportPhone ?? "",
    supportEmail: doc?.supportEmail ?? "",
  };
  configCache.set("default", value);
  return value;
}

export function phoneForFedaPay(value: string): { number: number; country: string } {
  const digits = value.replace(/\D/g, "");
  const countryPrefixes = [
    { prefix: "00229", country: "bj" },
    { prefix: "229", country: "bj" },
    { prefix: "00225", country: "ci" },
    { prefix: "225", country: "ci" },
    { prefix: "00228", country: "tg" },
    { prefix: "228", country: "tg" },
    { prefix: "00221", country: "sn" },
    { prefix: "221", country: "sn" },
    { prefix: "00226", country: "bf" },
    { prefix: "226", country: "bf" },
    { prefix: "00223", country: "ml" },
    { prefix: "223", country: "ml" },
    { prefix: "00227", country: "ne" },
    { prefix: "227", country: "ne" },
  ];
  for (const { prefix, country } of countryPrefixes) {
    if (digits.startsWith(prefix)) {
      const local = digits.slice(prefix.length);
      if (/^\d{8,10}$/.test(local)) {
        return { number: Number(local), country };
      }
    }
  }
  if (/^\d{8,10}$/.test(digits)) {
    return { number: Number(digits), country: "bj" };
  }
  throw new AppError(400, "INVALID_PHONE", "Saisissez un numéro de téléphone valide (8 à 10 chiffres, avec ou sans indicatif pays).");
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

export function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function addOneMonth(date: Date) {
  return addMonths(date, 1);
}

function monthsCovered(from: Date, until: Date) {
  if (until <= from) return 0;
  let months = 0;
  while (addMonths(from, months) < until) months++;
  return months;
}

export function paidPeriodAfterPayment(
  paidAt: Date,
  trialEndsAt: Date,
  currentPeriodEndsAt?: Date | null,
  months = 1,
) {
  const startsAt = [paidAt, trialEndsAt, currentPeriodEndsAt]
    .filter((date): date is Date => date instanceof Date)
    .reduce((latest, date) => date > latest ? date : latest, paidAt);
  return { startsAt, endsAt: addMonths(startsAt, months) };
}

export async function ensureSubscription(businessId: Types.ObjectId, createdAt: Date, trialDays = TRIAL_DAYS) {
  const trialStartedAt = new Date(createdAt);
  const doc = await Subscription.findOneAndUpdate(
    { businessId },
    { $setOnInsert: { businessId, trialStartedAt, trialEndsAt: addDays(trialStartedAt, trialDays) } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  if (doc) subCache.set(String(businessId), doc);
  return doc;
}

export function subscriptionView(
  subscription: {
    trialStartedAt: Date;
    trialEndsAt: Date;
    currentPeriodStartsAt?: Date | null;
    currentPeriodEndsAt?: Date | null;
    manualSuspended?: boolean | null;
  },
  now = new Date(),
  monthlyPrice = MONTHLY_PRICE,
) {
  const suspendedByAdmin = !!subscription.manualSuspended;
  const paidUntil = subscription.currentPeriodEndsAt;
  const paidFrom = subscription.currentPeriodStartsAt;
  const paidPeriodActive = !suspendedByAdmin && !!paidUntil && paidUntil > now && (!paidFrom || paidFrom <= now);
  const status = suspendedByAdmin ? "expired" : paidPeriodActive ? "active" : subscription.trialEndsAt > now ? "trial" : "expired";
  const accessUntil = status === "active" ? paidUntil! : status === "trial" ? subscription.trialEndsAt : null;
  const daysRemaining = accessUntil ? Math.max(0, Math.ceil((accessUntil.getTime() - now.getTime()) / DAY_MS)) : 0;
  const coveredMonths = paidPeriodActive ? monthsCovered(paidFrom ?? now, paidUntil!) : 0;
  const remainingMonths = paidPeriodActive ? monthsCovered(now, paidUntil!) : 0;
  return {
    status,
    access: status !== "expired",
    suspendedByAdmin,
    trialStartedAt: subscription.trialStartedAt,
    trialEndsAt: subscription.trialEndsAt,
    currentPeriodStartsAt: paidFrom ?? null,
    currentPeriodEndsAt: paidUntil ?? null,
    accessUntil,
    daysRemaining,
    coveredMonths,
    remainingMonths,
    monthlyPrice,
    currency: "XOF" as const,
  };
}

export async function getOwnedBusiness(userId: Types.ObjectId, rawBusinessId: string, ownerOnly = false) {
  if (!Types.ObjectId.isValid(rawBusinessId)) throw new AppError(400, "BUSINESS_REQUIRED", "Commerce actif manquant");
  const business = await Business.findById(rawBusinessId);
  if (!business) throw notFound("Commerce introuvable");
  const membership = await Membership.findOne({ businessId: business._id, userId, status: "active" });
  if (!membership) throw notFound("Commerce introuvable");
  const isOwner = business.ownerId.equals(userId) && membership.role === "owner";
  if (ownerOnly && !isOwner) throw forbidden("Seul le propriétaire peut gérer l'abonnement.");
  return { business, isOwner };
}

type ProviderResponse = { data?: Record<string, unknown>; v1?: Record<string, unknown>; [key: string]: unknown };
function providerRecord(body: ProviderResponse) {
  const data = body.v1 ?? body.data ?? body;
  return data as Record<string, unknown>;
}

async function fedapayRequest(env: Env, path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  if (!env.FEDAPAY_SECRET_KEY) throw new AppError(503, "PAYMENT_NOT_CONFIGURED", "Le paiement en ligne n'est pas encore configuré.");
  const base = env.FEDAPAY_MODE === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1";
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${env.FEDAPAY_SECRET_KEY}`, Accept: "application/json", "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new AppError(502, "PAYMENT_PROVIDER_UNAVAILABLE", "FedaPay est temporairement indisponible. Réessayez dans quelques instants.");
  }
  const payload = (await response.json().catch(() => ({}))) as ProviderResponse;
  if (!response.ok) throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "FedaPay n'a pas pu démarrer le paiement. Vérifiez la configuration ou réessayez.");
  return providerRecord(payload);
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function existingCheckout(payment: Awaited<ReturnType<typeof BillingPayment.findOne>>) {
  if (payment?.status === "pending" && payment.checkoutUrl) {
    return { paymentUrl: payment.checkoutUrl, reference: payment.reference };
  }
  if (payment?.status === "pending") {
    throw new AppError(409, "PAYMENT_CHECKOUT_IN_PROGRESS", "La création du paiement est en cours. Réessayez dans quelques secondes.");
  }
  if (payment) {
    throw new AppError(409, "PAYMENT_CHECKOUT_FAILED", "Cette tentative de paiement a échoué. Relancez une nouvelle tentative.");
  }
  throw new AppError(500, "PAYMENT_CHECKOUT_STATE_MISSING", "Impossible de retrouver la tentative de paiement.");
}

export async function createCheckout(env: Env, input: {
  businessId: Types.ObjectId;
  subscriptionId: Types.ObjectId;
  businessName: string;
  fullName: string;
  email: string;
  phone: string;
  clientOrigin: string;
  idempotencyKey: string;
}) {
  const customerPhone = phoneForFedaPay(input.phone);
  const scopedIdempotencyKey = `${input.businessId.toString()}:${input.idempotencyKey}`;
  const existing = await BillingPayment.findOne({
    idempotencyKey: scopedIdempotencyKey,
  });
  if (existing) return existingCheckout(existing);

  const reference = `KM-${randomUUID()}`;
  let payment;
  try {
    payment = await BillingPayment.create({
      businessId: input.businessId,
      subscriptionId: input.subscriptionId,
      reference,
      idempotencyKey: scopedIdempotencyKey,
      amount: MONTHLY_PRICE,
      currency: "XOF",
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const replay = await BillingPayment.findOne({ idempotencyKey: scopedIdempotencyKey });
    if (!replay) throw error;
    return existingCheckout(replay);
  }
  const [firstName, ...lastName] = input.fullName.trim().split(/\s+/);
  try {
    const transaction = await fedapayRequest(env, "/transactions", {
      method: "POST",
      body: JSON.stringify({
        description: `Abonnement K-Manage ${input.businessName} (${reference})`,
        amount: MONTHLY_PRICE,
        currency: { iso: "XOF" },
        callback_url: `${input.clientOrigin.replace(/\/$/, "")}/billing?payment=${encodeURIComponent(reference)}`,
        customer: {
          firstname: firstName,
          lastname: lastName.join(" ") || firstName,
          email: input.email,
          phone_number: customerPhone,
        },
        custom_metadata: { k_manage_reference: reference },
      }),
    });
    const transactionId = transaction.id;
    if (transactionId === undefined || transactionId === null) throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "FedaPay n'a pas retourné de référence de transaction.");
    payment.providerTransactionId = String(transactionId);
    await payment.save();
    const token = await fedapayRequest(env, `/transactions/${encodeURIComponent(String(transactionId))}/token`, { method: "POST", body: JSON.stringify({}) });
    const paymentUrl = token.url ?? token.payment_url ?? (token.token ? `https://checkout.fedapay.com/${String(token.token)}` : undefined);
    let checkoutHost = "";
    if (typeof paymentUrl === "string") {
      try { checkoutHost = new URL(paymentUrl).hostname; } catch { /* URL fournisseur invalide */ }
    }
    if (typeof paymentUrl !== "string" || !paymentUrl.startsWith("https://") || !(checkoutHost === "fedapay.com" || checkoutHost.endsWith(".fedapay.com"))) {
      throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "FedaPay n'a pas retourné de lien de paiement valide.");
    }
    payment.checkoutUrl = paymentUrl;
    await payment.save();
    return { paymentUrl, reference };
  } catch (error) {
    await BillingPayment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "failed" } });
    throw error;
  }
}

export async function verifyWebhookAndApply(env: Env, payload: unknown): Promise<"paid" | "pending" | "failed" | "unknown"> {
  if (!payload || typeof payload !== "object") throw new AppError(400, "INVALID_WEBHOOK", "Notification de paiement invalide.");
  const record = payload as Record<string, unknown>;
  const data = (record.entity ?? record.data ?? record) as Record<string, unknown>;
  const rawId = data && typeof data === "object" ? data.id : undefined;
  if (rawId === undefined || rawId === null) throw new AppError(400, "INVALID_WEBHOOK", "Référence de transaction absente.");
  const payment = await BillingPayment.findOne({ providerTransactionId: String(rawId) });
  if (!payment) return "unknown";
  if (payment.status === "paid") return "paid";
  if (payment.status === "failed") return "failed";

  const providerTransaction = await fedapayRequest(env, `/transactions/${encodeURIComponent(String(rawId))}`);
  const currencyValue = providerTransaction.currency as Record<string, unknown> | string | undefined;
  const currency = typeof currencyValue === "string" ? currencyValue : currencyValue?.iso;
  const status = String(providerTransaction.status).toLowerCase();
  if (status !== "approved" || Number(providerTransaction.amount) !== payment.amount || currency !== payment.currency) {
    if (["declined", "canceled", "cancelled", "refunded"].includes(status)) {
      await BillingPayment.updateOne({ _id: payment._id, status: "pending" }, { $set: { status: "failed" } });
      return "failed";
    }
    return "pending";
  }

  const paidAt = new Date();
  await runTx(async (tx) => {
    const currentPayment = await BillingPayment.findOne({ _id: payment._id, status: "pending" }).session(tx.session ?? null);
    if (!currentPayment) return;
    const subscription = await Subscription.findById(currentPayment.subscriptionId).session(tx.session ?? null);
    if (!subscription) throw new AppError(500, "SUBSCRIPTION_MISSING", "Abonnement associé au paiement introuvable.");

    const paidPeriod = paidPeriodAfterPayment(paidAt, subscription.trialEndsAt, subscription.currentPeriodEndsAt);
    const marked = await tx.update(
      BillingPayment,
      { _id: currentPayment._id, status: "pending" },
      { $set: { status: "paid", paidAt } },
      { status: "pending", paidAt: undefined },
    );
    if (!marked) return;
    const updated = await tx.update(
      Subscription,
      { _id: subscription._id, currentPeriodEndsAt: subscription.currentPeriodEndsAt ?? null },
      { $set: { currentPeriodStartsAt: paidPeriod.startsAt, currentPeriodEndsAt: paidPeriod.endsAt } },
      {
        currentPeriodStartsAt: subscription.currentPeriodStartsAt,
        currentPeriodEndsAt: subscription.currentPeriodEndsAt,
      },
    );
    if (!updated) throw new AppError(500, "SUBSCRIPTION_UPDATE_FAILED", "Impossible de prolonger l'abonnement après le paiement.");
  });
  invalidateSubscriptionCache(payment.businessId);
  const confirmed = await BillingPayment.exists({ _id: payment._id, status: "paid" });
  return confirmed ? "paid" : "pending";
}

export async function subscriptionForBusiness(businessId: Types.ObjectId) {
  const cached = subCache.get(String(businessId));
  if (cached) return cached;
  const existing = await Subscription.findOne({ businessId }).lean();
  if (existing) {
    subCache.set(String(businessId), existing as never);
    return existing as NonNullable<Awaited<ReturnType<typeof ensureSubscription>>>;
  }
  const business = await Business.findById(businessId).select("createdAt").lean();
  if (!business) throw notFound("Commerce introuvable");
  const cfg = await getPlatformConfig();
  return ensureSubscription(business._id, business.createdAt, cfg.trialDays);
}

export async function createManualBillingRequest(input: {
  businessId: Types.ObjectId;
  userId: Types.ObjectId;
  months: number;
  paymentChannel: string;
  payerPhone: string;
  transactionRef?: string;
  note?: string;
  idempotencyKey?: string;
}) {
  const cfg = await getPlatformConfig();
  const subscription = await subscriptionForBusiness(input.businessId);
  const scopedKey = input.idempotencyKey ? `${input.businessId.toString()}:${input.idempotencyKey}` : undefined;
  if (scopedKey) {
    const existing = await BillingPayment.findOne({ idempotencyKey: scopedKey }).lean();
    if (existing) return existing;
  }
  const pendingCount = await BillingPayment.countDocuments({ businessId: input.businessId, status: "pending" });
  if (pendingCount >= 5) {
    throw new AppError(409, "TOO_MANY_PENDING", "Vous avez déjà plusieurs demandes en attente de validation. Contactez l'administrateur.");
  }
  const reference = `KM-MAN-${randomUUID().slice(0, 8).toUpperCase()}`;
  const amount = cfg.monthlyPrice * input.months;
  const payment = await BillingPayment.create({
    businessId: input.businessId,
    subscriptionId: subscription._id,
    reference,
    ...(scopedKey ? { idempotencyKey: scopedKey } : {}),
    method: "manual",
    paymentChannel: input.paymentChannel,
    payerPhone: input.payerPhone,
    transactionRef: input.transactionRef,
    note: input.note,
    months: input.months,
    amount,
    currency: "XOF",
    status: "pending",
    requestedBy: input.userId,
  });
  return payment.toObject();
}

export async function approveManualBillingRequest(paymentId: Types.ObjectId | string, adminUserId: Types.ObjectId) {
  const payment = await BillingPayment.findById(paymentId);
  if (!payment) throw notFound("Demande de paiement introuvable");
  if (payment.status === "paid") throw new AppError(409, "ALREADY_PAID", "Cette demande a déjà été validée.");
  if (payment.status !== "pending") throw new AppError(409, "INVALID_STATUS", "Seule une demande en attente peut être validée.");

  const subscription = await subscriptionForBusiness(payment.businessId);
  const now = new Date();
  const months = Math.max(1, payment.months ?? 1);
  const baseDate = subscription.currentPeriodEndsAt && subscription.currentPeriodEndsAt > now
    ? subscription.currentPeriodEndsAt
    : now;
  const nextEndsAt = addMonths(baseDate, months);
  const nextStartsAt = subscription.currentPeriodStartsAt && subscription.currentPeriodEndsAt && subscription.currentPeriodEndsAt > now
    ? subscription.currentPeriodStartsAt
    : now;

  await BillingPayment.updateOne(
    { _id: payment._id, status: "pending" },
    { $set: { status: "paid", paidAt: now, validatedAt: now, validatedBy: adminUserId } },
  );
  await Subscription.updateOne(
    { _id: subscription._id },
    { $set: { currentPeriodStartsAt: nextStartsAt, currentPeriodEndsAt: nextEndsAt, manualSuspended: false } },
  );
  invalidateSubscriptionCache(payment.businessId);
  return { businessId: payment.businessId, reference: payment.reference, amount: payment.amount, months, endsAt: nextEndsAt };
}

export async function rejectManualBillingRequest(paymentId: Types.ObjectId | string, adminUserId: Types.ObjectId, reason?: string) {
  const payment = await BillingPayment.findOneAndUpdate(
    { _id: paymentId, status: "pending" },
    { $set: { status: "rejected", validatedBy: adminUserId, validatedAt: new Date(), rejectedReason: reason || "Paiement non vérifié" } },
    { returnDocument: "after" },
  );
  if (!payment) throw new AppError(404, "NOT_FOUND", "Demande en attente introuvable");
  return payment.toObject();
}

export async function applyAdminSubscriptionAction(
  businessId: Types.ObjectId,
  adminUserId: Types.ObjectId,
  input: {
    action: "activate" | "extend_trial" | "suspend" | "unsuspend" | "expire";
    months?: number;
    days?: number;
    note?: string;
    recordPayment?: boolean;
    paymentChannel?: string;
  },
) {
  const sub = await subscriptionForBusiness(businessId);
  const now = new Date();
  if (input.action === "activate") {
    const months = input.months ?? 1;
    const base = sub.currentPeriodEndsAt && sub.currentPeriodEndsAt > now ? sub.currentPeriodEndsAt : now;
    const endsAt = input.days ? addDays(base, input.days) : addMonths(base, months);
    const startsAt = sub.currentPeriodStartsAt && sub.currentPeriodEndsAt && sub.currentPeriodEndsAt > now ? sub.currentPeriodStartsAt : now;
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { currentPeriodStartsAt: startsAt, currentPeriodEndsAt: endsAt, manualSuspended: false, ...(input.note !== undefined ? { adminNote: input.note } : {}) } },
    );
    if (input.recordPayment !== false) {
      const cfg = await getPlatformConfig();
      await BillingPayment.create({
        businessId,
        subscriptionId: sub._id,
        reference: `KM-ADM-${randomUUID().slice(0, 8).toUpperCase()}`,
        method: "manual",
        paymentChannel: input.paymentChannel || "Validation administrateur",
        note: input.note || "Activation manuelle par l'administrateur",
        months,
        amount: cfg.monthlyPrice * months,
        currency: "XOF",
        status: "paid",
        validatedBy: adminUserId,
        validatedAt: now,
        paidAt: now,
      });
    }
  } else if (input.action === "extend_trial") {
    const days = input.days ?? 7;
    const base = sub.trialEndsAt > now ? sub.trialEndsAt : now;
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { trialEndsAt: addDays(base, days), manualSuspended: false, ...(input.note !== undefined ? { adminNote: input.note } : {}) } },
    );
  } else if (input.action === "suspend") {
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { manualSuspended: true, ...(input.note !== undefined ? { adminNote: input.note } : {}) } },
    );
  } else if (input.action === "unsuspend") {
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { manualSuspended: false, ...(input.note !== undefined ? { adminNote: input.note } : {}) } },
    );
  } else if (input.action === "expire") {
    const past = new Date(now.getTime() - 1000);
    await Subscription.updateOne(
      { _id: sub._id },
      { $set: { trialEndsAt: past, currentPeriodEndsAt: past, ...(input.note !== undefined ? { adminNote: input.note } : {}) } },
    );
  }
  invalidateSubscriptionCache(businessId);
  const updated = await Subscription.findById(sub._id).lean();
  const cfg = await getPlatformConfig();
  return subscriptionView(updated!, new Date(), cfg.monthlyPrice);
}

export async function accountForPayment(userId: Types.ObjectId) {
  const user = await User.findById(userId);
  if (!user) throw notFound("Compte introuvable");
  return user;
}

export async function sendBillingReminders(env: Env, now = new Date()) {
  if (!env.SMTP_URL) return;
  const claimExpiredAt = new Date(now.getTime() - 30 * 60 * 1000);

  for (const daysBefore of [7, 1]) {
    const windowStart = new Date(now.getTime() + (daysBefore - 1) * DAY_MS);
    const windowEnd = new Date(now.getTime() + daysBefore * DAY_MS);
    const subscriptions = await Subscription.find({
      $or: [
        { trialEndsAt: { $gt: windowStart, $lte: windowEnd } },
        { currentPeriodEndsAt: { $gt: windowStart, $lte: windowEnd } },
      ],
    });

    for (const subscription of subscriptions) {
      const paidUntil = subscription.currentPeriodEndsAt;
      const paidFrom = subscription.currentPeriodStartsAt;
      const paidActive = !!paidUntil && paidUntil > now && (!paidFrom || paidFrom <= now);
      const deadline = paidActive ? paidUntil : subscription.trialEndsAt;
      if (deadline <= now || deadline <= windowStart || deadline > windowEnd) continue;

      const reminderKey = `${paidActive ? "subscription" : "trial"}:${deadline.toISOString()}:${daysBefore}`;
      const claim = await Subscription.findOneAndUpdate(
        {
          _id: subscription._id,
          lastBillingReminderKey: { $ne: reminderKey },
          $or: [
            { billingReminderClaimedAt: null },
            { billingReminderClaimedAt: { $exists: false } },
            { billingReminderClaimedAt: { $lt: claimExpiredAt } },
          ],
        },
        { $set: { billingReminderClaimKey: reminderKey, billingReminderClaimedAt: now } },
        { returnDocument: "after" },
      );
      if (!claim) continue;

      try {
        const business = await Business.findById(subscription.businessId).select("name ownerId isDemo");
        if (!business || business.isDemo) {
          await Subscription.updateOne(
            { _id: subscription._id, billingReminderClaimKey: reminderKey },
            { $set: { lastBillingReminderKey: reminderKey }, $unset: { billingReminderClaimKey: 1, billingReminderClaimedAt: 1 } },
          );
          continue;
        }
        const owner = await User.findById(business.ownerId).select("email fullName isActive");
        if (!owner?.isActive || !owner.email) {
          throw new Error(`Impossible de trouver le propriétaire actif de la boutique ${business._id}`);
        }

        const label = paidActive ? "votre abonnement" : "votre période d’essai";
        const sent = await sendMail(
          env,
          owner.email,
          `K-Manage : ${label} se termine dans ${daysBefore} jour${daysBefore > 1 ? "s" : ""}`,
          `Bonjour ${owner.fullName},\n\n${label} de la boutique « ${business.name} » se termine le ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Porto-Novo" }).format(deadline)}.\n\n${paidActive ? "Renouvelez votre abonnement" : "Activez votre abonnement si vous souhaitez continuer à utiliser K-Manage après l’essai"} depuis la page Abonnement : ${env.CLIENT_ORIGIN}/billing.\n\nTarif : ${new Intl.NumberFormat("fr-FR").format(MONTHLY_PRICE)} FCFA par mois. Le renouvellement est manuel ; aucun prélèvement automatique ne sera effectué.\n\nL’équipe K-Manage`,
        );
        if (!sent) throw new Error("SMTP non configuré pour l’envoi des rappels d’abonnement.");
        await Subscription.updateOne(
          { _id: subscription._id, billingReminderClaimKey: reminderKey },
          { $set: { lastBillingReminderKey: reminderKey }, $unset: { billingReminderClaimKey: 1, billingReminderClaimedAt: 1 } },
        );
      } catch (error) {
        await Subscription.updateOne(
          { _id: subscription._id, billingReminderClaimKey: reminderKey },
          { $unset: { billingReminderClaimKey: 1, billingReminderClaimedAt: 1 } },
        );
        console.error("Échec de l’envoi d’un rappel d’abonnement K-Manage.", error);
      }
    }
  }
}

export function startBillingReminderJob(env: Env) {
  if (!env.SMTP_URL) {
    console.info("Rappels d’abonnement désactivés : SMTP_URL n’est pas configuré.");
    return;
  }
  const run = () => {
    void sendBillingReminders(env).catch((error: unknown) => {
      console.error("Échec du traitement des rappels d’abonnement.", error);
    });
  };
  run();
  const timer = setInterval(run, 6 * 60 * 60 * 1000);
  timer.unref();
}
