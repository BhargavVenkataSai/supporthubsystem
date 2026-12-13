import { label } from "../ticketOptions";

const STYLES = {
  LOW: "bg-muted text-muted-foreground",
  MEDIUM: "bg-accent text-accent-foreground",
  HIGH: "bg-secondary/20 text-secondary-deep",
  URGENT: "bg-destructive/15 text-destructive",
};

export default function PriorityBadge({ priority }) {
  return (
    <span className={`badge ${STYLES[priority] || "bg-muted text-muted-foreground"}`}>
      {label(priority)}
    </span>
  );
}
