import Expense, {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
} from "../models/expense.model.js";
import {
  ensureAllTrainerSalaryExpenses,
  generateUniqueCode,
  isValidObjectId,
  resolveDateRange,
} from "../utils/financeHelper.js";

/**
 * Add a new expense record.
 */
export const addExpense = async (req, res) => {
  try {
    const { title, category, amount, paymentMethod, expenseDate, description } =
      req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Expense title is required.",
      });
    }

    if (!category || !EXPENSE_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Valid expense category is required.",
      });
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0.",
      });
    }

    if (!paymentMethod || !EXPENSE_PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Valid payment method is required.",
      });
    }

    const parsedDate = expenseDate ? new Date(expenseDate) : new Date();
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid expense date.",
      });
    }

    const expense = await Expense.create({
      expenseId: generateUniqueCode("EXP"),
      title: title.trim(),
      category,
      amount: numericAmount,
      paymentMethod,
      expenseDate: parsedDate,
      description: description?.trim() || "",
    });

    return res.status(201).json({
      success: true,
      message: "Expense recorded successfully.",
      expense,
    });
  } catch (error) {
    console.error("Add Expense Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to record expense.",
    });
  }
};

/**
 * List expenses with search, category, payment method, date filters, summary, and pagination.
 */
export const getExpenseList = async (req, res) => {
  try {
    await ensureAllTrainerSalaryExpenses();

    const {
      search = "",
      category = "",
      paymentMethod = "",
      range = "",
      startDate = "",
      endDate = "",
      page = 1,
      limit = 10,
    } = req.query;

    const query = { isDeleted: false };

    if (category && category !== "All") {
      query.category = category;
    }

    if (paymentMethod && paymentMethod !== "All") {
      query.paymentMethod = paymentMethod;
    }

    const { startDate: resolvedStart, endDate: resolvedEnd } = resolveDateRange({
      range,
      startDate,
      endDate,
    });

    if (resolvedStart || resolvedEnd) {
      query.expenseDate = {};
      if (resolvedStart) query.expenseDate.$gte = resolvedStart;
      if (resolvedEnd) query.expenseDate.$lte = resolvedEnd;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { expenseId: regex },
        { title: regex },
        { category: regex },
        { description: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [expenses, total, totalAgg, categorySummary] = await Promise.all([
      Expense.find(query)
        .sort({ expenseDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Expense.countDocuments(query),
      Expense.aggregate([
        { $match: query },
        { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
      ]),
      Expense.aggregate([
        { $match: query },
        {
          $group: {
            _id: "$category",
            totalAmount: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalAmount: -1 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      expenses,
      totalExpenseAmount: totalAgg[0]?.totalAmount || 0,
      categorySummary: categorySummary.map((item) => ({
        category: item._id,
        totalAmount: item.totalAmount,
        count: item.count,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    console.error("Get Expense List Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch expenses.",
    });
  }
};

/**
 * Get a single expense by ID.
 */
export const getExpenseById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid expense ID.",
      });
    }

    const expense = await Expense.findOne({ _id: id, isDeleted: false });
    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found.",
      });
    }

    return res.status(200).json({
      success: true,
      expense,
    });
  } catch (error) {
    console.error("Get Expense By ID Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch expense.",
    });
  }
};

/**
 * Update an existing expense record.
 */
export const updateExpense = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid expense ID.",
      });
    }

    const expense = await Expense.findOne({ _id: id, isDeleted: false });
    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found.",
      });
    }

    const { title, category, amount, paymentMethod, expenseDate, description } =
      req.body;

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Expense title cannot be empty.",
        });
      }
      expense.title = title.trim();
    }

    if (category !== undefined) {
      if (!EXPENSE_CATEGORIES.includes(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid expense category.",
        });
      }
      expense.category = category;
    }

    if (amount !== undefined) {
      const numericAmount = Number(amount);
      if (isNaN(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "Amount must be greater than 0.",
        });
      }
      expense.amount = numericAmount;
    }

    if (paymentMethod !== undefined) {
      if (!EXPENSE_PAYMENT_METHODS.includes(paymentMethod)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method.",
        });
      }
      expense.paymentMethod = paymentMethod;
    }

    if (expenseDate !== undefined) {
      const parsedDate = new Date(expenseDate);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid expense date.",
        });
      }
      expense.expenseDate = parsedDate;
    }

    if (description !== undefined) {
      expense.description = description.trim();
    }

    await expense.save();

    return res.status(200).json({
      success: true,
      message: "Expense updated successfully.",
      expense,
    });
  } catch (error) {
    console.error("Update Expense Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update expense.",
    });
  }
};

/**
 * Soft-delete an expense record.
 */
export const deleteExpense = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid expense ID.",
      });
    }

    const expense = await Expense.findOne({ _id: id, isDeleted: false });
    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found.",
      });
    }

    expense.isDeleted = true;
    await expense.save();

    return res.status(200).json({
      success: true,
      message: "Expense deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Expense Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete expense.",
    });
  }
};
