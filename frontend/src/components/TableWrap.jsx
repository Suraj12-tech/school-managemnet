export default function TableWrap({ children, label = "Scrollable table" }) {
  return <div className="table-wrap" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}
