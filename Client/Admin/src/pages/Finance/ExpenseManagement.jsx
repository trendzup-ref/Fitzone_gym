import { useEffect, useState } from "react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaTimes,
  FaArrowUp,
} from "react-icons/fa";
import { toast } from "react-toastify";

import API from "../../api/axios";
import styles from "./Finance.module.css";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatDate,
  formatINR,
  toInputDate,
} from "./financeFormatters";

const initialForm = {
  title: "",
  category: "Staff Salaries",
  amount: "",
  paymentMethod: "Bank Transfer",
  expenseDate: toInputDate(),
  description: "",
};

const ExpenseManagement = () => {
  const [expenses, setExpenses] = useState([]);
  const [totalExpenseAmount, setTotalExpenseAmount] = useState(0);
  const [categorySummary, setCategorySummary] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formData, setFormData] = useState(initialForm);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchExpenses = async (targetPage = page) => {
    try {
      setLoading(true);
      const res = await API.get("/expense/list", {
        params: {
          search,
          category: categoryFilter,
          paymentMethod: methodFilter,
          startDate,
          endDate,
          page: targetPage,
          limit: 10,
        },
      });
      setExpenses(res.data.expenses || []);
      setTotalExpenseAmount(res.data.totalExpenseAmount || 0);
      setCategorySummary(res.data.categorySummary || []);
      setPagination(
        res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
      );
    } catch (err) {
      console.error("Fetch Expenses Error:", err);
      toast.error(err.response?.data?.message || "Failed to load expenses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses(page);
  }, [page, categoryFilter, methodFilter, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchExpenses(1);
  };

  const openAddModal = () => {
    setEditId(null);
    setFormData({ ...initialForm, expenseDate: toInputDate() });
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditId(item._id);
    setFormData({
      title: item.title,
      category: item.category,
      amount: item.amount,
      paymentMethod: item.paymentMethod,
      expenseDate: toInputDate(item.expenseDate),
      description: item.description || "",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(formData.amount);
    if (!formData.title.trim()) {
      toast.error("Expense title is required.");
      return;
    }
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Please enter a valid amount greater than 0.");
      return;
    }

    try {
      setSaving(true);
      const payload = { ...formData, amount: numericAmount };

      if (editId) {
        await API.put(`/expense/update/${editId}`, payload);
        toast.success("Expense updated successfully.");
      } else {
        await API.post("/expense/add", payload);
        toast.success("Expense added successfully.");
      }

      setShowModal(false);
      fetchExpenses(page);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save expense.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await API.delete(`/expense/delete/${deleteTarget._id}`);
      toast.success("Expense deleted successfully.");
      setDeleteTarget(null);
      fetchExpenses(page);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete expense.");
    }
  };

  return (
    <div>
      {/* Top Action + Total Card */}
      <div className={styles.headerRow}>
        <div className={styles.statCard} style={{ flex: 1, minWidth: "240px" }}>
          <div className={`${styles.statIcon} ${styles.red}`}>
            <FaArrowUp />
          </div>
          <div>
            <p>Total Expense Amount</p>
            <h2>{formatINR(totalExpenseAmount)}</h2>
            <span className={styles.statSub}>
              {pagination.total} matching expenses
            </span>
          </div>
        </div>

        <button className={styles.primaryBtn} onClick={openAddModal}>
          <FaPlus />
          <span>Add Expense</span>
        </button>
      </div>

      {/* Category Summary */}
      {categorySummary.length > 0 && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>Expense Category Summary</h2>
              <p>Breakdown across active expense categories</p>
            </div>
          </div>
          <div className={styles.categoryGrid}>
            {categorySummary.map((cat) => (
              <div className={styles.categoryItem} key={cat.category}>
                <p>{cat.category}</p>
                <strong>{formatINR(cat.totalAmount)}</strong>
                <span>{cat.count} entries</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <form className={styles.filterBar} onSubmit={handleSearchSubmit}>
        <div className={styles.searchBox}>
          <FaSearch className={styles.searchIcon} />
          <input
            type="text"
            className={`${styles.input} ${styles.searchInput}`}
            placeholder="Search by expense ID, title, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
        >
          <option value="All">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={methodFilter}
          onChange={(e) => {
            setPage(1);
            setMethodFilter(e.target.value);
          }}
        >
          <option value="All">All Payment Methods</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <input
          type="date"
          className={`${styles.input} ${styles.filterControl}`}
          value={startDate}
          onChange={(e) => {
            setPage(1);
            setStartDate(e.target.value);
          }}
          aria-label="Filter From Date"
        />
        <input
          type="date"
          className={`${styles.input} ${styles.filterControl}`}
          value={endDate}
          onChange={(e) => {
            setPage(1);
            setEndDate(e.target.value);
          }}
          aria-label="Filter To Date"
        />

        <button type="submit" className={styles.secondaryBtn}>
          Search
        </button>
      </form>

      {/* Expenses Table */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2>Recent Expenses</h2>
            <p>All recorded gym expenses</p>
          </div>
        </div>

        {loading ? (
          <div className={styles.stateBox}>Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className={styles.stateBox}>No expenses found.</div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Expense ID</th>
                    <th>Expense Title</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Payment Method</th>
                    <th>Expense Date</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((item) => (
                    <tr key={item._id}>
                      <td className={styles.mono}>{item.expenseId}</td>
                      <td>{item.title}</td>
                      <td>
                        <span className={`${styles.badge} ${styles.badgeAmber}`}>
                          {item.category}
                        </span>
                      </td>
                      <td className={styles.amountNegative}>
                        {formatINR(item.amount)}
                      </td>
                      <td>{item.paymentMethod}</td>
                      <td>{formatDate(item.expenseDate)}</td>
                      <td>{item.description || "-"}</td>
                      <td>
                        <div className={styles.actions}>
                          <button
                            className={styles.iconBtn}
                            onClick={() => openEditModal(item)}
                            title="Edit Expense"
                          >
                            <FaEdit />
                          </button>
                          <button
                            className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                            onClick={() => setDeleteTarget(item)}
                            title="Delete Expense"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} total)
              </span>
              <div className={styles.paginationBtns}>
                <button
                  className={styles.secondaryBtn}
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  className={styles.secondaryBtn}
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>{editId ? "Edit Expense" : "Add Expense"}</h2>
              <button
                className={styles.iconBtn}
                onClick={() => setShowModal(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className={styles.formGrid}>
                <div className={`${styles.formGroup} ${styles.formFull}`}>
                  <label>Expense Title *</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    placeholder="e.g., Trainer Monthly Salary"
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Category *</label>
                  <select
                    className={styles.select}
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                    required
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    className={styles.input}
                    value={formData.amount}
                    onChange={(e) =>
                      setFormData({ ...formData, amount: e.target.value })
                    }
                    placeholder="Enter amount"
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Payment Method *</label>
                  <select
                    className={styles.select}
                    value={formData.paymentMethod}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        paymentMethod: e.target.value,
                      })
                    }
                    required
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Expense Date *</label>
                  <input
                    type="date"
                    className={styles.input}
                    value={formData.expenseDate}
                    onChange={(e) =>
                      setFormData({ ...formData, expenseDate: e.target.value })
                    }
                    required
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.formFull}`}>
                  <label>Description</label>
                  <textarea
                    rows="3"
                    className={styles.textarea}
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    placeholder="Optional notes about this expense"
                  />
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editId
                    ? "Update Expense"
                    : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>Confirm Delete</h2>
              <button
                className={styles.iconBtn}
                onClick={() => setDeleteTarget(null)}
              >
                <FaTimes />
              </button>
            </div>
            <p>
              Are you sure you want to delete expense{" "}
              <strong>{deleteTarget.title}</strong> (
              <span className={styles.mono}>{deleteTarget.expenseId}</span>,{" "}
              {formatINR(deleteTarget.amount)})?
            </p>
            <div className={styles.modalActions}>
              <button
                className={styles.secondaryBtn}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button className={styles.dangerBtn} onClick={confirmDelete}>
                Delete Expense
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExpenseManagement;
