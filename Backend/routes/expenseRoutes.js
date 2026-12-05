import express from "express";
import adminAuth from "../middleware/adminAuth.middleware.js";
import {
  addExpense,
  getExpenseList,
  getExpenseById,
  updateExpense,
  deleteExpense,
} from "../controllers/expenseController.js";

const expenseRouter = express.Router();

expenseRouter.use(adminAuth);

expenseRouter.post("/add", addExpense);
expenseRouter.get("/list", getExpenseList);
expenseRouter.get("/:id", getExpenseById);
expenseRouter.put("/update/:id", updateExpense);
expenseRouter.delete("/delete/:id", deleteExpense);

export default expenseRouter;
