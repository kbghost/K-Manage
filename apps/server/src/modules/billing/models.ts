import { Schema, model } from "mongoose";

const subscriptionSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, unique: true },
    trialStartedAt: { type: Date, required: true },
    trialEndsAt: { type: Date, required: true },
    currentPeriodStartsAt: { type: Date },
    currentPeriodEndsAt: { type: Date },
    manualSuspended: { type: Boolean, default: false },
    adminNote: { type: String, maxlength: 300 },
    lastBillingReminderKey: { type: String },
    billingReminderClaimKey: { type: String },
    billingReminderClaimedAt: { type: Date },
  },
  { timestamps: true },
);
export const Subscription = model("Subscription", subscriptionSchema);

const paymentSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription", required: true },
    reference: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, unique: true, sparse: true, maxlength: 160 },
    providerTransactionId: { type: String, unique: true, sparse: true },
    checkoutUrl: { type: String },
    method: { type: String, enum: ["manual", "fedapay"], default: "manual" },
    paymentChannel: { type: String, trim: true, maxlength: 60 },
    payerPhone: { type: String, trim: true, maxlength: 30 },
    transactionRef: { type: String, trim: true, maxlength: 120 },
    note: { type: String, trim: true, maxlength: 300 },
    months: { type: Number, default: 1, min: 1, max: 24 },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, enum: ["XOF"] },
    status: { type: String, enum: ["pending", "paid", "failed", "rejected"], default: "pending" },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User" },
    validatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    validatedAt: { type: Date },
    rejectedReason: { type: String, trim: true, maxlength: 300 },
    paidAt: { type: Date },
  },
  { timestamps: true },
);
paymentSchema.index({ status: 1, createdAt: -1 });
export const BillingPayment = model("BillingPayment", paymentSchema);
