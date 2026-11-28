import { Schema, model } from "mongoose";

const platformConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    trialDays: { type: Number, default: 21, min: 1, max: 365 },
    monthlyPrice: { type: Number, default: 7000, min: 0 },
    manualPaymentEnabled: { type: Boolean, default: true },
    paymentInstructions: {
      type: String,
      maxlength: 600,
      default: "Effectuez votre règlement Mobile Money puis soumettez votre demande ci-dessous. L'administrateur validera votre abonnement dès vérification.",
    },
    mtnMomoNumber: { type: String, trim: true, maxlength: 40, default: "" },
    moovMoneyNumber: { type: String, trim: true, maxlength: 40, default: "" },
    celtiisNumber: { type: String, trim: true, maxlength: 40, default: "" },
    supportPhone: { type: String, trim: true, maxlength: 40, default: "" },
    supportEmail: { type: String, trim: true, maxlength: 120, default: "" },
  },
  { timestamps: true },
);

export const PlatformConfig = model("PlatformConfig", platformConfigSchema);
