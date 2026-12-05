import express from "express";
import adminAuth from "../middleware/adminAuth.middleware.js";
import {
  getFinanceOverview,
  getMonthlySummary,
  getRecentTransactions,
  getPendingPayments,
  recordMemberPayment,
  getMemberPaymentHistory,
} from "../controllers/financeController.js";

const financeRouter = express.Router();

financeRouter.use(adminAuth);

financeRouter.get("/overview", getFinanceOverview);
financeRouter.get("/monthly-summary", getMonthlySummary);
financeRouter.get("/recent-transactions", getRecentTransactions);
financeRouter.get("/pending-payments", getPendingPayments);
financeRouter.post("/record-payment", recordMemberPayment);
financeRouter.get("/payment-history/:memberId", getMemberPaymentHistory);

export default financeRouter;
