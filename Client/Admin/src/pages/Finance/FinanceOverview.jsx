import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaRupeeSign,
  FaArrowUp,
  FaChartPie,
  FaClock,
  FaArrowRight,
} from "react-icons/fa";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { toast } from "react-toastify";

import API from "../../api/axios";
import styles from "./Finance.module.css";
import { formatDate, formatINR } from "./financeFormatters";

const RANGE_OPTIONS = [
  { value: "all", label: "All Time" },
  { value: "7d", label: "Last 7 Days" },
  { value: "this_month", label: "This Month" },
  { value: "3m", label: "Last 3 Months" },
  { value: "6m", label: "Last 6 Months" },
  { value: "this_year", label: "This Year" },
  { value: "custom", label: "Custom Date Range" },
];

const tooltipStyle = {
  backgroundColor: "#1f2937",
  border: "1px solid #374151",
  borderRadius: "8px",
  color: "#f9fafb",
  fontSize: "13px",
};

const FinanceOverview = () => {
  const [range, setRange] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [chartMonths, setChartMonths] = useState("12");

  const [overview, setOverview] = useState({
    totalRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    pendingPayments: 0,
    totalIncomeCount: 0,
    totalExpenseCount: 0,
    pendingMembersCount: 0,
  });
  const [monthlySummary, setMonthlySummary] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOverviewData = async () => {
    try {
      setLoading(true);
      setError("");

      const params = {};
      if (range !== "all" && range !== "custom") {
        params.range = range;
      }
      if (range === "custom") {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }

      const [overviewRes, monthlyRes, txRes] = await Promise.all([
        API.get("/finance/overview", { params }),
        API.get("/finance/monthly-summary", { params: { months: chartMonths } }),
        API.get("/finance/recent-transactions", {
          params: { ...params, limit: 8 },
        }),
      ]);

      setOverview(overviewRes.data.overview);
      setMonthlySummary(monthlyRes.data.summary || []);
      setRecentTransactions(txRes.data.transactions || []);
    } catch (err) {
      console.error("Finance Overview Fetch Error:", err);
      const msg =
        err.response?.data?.message || "Failed to load finance dashboard.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (range === "custom" && !startDate && !endDate) return;
    fetchOverviewData();
  }, [range, startDate, endDate, chartMonths]);

  return (
    <div>
      {/* Filter Bar */}
      <div className={styles.filterBar}>
        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={range}
          onChange={(e) => setRange(e.target.value)}
          aria-label="Filter Finance Dashboard by Date Range"
        >
          {RANGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {range === "custom" && (
          <>
            <input
              type="date"
              className={`${styles.input} ${styles.filterControl}`}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start Date"
            />
            <input
              type="date"
              className={`${styles.input} ${styles.filterControl}`}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End Date"
            />
          </>
        )}

        <select
          className={`${styles.select} ${styles.filterControl}`}
          value={chartMonths}
          onChange={(e) => setChartMonths(e.target.value)}
          aria-label="Chart Timeframe"
        >
          <option value="6">Charts: Last 6 Months</option>
          <option value="12">Charts: Last 12 Months</option>
        </select>
      </div>

      {error && (
        <div className={styles.card}>
          <p className={styles.errorText}>{error}</p>
        </div>
      )}

      {/* Summary Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.green}`}>
            <FaRupeeSign />
          </div>
          <div>
            <p>Total Revenue</p>
            <h2>{loading ? "..." : formatINR(overview.totalRevenue)}</h2>
            <span className={styles.statSub}>
              {overview.totalIncomeCount} completed transactions
            </span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.red}`}>
            <FaArrowUp />
          </div>
          <div>
            <p>Total Expenses</p>
            <h2>{loading ? "..." : formatINR(overview.totalExpenses)}</h2>
            <span className={styles.statSub}>
              {overview.totalExpenseCount} recorded expenses
            </span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.purple}`}>
            <FaChartPie />
          </div>
          <div>
            <p>Net Profit</p>
            <h2>{loading ? "..." : formatINR(overview.netProfit)}</h2>
            <span className={styles.statSub}>Revenue minus expenses</span>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.amber}`}>
            <FaClock />
          </div>
          <div>
            <p>Pending Payments</p>
            <h2>{loading ? "..." : formatINR(overview.pendingPayments)}</h2>
            <span className={styles.statSub}>
              {overview.pendingMembersCount} members with balance
            </span>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className={styles.chartsGrid}>
        {/* Monthly Revenue */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>Monthly Revenue</h2>
              <p>Completed income over the last {chartMonths} months</p>
            </div>
          </div>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySummary}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#1f2937"
                />
                <XAxis
                  dataKey="month"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatINR(value)}
                />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#8b5cf6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Expenses */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2>Monthly Expenses</h2>
              <p>Expense trends over the last {chartMonths} months</p>
            </div>
          </div>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySummary}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#1f2937"
                />
                <XAxis
                  dataKey="month"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatINR(value)}
                />
                <Line
                  type="monotone"
                  dataKey="expenses"
                  name="Expenses"
                  stroke="#f87171"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Income vs Expenses */}
        <div className={`${styles.card} ${styles.chartFull}`}>
          <div className={styles.cardHeader}>
            <div>
              <h2>Income vs Expenses</h2>
              <p>Monthly comparison of revenue and expenses</p>
            </div>
          </div>
          <div className={styles.chartWrap}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySummary}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#1f2937"
                />
                <XAxis
                  dataKey="month"
                  interval={0}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => formatINR(value)}
                />
                <Legend />
                <Bar
                  dataKey="revenue"
                  name="Income"
                  fill="#4ade80"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill="#f87171"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2>Recent Transactions</h2>
            <p>Latest income and expense entries</p>
          </div>
          <Link to="/admin/finance/transactions" className={styles.secondaryBtn}>
            <span>View All</span>
            <FaArrowRight />
          </Link>
        </div>

        {loading ? (
          <div className={styles.stateBox}>Loading transactions...</div>
        ) : recentTransactions.length === 0 ? (
          <div className={styles.stateBox}>No transactions recorded yet.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Payment Method</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.map((tx) => (
                  <tr key={`${tx.transactionType}-${tx._id}`}>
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
                      <span className={styles.subText}>
                        {tx.partyOrCategory}
                      </span>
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
        )}
      </div>
    </div>
  );
};

export default FinanceOverview;
