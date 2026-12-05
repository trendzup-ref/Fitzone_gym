import Income, {
  INCOME_TYPES,
  PAYMENT_METHODS,
} from "../models/income.model.js";
import Member from "../models/member.model.js";
import {
  generateUniqueCode,
  isValidObjectId,
  resolveDateRange,
  runWithOptionalTransaction,
  syncMemberPaymentSummary,
} from "../utils/financeHelper.js";

/**
 * Add a new income record and sync member payment summary if linked.
 */
export const addIncome = async (req, res) => {
  try {
    const {
      member,
      incomeType,
      amount,
      paymentMethod,
      paymentDate,
      description,
      status,
    } = req.body;

    if (!incomeType || !INCOME_TYPES.includes(incomeType)) {
      return res.status(400).json({
        success: false,
        message: "Valid income type is required.",
      });
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0.",
      });
    }

    if (!paymentMethod || !PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Valid payment method is required.",
      });
    }

    let memberId = null;
    if (member) {
      if (!isValidObjectId(member)) {
        return res.status(400).json({
          success: false,
          message: "Invalid member ID.",
        });
      }
      const existingMember = await Member.findById(member).populate("membership");
      if (!existingMember) {
        return res.status(404).json({
          success: false,
          message: "Selected member not found.",
        });
      }
      memberId = existingMember._id;

      // Prevent duplicate full payment if Membership Payment and already paid
      if (incomeType === "Membership Payment") {
        const fee =
          existingMember.totalFee > 0
            ? existingMember.totalFee
            : existingMember.membership?.price || 0;
        const paid = existingMember.amountPaid || 0;
        const remaining = Math.max(0, fee - paid);

        if (fee > 0 && remaining === 0) {
          return res.status(409).json({
            success: false,
            message:
              "This member's current membership is already fully paid. Use 'Membership Renewal' or 'Other Income'.",
          });
        }

        if (fee > 0 && numericAmount > remaining) {
          return res.status(400).json({
            success: false,
            message: `Payment exceeds remaining balance of ₹${remaining}.`,
          });
        }
      }
    } else if (incomeType !== "Other Income") {
      return res.status(400).json({
        success: false,
        message: "Member is required for membership payments and renewals.",
      });
    }

    const parsedDate = paymentDate ? new Date(paymentDate) : new Date();
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment date.",
      });
    }

    const validStatus = ["Completed", "Pending", "Cancelled"].includes(status)
      ? status
      : "Completed";

    const createdIncome = await runWithOptionalTransaction(async (session) => {
      if (memberId && incomeType === "Membership Renewal") {
        const memberDoc = await Member.findById(memberId)
          .populate("membership")
          .session(session);
        if (memberDoc?.membership) {
          memberDoc.totalFee =
            (memberDoc.totalFee || memberDoc.membership.price || 0) +
            numericAmount;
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
      }

      const [doc] = await Income.create(
        [
          {
            transactionId: generateUniqueCode("INC"),
            member: memberId,
            incomeType,
            amount: numericAmount,
            paymentMethod,
            paymentDate: parsedDate,
            description: description?.trim() || "",
            status: validStatus,
          },
        ],
        session ? { session } : {}
      );

      if (memberId) {
        await syncMemberPaymentSummary(memberId, session);
      }

      return doc;
    });

    const populated = await Income.findById(createdIncome._id).populate(
      "member",
      "name email phone"
    );

    return res.status(201).json({
      success: true,
      message: "Income recorded successfully.",
      income: populated,
    });
  } catch (error) {
    console.error("Add Income Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to record income.",
    });
  }
};

/**
 * List income records with search, filters, and pagination.
 */
export const getIncomeList = async (req, res) => {
  try {
    const {
      search = "",
      paymentMethod = "",
      incomeType = "",
      range = "",
      startDate = "",
      endDate = "",
      page = 1,
      limit = 10,
    } = req.query;

    const query = { isDeleted: false };

    if (paymentMethod && paymentMethod !== "All") {
      query.paymentMethod = paymentMethod;
    }

    if (incomeType && incomeType !== "All") {
      query.incomeType = incomeType;
    }

    const { startDate: resolvedStart, endDate: resolvedEnd } = resolveDateRange({
      range,
      startDate,
      endDate,
    });

    if (resolvedStart || resolvedEnd) {
      query.paymentDate = {};
      if (resolvedStart) query.paymentDate.$gte = resolvedStart;
      if (resolvedEnd) query.paymentDate.$lte = resolvedEnd;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      const matchingMembers = await Member.find({
        $or: [{ name: regex }, { email: regex }],
      }).select("_id");
      const memberIds = matchingMembers.map((m) => m._id);

      query.$or = [
        { transactionId: regex },
        { description: regex },
        { incomeType: regex },
        { member: { $in: memberIds } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [incomes, total, summaryAgg] = await Promise.all([
      Income.find(query)
        .populate("member", "name email phone")
        .sort({ paymentDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Income.countDocuments(query),
      Income.aggregate([
        { $match: { ...query, status: "Completed" } },
        { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      incomes,
      totalAmount: summaryAgg[0]?.totalAmount || 0,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    console.error("Get Income List Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch income records.",
    });
  }
};

/**
 * Get a single income record by ID.
 */
export const getIncomeById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid income ID.",
      });
    }

    const income = await Income.findOne({ _id: id, isDeleted: false }).populate(
      "member",
      "name email phone"
    );

    if (!income) {
      return res.status(404).json({
        success: false,
        message: "Income record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      income,
    });
  } catch (error) {
    console.error("Get Income By ID Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch income record.",
    });
  }
};

/**
 * Update an income record and sync affected member payment summaries.
 */
export const updateIncome = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid income ID.",
      });
    }

    const existing = await Income.findOne({ _id: id, isDeleted: false });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Income record not found.",
      });
    }

    const {
      member,
      incomeType,
      amount,
      paymentMethod,
      paymentDate,
      description,
      status,
    } = req.body;

    if (incomeType !== undefined && !INCOME_TYPES.includes(incomeType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid income type.",
      });
    }

    if (amount !== undefined) {
      const numericAmount = Number(amount);
      if (isNaN(numericAmount) || numericAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "Amount must be greater than 0.",
        });
      }
      existing.amount = numericAmount;
    }

    if (
      paymentMethod !== undefined &&
      !PAYMENT_METHODS.includes(paymentMethod)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method.",
      });
    }

    const previousMemberId = existing.member?.toString() || null;

    if (member !== undefined) {
      if (member) {
        if (!isValidObjectId(member)) {
          return res.status(400).json({
            success: false,
            message: "Invalid member ID.",
          });
        }
        const memberDoc = await Member.findById(member);
        if (!memberDoc) {
          return res.status(404).json({
            success: false,
            message: "Selected member not found.",
          });
        }
        existing.member = memberDoc._id;
      } else {
        existing.member = null;
      }
    }

    if (incomeType !== undefined) existing.incomeType = incomeType;
    if (paymentMethod !== undefined) existing.paymentMethod = paymentMethod;
    if (description !== undefined) existing.description = description.trim();
    if (
      status !== undefined &&
      ["Completed", "Pending", "Cancelled"].includes(status)
    ) {
      existing.status = status;
    }

    if (paymentDate !== undefined) {
      const parsedDate = new Date(paymentDate);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment date.",
        });
      }
      existing.paymentDate = parsedDate;
    }

    await runWithOptionalTransaction(async (session) => {
      await existing.save(session ? { session } : {});

      if (previousMemberId) {
        await syncMemberPaymentSummary(previousMemberId, session);
      }
      if (
        existing.member &&
        existing.member.toString() !== previousMemberId
      ) {
        await syncMemberPaymentSummary(existing.member.toString(), session);
      }
    });

    const updated = await Income.findById(existing._id).populate(
      "member",
      "name email phone"
    );

    return res.status(200).json({
      success: true,
      message: "Income updated successfully.",
      income: updated,
    });
  } catch (error) {
    console.error("Update Income Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update income record.",
    });
  }
};

/**
 * Soft-delete an income record and recalculate member payment summary.
 */
export const deleteIncome = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid income ID.",
      });
    }

    const existing = await Income.findOne({ _id: id, isDeleted: false });
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Income record not found.",
      });
    }

    await runWithOptionalTransaction(async (session) => {
      existing.isDeleted = true;
      await existing.save(session ? { session } : {});

      if (existing.member) {
        await syncMemberPaymentSummary(existing.member.toString(), session);
      }
    });

    return res.status(200).json({
      success: true,
      message: "Income deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Income Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete income record.",
    });
  }
};
