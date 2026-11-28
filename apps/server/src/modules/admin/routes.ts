import { Router, type RequestHandler } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { ah } from "../../utils/async-handler.js";
import { requireAuth, invalidateUserAuthCache } from "../../middleware/auth.js";
import { AppError, forbidden, notFound } from "../../utils/errors.js";
import { send } from "../../utils/http.js";
import { escapeRegex, oid, pageQuery } from "../../utils/pagination.js";
import { User } from "../auth/models.js";
import { Business, Membership } from "../businesses/models.js";
import { Subscription, BillingPayment } from "../billing/models.js";
import { Customer } from "../parties/models.js";
import { Payment, Sale } from "../sales/models.js";
import { PlatformConfig } from "./models.js";
import {
  applyAdminSubscriptionAction,
  approveManualBillingRequest,
  rejectManualBillingRequest,
  getPlatformConfig,
  invalidatePlatformConfigCache,
  subscriptionView,
} from "../billing/service.js";

const requirePlatformAdmin: RequestHandler = (req, _res, next) =>
  req.auth?.isPlatformAdmin ? next() : next(forbidden("Reserve aux administrateurs de la plateforme"));

const subscriptionActionSchema = z.object({
  action: z.enum(["activate", "extend_trial", "suspend", "unsuspend", "expire"]),
  days: z.coerce.number().int().min(1).max(365).optional(),
  months: z.coerce.number().int().min(1).max(36).optional(),
  note: z.string().trim().max(300).optional(),
});

type CustomerSalesSummary = {
  _id: { customerId: Types.ObjectId; businessId: Types.ObjectId };
  completedSales: number;
  totalSpent: number;
  balance: number;
};

async function getCustomerSalesSummary(customerIds: Types.ObjectId[], businessIds: Types.ObjectId[]) {
  if (customerIds.length === 0) return new Map<string, Omit<CustomerSalesSummary, "_id">>();
  const rows = await Sale.aggregate<CustomerSalesSummary>([
    { $match: { customerId: { $in: customerIds }, businessId: { $in: businessIds } } },
    {
      $group: {
        _id: { customerId: "$customerId", businessId: "$businessId" },
        completedSales: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        totalSpent: {
          $sum: {
            $cond: [
              { $eq: ["$status", "completed"] },
              { $max: [0, { $subtract: ["$total", { $ifNull: ["$refundedTotal", 0] }] }] },
              0,
            ],
          },
        },
        balance: {
          $sum: {
            $cond: [
              { $eq: ["$status", "completed"] },
              {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $subtract: ["$total", { $ifNull: ["$refundedTotal", 0] }] },
                      { $ifNull: ["$paidAmount", 0] },
                    ],
                  },
                ],
              },
              0,
            ],
          },
        },
      },
    },
  ]);
  return new Map(
    rows.map(({ _id, ...summary }) => [`${String(_id.businessId)}:${String(_id.customerId)}`, summary]),
  );
}

/**
 * Administration de plateforme : volumes et etat des comptes UNIQUEMENT.
 * Aucune donnee commerciale privee (ventes, clients, stocks...) n'est exposee ici.
 */
export function adminRouter() {
  const r = Router();
  r.use(requireAuth, requirePlatformAdmin);

  /* ─── Statistiques globales ─── */
  r.get(
    "/stats",
    ah(async (_req, res) => {
      const now = new Date();
      const [users, businesses, memberships, pendingPayments, paidPayments, subscriptions, totalRevenueAgg] =
        await Promise.all([
          User.countDocuments(),
          Business.countDocuments(),
          Membership.countDocuments(),
          BillingPayment.countDocuments({ status: "pending" }),
          BillingPayment.countDocuments({ status: "paid" }),
          Subscription.find({})
            .select("trialStartedAt trialEndsAt currentPeriodStartsAt currentPeriodEndsAt manualSuspended")
            .lean(),
          BillingPayment.aggregate([
            { $match: { status: "paid" } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ]),
        ]);

      const stats = { trial: 0, active: 0, expired: 0, suspended: 0 };
      for (const sub of subscriptions) {
        if (sub.manualSuspended) {
          stats.suspended++;
          continue;
        }
        const view = subscriptionView(sub, now);
        if (view.status === "active") stats.active++;
        else if (view.status === "trial") stats.trial++;
        else stats.expired++;
      }

      send(res, {
        users,
        businesses,
        memberships,
        pendingPayments,
        paidPayments,
        totalRevenue: (totalRevenueAgg[0]?.total as number | undefined) ?? 0,
        subscriptions: stats,
      });
    }),
  );

  /* ─── Liste des utilisateurs ─── */
  r.get(
    "/users",
    ah(async (req, res) => {
      const page = Math.max(1, Number(req.query["page"]) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query["limit"]) || 25));
      const q = String(req.query["q"] || "").trim();

      const filter: Record<string, unknown> = {};
      if (q) {
        filter["$or"] = [
          { email: { $regex: q, $options: "i" } },
          { fullName: { $regex: q, $options: "i" } },
        ];
      }

      const [total, users] = await Promise.all([
        User.countDocuments(filter),
        User.find(filter)
          .select("email fullName phone isActive isPlatformAdmin createdAt lastLoginAt")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
      ]);

      const userIds = users.map((u) => u._id);
      const membershipCounts = await Membership.aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]);
      const countMap = new Map(membershipCounts.map((m) => [String(m._id), m.count as number]));

      send(res, {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
        users: users.map((u) => ({
          ...u,
          businessCount: countMap.get(String(u._id)) ?? 0,
        })),
      });
    }),
  );

  /* ─── Détail utilisateur ─── */
  r.get(
    "/users/:id",
    ah(async (req, res) => {
      const user = await User.findById(String(req.params["id"]))
        .select("email fullName phone isActive isPlatformAdmin createdAt lastLoginAt")
        .lean();
      if (!user) throw notFound("Utilisateur introuvable");

      const memberships = await Membership.find({ userId: user._id })
        .select("businessId role createdAt")
        .lean();
      const businessIds = memberships.map((m) => m.businessId);
      const [businesses, subscriptions] = await Promise.all([
        Business.find({ _id: { $in: businessIds } })
          .select("name currency address phone email createdAt ownerId")
          .lean(),
        Subscription.find({ businessId: { $in: businessIds } })
          .select("businessId trialStartedAt trialEndsAt currentPeriodStartsAt currentPeriodEndsAt manualSuspended")
          .lean(),
      ]);

      const bizMap = new Map(businesses.map((b) => [String(b._id), b]));
      const subMap = new Map(subscriptions.map((s) => [String(s.businessId), s]));

      send(res, {
        ...user,
        businesses: memberships.map((m) => {
          const sub = subMap.get(String(m.businessId));
          return {
            id: String(m.businessId),
            ...bizMap.get(String(m.businessId)),
            role: m.role,
            memberSince: m.createdAt,
            subscription: sub ? subscriptionView(sub) : null,
          };
        }),
      });
    }),
  );

  /* ─── Répertoire global des clients finaux (lecture seule) ─── */
  r.get(
    "/customers",
    ah(async (req, res) => {
      const filters = pageQuery.extend({
        businessId: oid.optional(),
        status: z.enum(["active", "archived", "all"]).default("all"),
      }).parse(req.query);
      const filter: Record<string, unknown> = {};
      if (filters.businessId) filter.businessId = filters.businessId;
      if (filters.status !== "all") filter.status = filters.status;
      if (filters.q) {
        const search = new RegExp(escapeRegex(filters.q), "i");
        filter.$or = [{ name: search }, { phone: search }, { email: search }];
      }

      const [customers, total] = await Promise.all([
        Customer.find(filter)
          .select("businessId name phone email address notes status createdAt updatedAt")
          .sort({ createdAt: -1, _id: -1 })
          .skip((filters.page - 1) * filters.limit)
          .limit(filters.limit)
          .lean(),
        Customer.countDocuments(filter),
      ]);
      const businessIds = [...new Map(customers.map((customer) => [String(customer.businessId), customer.businessId])).values()];
      const [businesses, salesSummary] = await Promise.all([
        Business.find({ _id: { $in: businessIds } }).select("name").lean(),
        getCustomerSalesSummary(customers.map((customer) => customer._id), businessIds),
      ]);
      const businessNames = new Map(businesses.map((business) => [String(business._id), business.name]));

      send(res, {
        total,
        page: filters.page,
        limit: filters.limit,
        pages: Math.max(1, Math.ceil(total / filters.limit)),
        customers: customers.map((customer) => ({
          ...customer,
          businessName: businessNames.get(String(customer.businessId)) ?? "Boutique introuvable",
          summary: salesSummary.get(`${String(customer.businessId)}:${String(customer._id)}`) ?? {
            completedSales: 0,
            totalSpent: 0,
            balance: 0,
          },
        })),
      });
    }),
  );

  r.get(
    "/customers/:id",
    ah(async (req, res) => {
      const id = oid.parse(String(req.params["id"]));
      const history = z.object({
        salesPage: z.coerce.number().int().min(1).default(1),
        paymentsPage: z.coerce.number().int().min(1).default(1),
      }).parse(req.query);
      const historyLimit = 25;
      const customer = await Customer.findById(id)
        .select("businessId name phone email address notes status createdAt updatedAt")
        .lean();
      if (!customer) throw notFound("Client introuvable");

      const [business, salesSummary, sales, salesTotal, payments, paymentsTotal] = await Promise.all([
        Business.findById(customer.businessId).select("name").lean(),
        getCustomerSalesSummary([customer._id], [customer.businessId]),
        Sale.find({ businessId: customer.businessId, customerId: customer._id })
          .select("number lines.name lines.sku lines.quantityMilli lines.unitPrice lines.total lines.refundedQtyMilli lines.refundedValue subtotal discount total paidAmount refundedTotal status createdAt refunds.date refunds.reason refunds.value refunds.cashRefund")
          .sort({ createdAt: -1 })
          .skip((history.salesPage - 1) * historyLimit)
          .limit(historyLimit)
          .lean(),
        Sale.countDocuments({ businessId: customer.businessId, customerId: customer._id }),
        Payment.find({ businessId: customer.businessId, customerId: customer._id })
          .select("kind direction method amount saleId note createdAt")
          .sort({ createdAt: -1 })
          .skip((history.paymentsPage - 1) * historyLimit)
          .limit(historyLimit)
          .lean(),
        Payment.countDocuments({ businessId: customer.businessId, customerId: customer._id }),
      ]);

      send(res, {
        customer,
        business: business ? { id: String(business._id), name: business.name } : null,
        summary: salesSummary.get(`${String(customer.businessId)}:${String(customer._id)}`) ?? {
          completedSales: 0,
          totalSpent: 0,
          balance: 0,
        },
        salesMeta: {
          total: salesTotal,
          page: history.salesPage,
          pages: Math.max(1, Math.ceil(salesTotal / historyLimit)),
        },
        sales,
        paymentsMeta: {
          total: paymentsTotal,
          page: history.paymentsPage,
          pages: Math.max(1, Math.ceil(paymentsTotal / historyLimit)),
        },
        payments,
      });
    }),
  );

  /* ─── Modifier un utilisateur ─── */
  r.patch(
    "/users/:id",
    ah(async (req, res) => {
      const user = await User.findById(String(req.params["id"]));
      if (!user) throw notFound("Utilisateur introuvable");

      const { isActive, isPlatformAdmin } = req.body as {
        isActive?: boolean;
        isPlatformAdmin?: boolean;
      };

      if (isActive !== undefined) user.isActive = isActive;
      if (isPlatformAdmin !== undefined) user.isPlatformAdmin = isPlatformAdmin;

      await user.save();
      invalidateUserAuthCache(user._id);
      send(res, { id: String(user._id), isActive: user.isActive, isPlatformAdmin: user.isPlatformAdmin });
    }),
  );

  /* ─── Liste des commerces ─── */
  r.get(
    "/businesses",
    ah(async (req, res) => {
      const page = Math.max(1, Number(req.query["page"]) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query["limit"]) || 25));
      const q = String(req.query["q"] || "").trim();
      const statusFilter = req.query["status"] as string | undefined;

      const filter: Record<string, unknown> = {};
      if (q) filter["name"] = { $regex: q, $options: "i" };

      const [total, businesses] = await Promise.all([
        Business.countDocuments(filter),
        Business.find(filter)
          .select("name currency createdAt ownerId")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
      ]);

      const bizIds = businesses.map((b) => b._id);
      const ownerIds = businesses.map((b) => b.ownerId);

      const [owners, subscriptions] = await Promise.all([
        User.find({ _id: { $in: ownerIds } }).select("email fullName").lean(),
        Subscription.find({ businessId: { $in: bizIds } })
          .select("businessId trialStartedAt trialEndsAt currentPeriodStartsAt currentPeriodEndsAt manualSuspended")
          .lean(),
      ]);

      const ownerMap = new Map(owners.map((u) => [String(u._id), u]));
      const subMap = new Map(subscriptions.map((s) => [String(s.businessId), s]));

      const now = new Date();
      let results = businesses.map((b) => {
        const sub = subMap.get(String(b._id));
        const owner = ownerMap.get(String(b.ownerId));

        let subStatus = "none";
        if (sub) {
          subStatus = sub.manualSuspended ? "suspended" : subscriptionView(sub, now).status;
        }

        return {
          ...b,
          ownerEmail: owner?.email,
          ownerName: owner?.fullName,
          subscriptionStatus: subStatus,
          trialEndsAt: sub?.trialEndsAt ?? null,
          currentPeriodEndsAt: sub?.currentPeriodEndsAt ?? null,
        };
      });

      if (statusFilter) results = results.filter((b) => b.subscriptionStatus === statusFilter);

      send(res, {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
        businesses: results,
      });
    }),
  );

  /* ─── Détail d'un commerce ─── */
  r.get(
    "/businesses/:id",
    ah(async (req, res) => {
      const business = await Business.findById(String(req.params["id"]))
        .select("name currency address phone email createdAt ownerId")
        .lean();
      if (!business) throw notFound("Commerce introuvable");

      const [owner, subscription, payments, memberCount] = await Promise.all([
        User.findById(business.ownerId).select("email fullName phone").lean(),
        Subscription.findOne({ businessId: business._id }).lean(),
        BillingPayment.find({ businessId: business._id })
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        Membership.countDocuments({ businessId: business._id }),
      ]);

      send(res, {
        ...business,
        owner,
        subscription: subscription
          ? {
              ...subscriptionView(subscription),
              manualSuspended: subscription.manualSuspended,
              adminNote: subscription.adminNote,
            }
          : null,
        payments,
        memberCount,
      });
    }),
  );

  /* ─── Action sur abonnement d'un commerce ─── */
  r.post(
    "/businesses/:id/subscription",
    ah(async (req, res) => {
      const business = await Business.findById(String(req.params["id"])).select("_id").lean();
      if (!business) throw notFound("Commerce introuvable");

      const parsed = subscriptionActionSchema.parse(req.body);
      const result = await applyAdminSubscriptionAction(business._id, req.auth!.userId, parsed);
      send(res, result);
    }),
  );

  /* ─── Liste des paiements manuels ─── */
  r.get(
    "/payments",
    ah(async (req, res) => {
      const page = Math.max(1, Number(req.query["page"]) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query["limit"]) || 25));
      const statusFilter = req.query["status"] as string | undefined;

      const filter: Record<string, unknown> = { method: "manual" };
      if (statusFilter) filter["status"] = statusFilter;

      const [total, payments] = await Promise.all([
        BillingPayment.countDocuments(filter),
        BillingPayment.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
      ]);

      const bizIds = [...new Set(payments.map((p) => String(p.businessId)))];
      const userIds = [
        ...new Set([
          ...payments.filter((p) => p.requestedBy).map((p) => String(p.requestedBy)),
          ...payments.filter((p) => p.validatedBy).map((p) => String(p.validatedBy)),
        ]),
      ];

      const [businesses, users] = await Promise.all([
        Business.find({ _id: { $in: bizIds } }).select("name").lean(),
        User.find({ _id: { $in: userIds } }).select("email fullName").lean(),
      ]);

      const bizMap = new Map(businesses.map((b) => [String(b._id), b.name]));
      const userMap = new Map(users.map((u) => [String(u._id), { email: u.email, fullName: u.fullName }]));

      send(res, {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
        payments: payments.map((p) => ({
          ...p,
          businessName: bizMap.get(String(p.businessId)) ?? "—",
          requestedByUser: p.requestedBy ? userMap.get(String(p.requestedBy)) : null,
          validatedByUser: p.validatedBy ? userMap.get(String(p.validatedBy)) : null,
        })),
      });
    }),
  );

  /* ─── Approuver un paiement ─── */
  r.post(
    "/payments/:id/approve",
    ah(async (req, res) => {
      const result = await approveManualBillingRequest(String(req.params["id"]), req.auth!.userId);
      send(res, result);
    }),
  );

  /* ─── Rejeter un paiement ─── */
  r.post(
    "/payments/:id/reject",
    ah(async (req, res) => {
      const { reason } = req.body as { reason?: string };
      const result = await rejectManualBillingRequest(String(req.params["id"]), req.auth!.userId, reason);
      send(res, result);
    }),
  );

  /* ─── Configuration de la plateforme ─── */
  r.get(
    "/config",
    ah(async (_req, res) => {
      const config = await getPlatformConfig();
      send(res, config);
    }),
  );

  r.patch(
    "/config",
    ah(async (req, res) => {
      const allowed = [
        "trialDays",
        "monthlyPrice",
        "manualPaymentEnabled",
        "paymentInstructions",
        "mtnMomoNumber",
        "moovMoneyNumber",
        "celtiisNumber",
        "supportPhone",
        "supportEmail",
      ] as const;

      const body = req.body as Record<string, unknown>;
      const update: Record<string, unknown> = {};
      for (const key of allowed) {
        if (body[key] !== undefined) update[key] = body[key];
      }

      if (Object.keys(update).length === 0) {
        throw new AppError(400, "BAD_REQUEST", "Aucun champ valide a mettre a jour");
      }

      await PlatformConfig.findOneAndUpdate(
        { key: "default" },
        { $set: update },
        { upsert: true, new: true },
      );
      invalidatePlatformConfigCache();

      const config = await getPlatformConfig();
      send(res, config);
    }),
  );

  return r;
}
