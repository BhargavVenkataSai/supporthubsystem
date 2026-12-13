import { label } from "../ticketOptions";

const STYLES = {
  OPEN: "bg-primary/10 text-primary-deep",
  IN_PROGRESS: "bg-secondary/15 text-secondary-deep",
  RESOLVED: "bg-primary text-primary-foreground",
  CLOSED: "bg-muted text-muted-foreground",
};

export default function StatusBadge({ status }) {
  return (
    <span className={`badge ${STYLES[status] || "bg-muted text-muted-foreground"}`}>
      {label(status)}
    </span>
  );
}
