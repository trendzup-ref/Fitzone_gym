import Income, { PAYMENT_METHODS } from "../models/income.model.js";
import Expense from "../models/expense.model.js";
import Member from "../models/member.model.js";
import {
  computePaymentStatus,
  ensureAllTrainerSalaryExpenses,
  generateUniqueCode,
  isValidObjectId,
  resolveDateRange,
  runWithOptionalTransaction,
  syncMemberPaymentSummary,
} from "../utils/financeHelper.js";

/**
 * Compute pending balance info for a populated member document.
 */
const formatMemberPaymentInfo = (member) => {
  const planPrice = member.membership?.price || 0;
  const totalFee =
    member.totalFee && member.totalFee > 0 ? member.totalFee : planPrice;
  const amountPaid = Math.max(0, member.amountPaid || 0);
  let remainingBalance = Math.max(0, totalFee - amountPaid);
  let dueDate = member.paymentDueDate || member.joinDate || member.createdAt;
  let paymentStatus = computePaymentStatus(totalFee, amountPaid, dueDate);

  const isMembershipExpired =
    member.status === "Expired" ||
    (member.membershipExpiryDate &&
      new Date(member.membershipExpiryDate) < new Date());

  if (isMembershipExpired && remainingBalance === 0 && planPrice > 0) {
    remainingBalance = planPrice;
    dueDate = member.membershipExpiryDate || dueDate;
    paymentStatus = "Overdue";
  }

  return {
    _id: member._id,
    name: member.name,
    email: member.email,
    phone: member.phone,
    status: member.status,
    joinDate: member.joinDate,
    membershipExpiryDate: member.membershipExpiryDate,
    membership: member.membership
      ? {
          _id: member.membership._id,
          name: member.membership.name,
          month: member.membership.month,
          price: member.membership.price,
        }
      : null,
    totalFee,
    amountPaid,
    remainingBalance,
    paymentDueDate: dueDate,
    paymentStatus,
  };
};

/**
 * GET /api/finance/overview
 * Returns Total Revenue, Total Expenses, Net Profit, and Pending Payments.
 */
export const getFinanceOverview = async (req, res) => {
  try {
    await ensureAllTrainerSalaryExpenses();

    const { range = "all", startDate = "", endDate = "" } = req.query;

    const { startDate: resolvedStart, endDate: resolvedEnd } = resolveDateRange({
      range,
      startDate,
      endDate,
    });

    const incomeMatch = { isDeleted: false, status: "Completed" };
    const expenseMatch = { isDeleted: false };

    if (resolvedStart || resolvedEnd) {
      incomeMatch.paymentDate = {};
      expenseMatch.expenseDate = {};
      if (resolvedStart) {
        incomeMatch.paymentDate.$gte = resolvedStart;
        expenseMatch.expenseDate.$gte = resolvedStart;
      }
      if (resolvedEnd) {
        incomeMatch.paymentDate.$lte = resolvedEnd;
        expenseMatch.expenseDate.$lte = resolvedEnd;
      }
    }

    const [incomeAgg, expenseAgg, members] = await Promise.all([
      Income.aggregate([
        { $match: incomeMatch },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
      Expense.aggregate([
        { $match: expenseMatch },
        {
          $group: {
            _id: null,
            totalExpenses: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
      Member.find().populate("membership", "name month price"),
    ]);

    const totalRevenue = incomeAgg[0]?.totalRevenue || 0;
    const totalExpenses = expenseAgg[0]?.totalExpenses || 0;
    const netProfit = totalRevenue - totalExpenses;

    let pendingPayments = 0;
    let pendingMembersCount = 0;

    for (const member of members) {
      const info = formatMemberPaymentInfo(member);
      if (info.remainingBalance > 0) {
        pendingPayments += info.remainingBalance;
        pendingMembersCount += 1;
      }
    }

    return res.status(200).json({
      success: true,
      overview: {
        totalRevenue,
        totalExpenses,
        netProfit,
        pendingPayments,
        totalIncomeCount: incomeAgg[0]?.count || 0,
        totalExpenseCount: expenseAgg[0]?.count || 0,
        pendingMembersCount,
      },
    });
  } catch (error) {
    console.error("Finance Overview Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch finance overview.",
    });
  }
};

/**
 * GET /api/finance/monthly-summary
 * Returns month-wise revenue, expenses, and profit for the last 6 or 12 months.
 */
export const getMonthlySummary = async (req, res) => {
  try {
    await ensureAllTrainerSalaryExpenses();

    const monthsCount = parseInt(req.query.months, 10) === 6 ? 6 : 12;
    const now = new Date();
    const startOfPeriod = new Date(
      now.getFullYear(),
      now.getMonth() - (monthsCount - 1),
      1,
      0,
      0,
      0,
      0
    );
    const endOfPeriod = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
      999
    );

    const [monthlyIncome, monthlyExpense] = await Promise.all([
      Income.aggregate([
        {
          $match: {
            isDeleted: false,
            status: "Completed",
            paymentDate: { $gte: startOfPeriod, $lte: endOfPeriod },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$paymentDate" },
              month: { $month: "$paymentDate" },
            },
            revenue: { $sum: "$amount" },
          },
        },
      ]),
      Expense.aggregate([
        {
          $match: {
            isDeleted: false,
            expenseDate: { $gte: startOfPeriod, $lte: endOfPeriod },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$expenseDate" },
              month: { $month: "$expenseDate" },
            },
            expenses: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const summary = [];

    for (let i = monthsCount - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;

      const incFound = monthlyIncome.find(
        (item) => item._id.year === year && item._id.month === month
      );
      const expFound = monthlyExpense.find(
        (item) => item._id.year === year && item._id.month === month
      );

      const revenue = incFound ? incFound.revenue : 0;
      const expenses = expFound ? expFound.expenses : 0;

      summary.push({
        month: date.toLocaleString("en-US", {
          month: "short",
        }),
        year,
        monthNumber: month,
        revenue,
        expenses,
        profit: revenue - expenses,
      });
    }

    return res.status(200).json({
      success: true,
      summary,
    });
  } catch (error) {
    console.error("Monthly Summary Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch monthly financial summary.",
    });
  }
};

/**
 * GET /api/finance/recent-transactions
 * Unified transaction history (Income + Expense) with search, filters, sorting, and pagination.
 */
export const getRecentTransactions = async (req, res) => {
  try {
    await ensureAllTrainerSalaryExpenses();

    const {
      type = "all",
      search = "",
      paymentMethod = "",
      range = "",
      startDate = "",
      endDate = "",
      sort = "latest",
      page = 1,
      limit = 10,
    } = req.query;

    const { startDate: resolvedStart, endDate: resolvedEnd } = resolveDateRange({
      range,
      startDate,
      endDate,
    });

    const includeIncome = type === "all" || type === "income";
    const includeExpense = type === "all" || type === "expense";

    const incomeQuery = { isDeleted: false, status: "Completed" };
    const expenseQuery = { isDeleted: false };

    if (paymentMethod && paymentMethod !== "All") {
      incomeQuery.paymentMethod = paymentMethod;
      expenseQuery.paymentMethod = paymentMethod;
    }

    if (resolvedStart || resolvedEnd) {
      incomeQuery.paymentDate = {};
      expenseQuery.expenseDate = {};
      if (resolvedStart) {
        incomeQuery.paymentDate.$gte = resolvedStart;
        expenseQuery.expenseDate.$gte = resolvedStart;
      }
      if (resolvedEnd) {
        incomeQuery.paymentDate.$lte = resolvedEnd;
        expenseQuery.expenseDate.$lte = resolvedEnd;
      }
    }

    const [incomes, expenses] = await Promise.all([
      includeIncome
        ? Income.find(incomeQuery).populate("member", "name email")
        : Promise.resolve([]),
      includeExpense ? Expense.find(expenseQuery) : Promise.resolve([]),
    ]);

    let combined = [
      ...incomes.map((inc) => ({
        _id: inc._id,
        transactionId: inc.transactionId,
        transactionType: "Income",
        subType: inc.incomeType,
        description: inc.description || inc.incomeType,
        partyOrCategory: inc.member?.name || "General / Other",
        memberEmail: inc.member?.email || null,
        amount: inc.amount,
        paymentMethod: inc.paymentMethod,
        date: inc.paymentDate,
        createdAt: inc.createdAt,
      })),
      ...expenses.map((exp) => ({
        _id: exp._id,
        transactionId: exp.expenseId,
        transactionType: "Expense",
        subType: exp.category,
        description: exp.description || exp.title,
        partyOrCategory: exp.category,
        memberEmail: null,
        amount: exp.amount,
        paymentMethod: exp.paymentMethod,
        date: exp.expenseDate,
        createdAt: exp.createdAt,
      })),
    ];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      combined = combined.filter(
        (t) =>
          t.transactionId?.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q) ||
          t.partyOrCategory?.toLowerCase().includes(q) ||
          t.subType?.toLowerCase().includes(q) ||
          t.paymentMethod?.toLowerCase().includes(q)
      );
    }

    combined.sort((a, b) => {
      const timeA = new Date(a.date).getTime();
      const timeB = new Date(b.date).getTime();
      if (timeA === timeB) {
        return sort === "oldest"
          ? new Date(a.createdAt) - new Date(b.createdAt)
          : new Date(b.createdAt) - new Date(a.createdAt);
      }
      return sort === "oldest" ? timeA - timeB : timeB - timeA;
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const total = combined.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const paginated = combined.slice(
      (pageNum - 1) * limitNum,
      pageNum * limitNum
    );

    return res.status(200).json({
      success: true,
      transactions: paginated,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
      },
    });
  } catch (error) {
    console.error("Recent Transactions Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch transactions.",
    });
  }
};

/**
 * GET /api/finance/pending-payments
 * Lists members with membership fee, amount paid, remaining balance, due date, and status.
 */
export const getPendingPayments = async (req, res) => {
  try {
    const { search = "", status = "All", dueDate = "" } = req.query;

    const members = await Member.find()
      .populate("membership", "name month price")
      .sort({ createdAt: -1 });

    let formatted = members.map(formatMemberPaymentInfo);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      formatted = formatted.filter(
        (m) =>
          m.name?.toLowerCase().includes(q) ||
          m.email?.toLowerCase().includes(q) ||
          m.phone?.toLowerCase().includes(q) ||
          m.membership?.name?.toLowerCase().includes(q)
      );
    }

    if (status && status !== "All") {
      formatted = formatted.filter((m) => m.paymentStatus === status);
    }

    if (dueDate) {
      const targetDate = new Date(dueDate);
      if (!isNaN(targetDate.getTime())) {
        const y = targetDate.getFullYear();
        const mo = targetDate.getMonth();
        const d = targetDate.getDate();
        formatted = formatted.filter((m) => {
          const md = new Date(m.paymentDueDate);
          return (
            md.getFullYear() === y &&
            md.getMonth() === mo &&
            md.getDate() === d
          );
        });
      }
    }

    const summary = formatted.reduce(
      (acc, m) => {
        acc.totalFee += m.totalFee;
        acc.totalCollected += m.amountPaid;
        acc.totalPending += m.remainingBalance;
        if (m.paymentStatus === "Paid") acc.paidCount += 1;
        else if (m.paymentStatus === "Partially Paid") acc.partialCount += 1;
        else if (m.paymentStatus === "Overdue") acc.overdueCount += 1;
        else acc.pendingCount += 1;
        return acc;
      },
      {
        totalFee: 0,
        totalCollected: 0,
        totalPending: 0,
        paidCount: 0,
        partialCount: 0,
        pendingCount: 0,
        overdueCount: 0,
      }
    );

    return res.status(200).json({
      success: true,
      members: formatted,
      summary,
    });
  } catch (error) {
    console.error("Pending Payments Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch pending payments.",
    });
  }
};

/**
 * POST /api/finance/record-payment
 * Records a partial or full membership payment (or renewal) and updates Member balance atomically.
 */
export const recordMemberPayment = async (req, res) => {
  try {
    const {
      memberId,
      amount,
      paymentMethod,
      paymentDate,
      incomeType = "Membership Payment",
      description,
    } = req.body;

    if (!memberId || !isValidObjectId(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Valid member ID is required.",
      });
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than 0.",
      });
    }

    if (!paymentMethod || !PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Valid payment method is required.",
      });
    }

    if (!["Membership Payment", "Membership Renewal"].includes(incomeType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid membership payment type.",
      });
    }

    const parsedDate = paymentDate ? new Date(paymentDate) : new Date();
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment date.",
      });
    }

    const member = await Member.findById(memberId).populate("membership");
    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    const currentFee =
      member.totalFee && member.totalFee > 0
        ? member.totalFee
        : member.membership?.price || 0;
    const currentPaid = member.amountPaid || 0;
    const remaining = Math.max(0, currentFee - currentPaid);

    if (incomeType === "Membership Payment") {
      if (remaining === 0 && currentFee > 0) {
        return res.status(409).json({
          success: false,
          message: "Member has already paid the full membership fee.",
        });
      }
      if (currentFee > 0 && numericAmount > remaining) {
        return res.status(400).json({
          success: false,
          message: `Amount exceeds remaining balance of ₹${remaining}.`,
        });
      }
    }

    const result = await runWithOptionalTransaction(async (session) => {
      const memberDoc = await Member.findById(memberId)
        .populate("membership")
        .session(session);

      if (incomeType === "Membership Renewal" && memberDoc.membership) {
        const priorPaid = memberDoc.amountPaid || 0;
        const renewalPlanPrice = memberDoc.membership.price || numericAmount;
        memberDoc.totalFee = priorPaid + Math.max(renewalPlanPrice, numericAmount);
        const baseDate =
          memberDoc.membershipExpiryDate &&
          new Date(memberDoc.membershipExpiryDate) > new Date()
            ? new Date(memberDoc.membershipExpiryDate)
            : parsedDate;
        baseDate.setMonth(
          baseDate.getMonth() + (memberDoc.membership.month || 1)
        );
        memberDoc.membershipExpiryDate = baseDate;
        memberDoc.status = "Active";
        await memberDoc.save(session ? { session } : {});
      }

      const [income] = await Income.create(
        [
          {
            transactionId: generateUniqueCode("INC"),
            member: memberDoc._id,
            incomeType,
            amount: numericAmount,
            paymentMethod,
            paymentDate: parsedDate,
            description:
              description?.trim() ||
              `${incomeType} for ${memberDoc.name} (${
                memberDoc.membership?.name || "Membership"
              })`,
            status: "Completed",
          },
        ],
        session ? { session } : {}
      );

      const updatedMember = await syncMemberPaymentSummary(
        memberDoc._id.toString(),
        session
      );

      return { income, updatedMember };
    });

    return res.status(201).json({
      success: true,
      message: "Payment recorded successfully.",
      income: result.income,
      member: formatMemberPaymentInfo(result.updatedMember),
    });
  } catch (error) {
    console.error("Record Payment Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to record payment.",
    });
  }
};

/**
 * GET /api/finance/payment-history/:memberId
 * Returns a member's payment summary and all non-deleted income records.
 */
export const getMemberPaymentHistory = async (req, res) => {
  try {
    const { memberId } = req.params;
    if (!isValidObjectId(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    const member = await Member.findById(memberId).populate(
      "membership",
      "name month price"
    );
    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    const payments = await Income.find({
      member: memberId,
      isDeleted: false,
    }).sort({ paymentDate: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      member: formatMemberPaymentInfo(member),
      payments,
    });
  } catch (error) {
    console.error("Member Payment History Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch member payment history.",
    });
  }
};
