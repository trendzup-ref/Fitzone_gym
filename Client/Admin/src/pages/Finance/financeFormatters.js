export const formatINR = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatDate = (date) => {
  if (!date) return "N/A";
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const toInputDate = (date = new Date()) => {
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return "";
  return parsed.toISOString().split("T")[0];
};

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

export const EXPENSE_CATEGORIES = [
  "Staff Salaries",
  "Equipment Purchases",
  "Electricity Bills",
  "Rent",
  "Maintenance",
  "Other Expenses",
];
