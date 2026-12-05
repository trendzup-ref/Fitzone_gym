import { useEffect, useState } from "react";
import {
  FaSearch,
  FaMoneyBillWave,
  FaHistory,
  FaTimes,
  FaClock,
  FaCheckCircle,
  FaRupeeSign,
} from "react-icons/fa";
import { toast } from "react-toastify";

import API from "../../api/axios";
import styles from "./Finance.module.css";
import {
  PAYMENT_METHODS,
  formatDate,
  formatINR,
  toInputDate,
} from "./financeFormatters";

const STATUS_BADGE = {
  Paid: styles.badgeGreen,
  "Partially Paid": styles.badgeAmber,
  Pending: styles.badgeBlue,
  Overdue: styles.badgeRed,
};

const PendingPayments = () => {
  const [members, setMembers] = useState([]);
  const [summary, setSummary] = useState({
    totalFee: 0,
    totalCollected: 0,
    totalPending: 0,
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dueDateFilter, setDueDateFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: "",
    paymentMethod: "UPI",
    paymentDate: toInputDate(),
    incomeType: "Membership Payment",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const [historyTarget, setHistoryTarget] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchPendingPayments = async () => {
    try {
      setLoading(true);
      const res = await API.get("/finance/pending-payments", {
        params: {
          search,
          status: statusFilter,
          dueDate: dueDateFilter,
        },
      });
      setMembers(res.data.members || []);
      setSummary(
        res.data.summary || { totalFee: 0, totalCollected: 0, totalPending: 0 }
      );
    } catch (err) {
      console.error("Pending Payments Error:", err);
      toast.error(
        err.response?.data?.message || "Failed to load pending payments."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingPayments();
  }, [statusFilter, dueDateFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchPendingPayments();
  };

  const openPaymentModal = (member) => {
    setPayTarget(member);
    const isExpired = member.status === "Expired";
    setPayForm({
      amount: member.remainingBalance > 0 ? member.remainingBalance : "",
      paymentMethod: "UPI",
      paymentDate: toInputDate(),
      incomeType:
        isExpired || member.remainingBalance === 0
          ? "Membership Renewal"
          : "Membership Payment",
      description: "",
    });
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payTarget) return;

    const numericAmount = Number(payForm.amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid payment amount greater than 0.");
      return;
    }

    try {
      setSaving(true);
      await API.post("/finance/record-payment", {
        memberId: payTarget._id,
        amount: numericAmount,
        paymentMethod: payForm.paymentMethod,
        paymentDate: payForm.paymentDate,
        incomeType: payForm.incomeType,
        description: payForm.description,
      });
      toast.success("Payment recorded and balance updated.");
      setPayTarget(null);
      fetchPendingPayments();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to record payment.");
    } finally {
      setSaving(false);
    }
  };

  const openHistoryModal = async (member) => {
    setHistoryTarget(member);
    setHistoryList([]);
    try {
      setHistoryLoading(true);
      const res = await API.get(`/finance/payment-history/${member._id}`);
      setHistoryList(res.data.payments || []);
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to load payment history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div>
      {/* Summary Cards */}
      <div className={styles.statsGrid3}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.purple}`}>
            <FaRupeeSign />
          </div>
          <div>
            <p>Total Membership Fees</p>
            <h2>{formatINR(summary.totalFee)}</h2>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.green}`}>
            <FaCheckCircle />
          </div>
          <div>
            <p>Amount Collected</p>
            <h2>{formatINR(summary.totalCollected)}</h2>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.amber}`}>
            <FaClock />
          </div>
          <div>
            <p>Outstanding Balance</p>
            <h2>{formatINR(summary.totalPending)}</h2>
          </div>
        </div>
      </div>

      {/* Filters */}
      <form className={styles.filterBar} onSubmit={handleSearch}>
        <div className={styles.searchBox}>
          <FaSearch className={styles.searchIcon} />
          <input
            type="text"
            className={`${styles.input} ${styles.searchInput}`}
            placeholder="Search by member name, email, phone, or plan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Pending">Pending</option>
          <option value="Overdue">Overdue</option>
        </select>

        <input
          type="date"
          className={`${styles.input} ${styles.filterControl}`}
          value={dueDateFilter}
          onChange={(e) => setDueDateFilter(e.target.value)}
          aria-label="Filter by Due Date"
        />

        {dueDateFilter && (
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => setDueDateFilter("")}
          >
            Clear Date
          </button>
        )}

        <button type="submit" className={styles.secondaryBtn}>
          Search
        </button>
      </form>

      {/* Members Payment Table */}
      <div className={styles.card}>
        {loading ? (
          <div className={styles.stateBox}>Loading member payments...</div>
        ) : members.length === 0 ? (
          <div className={styles.stateBox}>No matching member records found.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Contact</th>
                  <th>Membership Plan</th>
                  <th>Total Fee</th>
                  <th>Paid</th>
                  <th>Remaining</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m._id}>
                    <td>
                      {m.name}
                      <span className={styles.subText}>{m.email}</span>
                    </td>
                    <td>{m.phone}</td>
                    <td>{m.membership?.name || "N/A"}</td>
                    <td>{formatINR(m.totalFee)}</td>
                    <td className={styles.amountPositive}>
                      {formatINR(m.amountPaid)}
                    </td>
                    <td
                      className={
                        m.remainingBalance > 0 ? styles.amountNegative : ""
                      }
                    >
                      {formatINR(m.remainingBalance)}
                    </td>
                    <td>{formatDate(m.paymentDueDate)}</td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          STATUS_BADGE[m.paymentStatus] || styles.badgeBlue
                        }`}
                      >
                        {m.paymentStatus}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button
                          className={styles.iconBtn}
                          onClick={() => openPaymentModal(m)}
                          title="Record Payment / Renewal"
                        >
                          <FaMoneyBillWave />
                        </button>
                        <button
                          className={styles.iconBtn}
                          onClick={() => openHistoryModal(m)}
                          title="View Payment History"
                        >
                          <FaHistory />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {payTarget && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>Record Payment — {payTarget.name}</h2>
              <button
                className={styles.iconBtn}
                onClick={() => setPayTarget(null)}
              >
                <FaTimes />
              </button>
            </div>

            <div className={styles.card} style={{ padding: "14px" }}>
              <p style={{ margin: "0 0 6px", fontSize: "13px" }}>
                Plan: <strong>{payTarget.membership?.name || "N/A"}</strong> |
                Total Fee: <strong>{formatINR(payTarget.totalFee)}</strong>
              </p>
              <p style={{ margin: 0, fontSize: "13px" }}>
                Paid: <strong>{formatINR(payTarget.amountPaid)}</strong> |
                Remaining:{" "}
                <strong className={styles.amountNegative}>
                  {formatINR(payTarget.remainingBalance)}
                </strong>
              </p>
            </div>

            <form onSubmit={handleRecordPayment}>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>Payment Type</label>
                  <select
                    className={styles.select}
                    value={payForm.incomeType}
                    onChange={(e) =>
                      setPayForm({ ...payForm, incomeType: e.target.value })
                    }
                  >
                    {payTarget.remainingBalance > 0 && (
                      <option value="Membership Payment">
                        Membership Payment
                      </option>
                    )}
                    <option value="Membership Renewal">
                      Membership Renewal
                    </option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    className={styles.input}
                    value={payForm.amount}
                    onChange={(e) =>
                      setPayForm({ ...payForm, amount: e.target.value })
                    }
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Payment Method *</label>
                  <select
                    className={styles.select}
                    value={payForm.paymentMethod}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paymentMethod: e.target.value })
                    }
                  >
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Payment Date *</label>
                  <input
                    type="date"
                    className={styles.input}
                    value={payForm.paymentDate}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paymentDate: e.target.value })
                    }
                    required
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.formFull}`}>
                  <label>Description</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={payForm.description}
                    onChange={(e) =>
                      setPayForm({ ...payForm, description: e.target.value })
                    }
                    placeholder="Optional payment note"
                  />
                </div>
              </div>

              {payTarget.remainingBalance > 0 && (
                <div style={{ marginTop: "12px", display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() =>
                      setPayForm({
                        ...payForm,
                        amount: Math.ceil(payTarget.remainingBalance / 2),
                      })
                    }
                  >
                    50% Partial ({formatINR(Math.ceil(payTarget.remainingBalance / 2))})
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() =>
                      setPayForm({
                        ...payForm,
                        amount: payTarget.remainingBalance,
                      })
                    }
                  >
                    Full Balance ({formatINR(payTarget.remainingBalance)})
                  </button>
                </div>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setPayTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={saving}
                >
                  {saving ? "Recording..." : "Confirm Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment History Modal */}
      {historyTarget && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal} style={{ maxWidth: "680px" }}>
            <div className={styles.modalHeader}>
              <h2>Payment History — {historyTarget.name}</h2>
              <button
                className={styles.iconBtn}
                onClick={() => setHistoryTarget(null)}
              >
                <FaTimes />
              </button>
            </div>

            {historyLoading ? (
              <div className={styles.stateBox}>Loading history...</div>
            ) : historyList.length === 0 ? (
              <div className={styles.stateBox}>
                No payment records found for this member.
              </div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table} style={{ minWidth: "520px" }}>
                  <thead>
                    <tr>
                      <th>Transaction ID</th>
                      <th>Type</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyList.map((p) => (
                      <tr key={p._id}>
                        <td className={styles.mono}>{p.transactionId}</td>
                        <td>{p.incomeType}</td>
                        <td className={styles.amountPositive}>
                          {formatINR(p.amount)}
                        </td>
                        <td>{p.paymentMethod}</td>
                        <td>{formatDate(p.paymentDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PendingPayments;
