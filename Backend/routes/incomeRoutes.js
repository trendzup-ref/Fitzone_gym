import express from "express";
import adminAuth from "../middleware/adminAuth.middleware.js";
import {
  addIncome,
  getIncomeList,
  getIncomeById,
  updateIncome,
  deleteIncome,
} from "../controllers/incomeController.js";

const incomeRouter = express.Router();

incomeRouter.use(adminAuth);

incomeRouter.post("/add", addIncome);
incomeRouter.get("/list", getIncomeList);
incomeRouter.get("/:id", getIncomeById);
incomeRouter.put("/update/:id", updateIncome);
incomeRouter.delete("/delete/:id", deleteIncome);

export default incomeRouter;
