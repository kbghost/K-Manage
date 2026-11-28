import { Router } from "express";
import { z } from "zod";
import type { Env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { ah } from "../../utils/async-handler.js";
import { AppError } from "../../utils/errors.js";
import {
  accountForPayment,
  createCheckout,
  createManualBillingRequest,
  ensureSubscription,
  getOwnedBusiness,
  getPlatformConfig,
  subscriptionForBusiness,
  subscriptionView,
  verifyWebhookAndApply,
} from "./service.js";
import { BillingPayment } from "./models.js";

const phoneSchema = z.string().trim().min(6, "Saisissez un numéro de téléphone valide").max(30);
const manualRequestSchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(1),
  paymentChannel: z.string().trim().min(2, "Choisissez un moyen de paiement").max(60),
  payerPhone: phoneSchema,
  transactionRef: z.string().trim().max(120).optional(),
  note: z.string().trim().max(300).optional(),
});

export function billingRouter(env: Env) {
  const router = Router();

  router.get("/current", requireAuth, ah(async (req, res) => {
    const [{ business, isOwner }, cfg] = await Promise.all([
      getOwnedBusiness(req.auth!.userId, req.get("x-business-id") ?? ""),
      getPlatformConfig(),
    ]);
    const [subscription, payments] = await Promise.all([
      subscriptionForBusiness(business._id),
      BillingPayment.find({ businessId: business._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .select("reference method paymentChannel payerPhone transactionRef months amount currency status paidAt createdAt rejectedReason")
        .lean(),
    ]);
    res.json({
      data: {
        ...subscriptionView(subscription, new Date(), cfg.monthlyPrice),
        trialDays: cfg.trialDays,
        businessName: business.name,
        isOwner,
        paymentConfigured: !!env.FEDAPAY_SECRET_KEY,
        remindersConfigured: !!env.SMTP_URL,
        manualPayment: {
          enabled: cfg.manualPaymentEnabled,
          instructions: cfg.paymentInstructions,
          mtnMomoNumber: cfg.mtnMomoNumber,
          moovMoneyNumber: cfg.moovMoneyNumber,
          celtiisNumber: cfg.celtiisNumber,
          supportPhone: cfg.supportPhone,
          supportEmail: cfg.supportEmail,
        },
        payments: payments.map((payment) => ({
          id: String(payment._id),
          reference: payment.reference,
          method: payment.method ?? "manual",
          paymentChannel: payment.paymentChannel,
          payerPhone: payment.payerPhone,
          transactionRef: payment.transactionRef,
          months: payment.months ?? 1,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
          paidAt: payment.paidAt,
          createdAt: payment.createdAt,
          rejectedReason: payment.rejectedReason,
        })),
      },
    });
  }));

  router.post("/request-manual", requireAuth, ah(async (req, res) => {
    const body = manualRequestSchema.parse(req.body);
    const idempotencyKey = req.get("idempotency-key")?.trim();
    const { business } = await getOwnedBusiness(req.auth!.userId, req.get("x-business-id") ?? "", true);
    const payment = await createManualBillingRequest({
      businessId: business._id,
      userId: req.auth!.userId,
      months: body.months,
      paymentChannel: body.paymentChannel,
      payerPhone: body.payerPhone,
      transactionRef: body.transactionRef || undefined,
      note: body.note || undefined,
      idempotencyKey: idempotencyKey && idempotencyKey.length >= 8 ? idempotencyKey : undefined,
    });
    res.status(201).json({
      data: {
        id: String(payment._id),
        reference: payment.reference,
        status: payment.status,
        amount: payment.amount,
        months: payment.months,
      },
    });
  }));

  router.post("/checkout", requireAuth, ah(async (req, res) => {
    const { phone } = z.object({ phone: phoneSchema }).parse(req.body);
    const idempotencyKey = z.string().trim().min(8).max(128).parse(req.get("idempotency-key"));
    const { business } = await getOwnedBusiness(req.auth!.userId, req.get("x-business-id") ?? "", true);
    const user = await accountForPayment(req.auth!.userId);
    const subscription = await ensureSubscription(business._id, business.createdAt);
    const checkout = await createCheckout(env, {
      businessId: business._id,
      subscriptionId: subscription._id,
      businessName: business.name,
      fullName: user.fullName,
      email: user.email,
      phone,
      clientOrigin: env.CLIENT_ORIGIN,
      idempotencyKey,
    });
    res.status(201).json({ data: checkout });
  }));

  router.post("/webhook", ah(async (req, res) => {
    await verifyWebhookAndApply(env, req.body);
    res.status(204).end();
  }));

  router.post("/refresh", requireAuth, ah(async (req, res) => {
    const { business } = await getOwnedBusiness(req.auth!.userId, req.get("x-business-id") ?? "");
    if (!env.FEDAPAY_SECRET_KEY) throw new AppError(503, "PAYMENT_NOT_CONFIGURED", "Le paiement en ligne n'est pas encore configuré.");
    const { reference } = z.object({ reference: z.string().trim().min(8).max(100).optional() }).parse(req.body);
    const payment = reference
      ? await BillingPayment.findOne({ businessId: business._id, reference })
      : await BillingPayment.findOne({ businessId: business._id, status: "pending" }).sort({ createdAt: -1 });
    const paymentStatus = payment?.providerTransactionId
      ? await verifyWebhookAndApply(env, { entity: { id: payment.providerTransactionId } })
      : payment?.status ?? "unknown";
    const subscription = await subscriptionForBusiness(business._id);
    res.json({ data: { ...subscriptionView(subscription), paymentStatus } });
  }));

  return router;
}
