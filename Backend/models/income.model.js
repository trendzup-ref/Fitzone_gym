import mongoose from "mongoose";

export const INCOME_TYPES = [
  "Membership Payment",
  "Membership Renewal",
  "Other Income",
];

export const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Credit Card",
  "Debit Card",
  "Bank Transfer",
  "Other",
];

const incomeSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Member",
      default: null,
    },

    incomeType: {
      type: String,
      enum: INCOME_TYPES,
      required: [true, "Income type is required"],
    },

    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0.01, "Amount must be greater than 0"],
    },

    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: [true, "Payment method is required"],
    },

    paymentDate: {
      type: Date,
      required: [true, "Payment date is required"],
      default: Date.now,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["Completed", "Pending", "Cancelled"],
      default: "Completed",
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

incomeSchema.index({ paymentDate: -1 });
incomeSchema.index({ member: 1 });
incomeSchema.index({ isDeleted: 1, status: 1 });

const Income = mongoose.model("Income", incomeSchema);

export default Income;
