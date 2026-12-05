import { NavLink, Outlet } from "react-router-dom";
import {
  FaChartLine,
  FaArrowDown,
  FaArrowUp,
  FaClock,
  FaExchangeAlt,
} from "react-icons/fa";
import styles from "./Finance.module.css";

const financeTabs = [
  { label: "Overview", path: "/admin/finance", end: true, icon: <FaChartLine /> },
  { label: "Income", path: "/admin/finance/income", icon: <FaArrowDown /> },
  { label: "Expenses", path: "/admin/finance/expenses", icon: <FaArrowUp /> },
  {
    label: "Pending Payments",
    path: "/admin/finance/pending-payments",
    icon: <FaClock />,
  },
  {
    label: "Transaction History",
    path: "/admin/finance/transactions",
    icon: <FaExchangeAlt />,
  },
];

const FinanceLayout = () => {
  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Finance Management</h1>
          <p>
            Track revenue, expenses, pending membership balances, and
            transactions
          </p>
        </div>
      </div>

      <nav className={styles.tabsBar} aria-label="Finance Sections">
        {financeTabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.end}
            className={({ isActive }) =>
              `${styles.tabLink} ${isActive ? styles.tabActive : ""}`
            }
          >
            {tab.icon}
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
};

export default FinanceLayout;
