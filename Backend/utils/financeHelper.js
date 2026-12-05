import crypto from "crypto";
import mongoose from "mongoose";
import Member from "../models/member.model.js";
import Income from "../models/income.model.js";

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

/**
 * Generates a unique prefixed ID such as INC-20261205-A1B2C3 or EXP-20261205-A1B2C3.
 */
export const generateUniqueCode = (prefix) => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}${String(now.getDate()).padStart(2, "0")}`;
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
};

/**
 * Computes normalized payment status from fee, paid amount, and due date.
 */
export const computePaymentStatus = (totalFee, amountPaid, dueDate) => {
  const fee = Math.max(0, Number(totalFee) || 0);
  const paid = Math.max(0, Number(amountPaid) || 0);

  if (fee > 0 && paid >= fee) {
    return "Paid";
  }

  const now = new Date();
  const due = dueDate ? new Date(dueDate) : null;
  const isOverdue = due && !isNaN(due.getTime()) && due < now;

  if (paid > 0) {
    return isOverdue ? "Overdue" : "Partially Paid";
  }

  return isOverdue ? "Overdue" : "Pending";
};

/**
 * Resolves a date range filter into { startDate, endDate }.
 */
export const resolveDateRange = ({ range, startDate, endDate }) => {
  const now = new Date();
  let start = null;
  let end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );

  if (startDate || endDate) {
    if (startDate) {
      const parsedStart = new Date(startDate);
      if (!isNaN(parsedStart.getTime())) {
        parsedStart.setHours(0, 0, 0, 0);
        start = parsedStart;
      }
    }
    if (endDate) {
      const parsedEnd = new Date(endDate);
      if (!isNaN(parsedEnd.getTime())) {
        parsedEnd.setHours(23, 59, 59, 999);
        end = parsedEnd;
      }
    }
    return { startDate: start, endDate: startDate || endDate ? end : null };
  }

  switch (range) {
    case "7d": {
      start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      return { startDate: start, endDate: end };
    }
    case "this_month": {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { startDate: start, endDate: end };
    }
    case "3m": {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0, 0);
      return { startDate: start, endDate: end };
    }
    case "6m": {
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
      return { startDate: start, endDate: end };
    }
    case "this_year": {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      return { startDate: start, endDate: end };
    }
    default:
      return { startDate: null, endDate: null };
  }
};

/**
 * Recalculates a member's amountPaid and paymentStatus from completed Income records.
 */
export const syncMemberPaymentSummary = async (memberId, session = null) => {
  if (!memberId || !isValidObjectId(memberId)) return null;

  const memberQuery = Member.findById(memberId).populate("membership");
  if (session) memberQuery.session(session);
  const member = await memberQuery;
  if (!member) return null;

  const matchId = new mongoose.Types.ObjectId(memberId);
  const agg = Income.aggregate([
    {
      $match: {
        member: matchId,
        isDeleted: false,
        status: "Completed",
      },
    },
    {
      $group: {
        _id: "$member",
        totalPaid: { $sum: "$amount" },
      },
    },
  ]);
  if (session) agg.session(session);

  const result = await agg;
  const totalPaid = result.length > 0 ? result[0].totalPaid : 0;
  const totalFee =
    member.totalFee && member.totalFee > 0
      ? member.totalFee
      : member.membership?.price || 0;

  member.totalFee = totalFee;
  member.amountPaid = totalPaid;
  member.paymentStatus = computePaymentStatus(
    totalFee,
    totalPaid,
    member.paymentDueDate || member.joinDate
  );

  await member.save(session ? { session } : {});
  return member;
};

/**
 * Runs an operation inside a MongoDB transaction when supported by the topology,
 * falling back to direct execution on standalone instances.
 */
export const runWithOptionalTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (error) {
    const msg = error?.message || "";
    if (
      msg.includes("Transaction numbers are only allowed") ||
      msg.includes("does not support transactions")
    ) {
      return await fn(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};
