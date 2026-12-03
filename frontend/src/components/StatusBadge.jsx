export default function StatusBadge({ value }) {
  const rawValue = String(value || "UNKNOWN");
  const labels = {
    ACTIVE: "Active",
    INACTIVE: "Inactive",
    ARCHIVED: "Archived",
    RUNNING: "Running",
    END: "Ended",
    PENDING: "Pending",
    PAID: "Paid",
    UNPAID: "Unpaid",
    PARTIAL: "Partially paid",
    OVERDUE: "Overdue",
    CANCELLED: "Cancelled",
    DUE: "Due",
    CURRENT: "Current",
    UNKNOWN: "Unknown"
  };
  const label = labels[rawValue.toUpperCase()]
    || rawValue.toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  const statusClass = rawValue.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return <span className={`status-badge ${statusClass}`} title={rawValue}>{label}</span>;
}
