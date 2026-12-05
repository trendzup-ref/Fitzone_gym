import { useEffect, useState } from "react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaTimes,
  FaRupeeSign,
} from "react-icons/fa";
import { toast } from "react-toastify";

import API from "../../api/axios";
import styles from "./Finance.module.css";
import {
  formatDate,
  formatINR,
  INCOME_TYPES,
  PAYMENT_METHODS,
  toInputDate,
} from "./financeFormatters";

const initialForm = {
  member: "",
  incomeType: "Membership Payment",
  amount: "",
  paymentMethod: "UPI",
  paymentDate: toInputDate(),
  description: "",
};

const IncomeManagement = () => {
  const [incomes, setIncomes] = useState([]);
  const [members, setMembers] = useState([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const [incomeTypeFilter, setIncomeTypeFilter] = useState("All");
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

  const fetchMembers = async () => {
    try {
      const res = await API.get("/member/list");
      setMembers(res.data.members || []);
    } catch (err) {
      console.error("Fetch Members Error:", err);
    }
  };

  const fetchIncomes = async (targetPage = page) => {
    try {
      setLoading(true);
      const res = await API.get("/income/list", {
        params: {
          search,
          incomeType: incomeTypeFilter,
          paymentMethod: methodFilter,
          startDate,
          endDate,
          page: targetPage,
          limit: 10,
        },
      });
      setIncomes(res.data.incomes || []);
      setTotalAmount(res.data.totalAmount || 0);
      setPagination(
        res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
      );
    } catch (err) {
      console.error("Fetch Income Error:", err);
      toast.error(err.response?.data?.message || "Failed to load income list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  useEffect(() => {
    fetchIncomes(page);
  }, [page, incomeTypeFilter, methodFilter, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchIncomes(1);
  };

  const openAddModal = () => {
    setEditId(null);
    setFormData({ ...initialForm, paymentDate: toInputDate() });
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditId(item._id);
    setFormData({
      member: item.member?._id || "",
      incomeType: item.incomeType,
      amount: item.amount,
      paymentMethod: item.paymentMethod,
      paymentDate: toInputDate(item.paymentDate),
      description: item.description || "",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(formData.amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Please enter a valid amount greater than 0.");
      return;
    }

    if (formData.incomeType !== "Other Income" && !formData.member) {
      toast.error("Please select a member for membership payments/renewals.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        member: formData.member || null,
        amount: numericAmount,
      };

      if (editId) {
        await API.put(`/income/update/${editId}`, payload);
        toast.success("Income updated successfully.");
      } else {
        await API.post("/income/add", payload);
        toast.success("Income recorded successfully.");
      }

      setShowModal(false);
      fetchIncomes(page);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to save income record."
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await API.delete(`/income/delete/${deleteTarget._id}`);
      toast.success("Income deleted successfully.");
      setDeleteTarget(null);
      fetchIncomes(page);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to delete income record."
      );
    }
  };

  return (
    <div>
      {/* Top Action + Summary */}
      <div className={styles.headerRow}>
        <div className={styles.statCard} style={{ flex: 1, minWidth: "240px" }}>
          <div className={`${styles.statIcon} ${styles.green}`}>
            <FaRupeeSign />
          </div>
          <div>
            <p>Filtered Completed Income</p>
            <h2>{formatINR(totalAmount)}</h2>
            <span className={styles.statSub}>
              {pagination.total} matching records
            </span>
          </div>
        </div>

        <button className={styles.primaryBtn} onClick={openAddModal}>
          <FaPlus />
          <span>Add Income</span>
        </button>
      </div>

      {/* Filters */}
      <form className={styles.filterBar} onSubmit={handleSearchSubmit}>
        <div className={styles.searchBox}>
          <FaSearch className={styles.searchIcon} />
          <input
            type="text"
            className={`${styles.input} ${styles.searchInput}`}
            placeholder="Search by transaction ID, member, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={incomeTypeFilter}
          onChange={(e) => {
            setPage(1);
            setIncomeTypeFilter(e.target.value);
          }}
        >
          <option value="All">All Income Types</option>
          {INCOME_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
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

      {/* Table */}
      <div className={styles.card}>
        {loading ? (
          <div className={styles.stateBox}>Loading income records...</div>
        ) : incomes.length === 0 ? (
          <div className={styles.stateBox}>No income records found.</div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Member</th>
                    <th>Income Type</th>
                    <th>Amount</th>
                    <th>Payment Method</th>
                    <th>Payment Date</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {incomes.map((item) => (
                    <tr key={item._id}>
                      <td className={styles.mono}>{item.transactionId}</td>
                      <td>
                        {item.member ? (
                          <>
                            {item.member.name}
                            <span className={styles.subText}>
                              {item.member.email}
                            </span>
                          </>
                        ) : (
                          <span className={styles.subText}>Miscellaneous</span>
                        )}
                      </td>
                      <td>
                        <span className={`${styles.badge} ${styles.badgePurple}`}>
                          {item.incomeType}
                        </span>
                      </td>
                      <td className={styles.amountPositive}>
                        {formatINR(item.amount)}
                      </td>
                      <td>{item.paymentMethod}</td>
                      <td>{formatDate(item.paymentDate)}</td>
                      <td>{item.description || "-"}</td>
                      <td>
                        <div className={styles.actions}>
                          <button
                            className={styles.iconBtn}
                            onClick={() => openEditModal(item)}
                            title="Edit Income"
                          >
                            <FaEdit />
                          </button>
                          <button
                            className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                            onClick={() => setDeleteTarget(item)}
                            title="Delete Income"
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
              <h2>{editId ? "Edit Income" : "Add Income"}</h2>
              <button
                className={styles.iconBtn}
                onClick={() => setShowModal(false)}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>Income Type</label>
                  <select
                    className={styles.select}
                    value={formData.incomeType}
                    onChange={(e) =>
                      setFormData({ ...formData, incomeType: e.target.value })
                    }
                    required
                  >
                    {INCOME_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>
                    Member{" "}
                    {formData.incomeType === "Other Income"
                      ? "(Optional)"
                      : "*"}
                  </label>
                  <select
                    className={styles.select}
                    value={formData.member}
                    onChange={(e) =>
                      setFormData({ ...formData, member: e.target.value })
                    }
                    required={formData.incomeType !== "Other Income"}
                  >
                    <option value="">-- Select Member --</option>
                    {members.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.email})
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

                <div className={`${styles.formGroup} ${styles.formFull}`}>
                  <label>Payment Date *</label>
                  <input
                    type="date"
                    className={styles.input}
                    value={formData.paymentDate}
                    onChange={(e) =>
                      setFormData({ ...formData, paymentDate: e.target.value })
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
                    placeholder="Optional notes about this payment"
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
                  {saving ? "Saving..." : editId ? "Update Income" : "Save Income"}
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
              Are you sure you want to delete income{" "}
              <strong className={styles.mono}>
                {deleteTarget.transactionId}
              </strong>{" "}
              ({formatINR(deleteTarget.amount)})? This will also recalculate
              dashboard statistics.
            </p>
            <div className={styles.modalActions}>
              <button
                className={styles.secondaryBtn}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button className={styles.dangerBtn} onClick={confirmDelete}>
                Delete Income
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IncomeManagement;
