import mongoose from "mongoose";

export const EXPENSE_CATEGORIES = [
  "Staff Salaries",
  "Equipment Purchases",
  "Electricity Bills",
  "Rent",
  "Maintenance",
  "Other Expenses",
];

export const EXPENSE_PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Credit Card",
  "Debit Card",
  "Bank Transfer",
  "Other",
];

const expenseSchema = new mongoose.Schema(
  {
    expenseId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    title: {
      type: String,
      required: [true, "Expense title is required"],
      trim: true,
    },

    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      required: [true, "Expense category is required"],
    },

    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [0.01, "Amount must be greater than 0"],
    },

    paymentMethod: {
      type: String,
      enum: EXPENSE_PAYMENT_METHODS,
      required: [true, "Payment method is required"],
    },

    expenseDate: {
      type: Date,
      required: [true, "Expense date is required"],
      default: Date.now,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trainer",
      default: null,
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

expenseSchema.index({ expenseDate: -1 });
expenseSchema.index({ category: 1 });
expenseSchema.index({ isDeleted: 1 });

const Expense = mongoose.model("Expense", expenseSchema);

export default Expense;
