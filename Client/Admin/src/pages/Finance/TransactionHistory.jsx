import { useEffect, useState } from "react";
import { FaSearch } from "react-icons/fa";
import { toast } from "react-toastify";

import API from "../../api/axios";
import styles from "./Finance.module.css";
import { PAYMENT_METHODS, formatDate, formatINR } from "./financeFormatters";

const TransactionHistory = () => {
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("latest");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchTransactions = async (targetPage = page) => {
    try {
      setLoading(true);
      const res = await API.get("/finance/recent-transactions", {
        params: {
          type: typeFilter,
          search,
          paymentMethod: methodFilter,
          sort: sortOrder,
          startDate,
          endDate,
          page: targetPage,
          limit: 12,
        },
      });
      setTransactions(res.data.transactions || []);
      setPagination(
        res.data.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 }
      );
    } catch (err) {
      console.error("Transaction History Error:", err);
      toast.error(
        err.response?.data?.message || "Failed to load transaction history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions(page);
  }, [page, typeFilter, methodFilter, sortOrder, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchTransactions(1);
  };

  return (
    <div>
      {/* Filter Bar */}
      <form className={styles.filterBar} onSubmit={handleSearchSubmit}>
        <div className={styles.searchBox}>
          <FaSearch className={styles.searchIcon} />
          <input
            type="text"
            className={`${styles.input} ${styles.searchInput}`}
            placeholder="Search by transaction ID, description, member, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value);
          }}
        >
          <option value="all">All Types</option>
          <option value="income">Income Only</option>
          <option value="expense">Expense Only</option>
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

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={sortOrder}
          onChange={(e) => {
            setPage(1);
            setSortOrder(e.target.value);
          }}
        >
          <option value="latest">Sort: Latest First</option>
          <option value="oldest">Sort: Oldest First</option>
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

      {/* Unified Table */}
      <div className={styles.card}>
        {loading ? (
          <div className={styles.stateBox}>Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <div className={styles.stateBox}>No transactions found.</div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Transaction Type</th>
                    <th>Description</th>
                    <th>Member / Category</th>
                    <th>Amount</th>
                    <th>Payment Method</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={`${tx.transactionType}-${tx._id}`}>
                      <td className={styles.mono}>{tx.transactionId}</td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            tx.transactionType === "Income"
                              ? styles.badgeGreen
                              : styles.badgeRed
                          }`}
                        >
                          {tx.transactionType}
                        </span>
                      </td>
                      <td>
                        {tx.description}
                        <span className={styles.subText}>{tx.subType}</span>
                      </td>
                      <td>
                        {tx.partyOrCategory}
                        {tx.memberEmail && (
                          <span className={styles.subText}>
                            {tx.memberEmail}
                          </span>
                        )}
                      </td>
                      <td
                        className={
                          tx.transactionType === "Income"
                            ? styles.amountPositive
                            : styles.amountNegative
                        }
                      >
                        {tx.transactionType === "Income" ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </td>
                      <td>{tx.paymentMethod}</td>
                      <td>{formatDate(tx.date)}</td>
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
    </div>
  );
};

export default TransactionHistory;
