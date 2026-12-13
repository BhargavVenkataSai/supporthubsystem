import { Link } from "react-router-dom";
import PriorityBadge from "./PriorityBadge";
import StatusBadge from "./StatusBadge";
import { dateFormat } from "../ticketOptions";

export default function TicketCard({ ticket }) {
  return (
    <li className="card p-4 sm:p-5">
      <article>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-52">
            <span className="font-mono text-xs tabular-nums text-muted-foreground">#{ticket.id}</span>
            <h2 className="font-semibold [overflow-wrap:anywhere]">
              <Link to={"/tickets/" + ticket.id} className="text-lg font-bold hover:text-primary focus:text-primary">{ticket.subject}</Link>
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </div>
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">{ticket.description}</p>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
          <span>Opened by {ticket.owner.username}</span>
          <span>{ticket.assignee ? "Assigned to " + ticket.assignee.username : "Unassigned"}</span>
          <span>{ticket.comment_count ?? 0} comments</span>
          <time dateTime={ticket.updated_at}>{dateFormat.format(new Date(ticket.updated_at))}</time>
        </div>
      </article>
    </li>
  );
}
