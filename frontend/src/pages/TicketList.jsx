import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import client, { getAll } from "../api/client";
import TicketCard from "../components/TicketCard";
import Pagination from "../components/Pagination";
import { useAuth } from "../context/AuthContext";
import { statuses, priorities, label } from "../ticketOptions";

const titles = { USER: "My Tickets", SUPPORT_AGENT: "My Support Queue", ADMIN: "All Tickets" };

export default function TicketList() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [agents, setAgents] = useState([]);
  const [agentError, setAgentError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    client.get("/tickets/", { params: new URLSearchParams(query), signal: controller.signal })
      .then(({ data }) => setResult({ query, attempt, data }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ query, attempt, error: true });
      });
    return () => controller.abort();
  }, [query, attempt]);

  useEffect(() => {
    if (user.role === "USER") return;
    const controller = new AbortController();
    getAll("/agents/", controller.signal).then(setAgents).catch(() => {
      if (!controller.signal.aborted) setAgentError(true);
    });
    return () => controller.abort();
  }, [user.role]);

  function changed(key, value) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: key === "search" });
  }

  function pageLink(number) {
    const next = new URLSearchParams(params);
    next.set("page", number);
    return "?" + next;
  }

  const current = result?.query === query && result.attempt === attempt ? result : null;

  return (
    <div className="page">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title">{titles[user.role]}</h1>
        <Link to="/tickets/new" className="btn btn-primary">New Ticket</Link>
      </header>
      <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(4,minmax(0,1fr))]">
        <label className="text-sm font-semibold">Search Tickets
          <input className="field mt-1" name="search" type="search" autoComplete="off"
            placeholder="Subject, status, or username…" value={params.get("search") || ""}
            onChange={(event) => changed("search", event.target.value)} />
        </label>
        <Filter name="status" title="Status" params={params} change={changed} options={statuses.map((value) => [value, label(value)])} />
        <Filter name="priority" title="Priority" params={params} change={changed} options={priorities.map((value) => [value, label(value)])} />
        {user.role !== "USER" && <Filter name="assignee" title="Assignee" params={params} change={changed} options={agents.map((agent) => [agent.id, agent.username])} />}
        <Filter name="ordering" title="Sort By" params={params} change={changed} options={[
          ["-updated_at", "Recently updated"], ["created_at", "Oldest first"], ["-priority", "Highest priority"], ["priority", "Lowest priority"],
        ]} defaultLabel="Newest first" />
        {agentError && <p role="alert" className="field-error">Could not load assignee options.</p>}
      </div>
      {!current && <p className="feedback" role="status">Loading tickets…</p>}
      {current?.error && <div className="feedback" role="alert">
        Could not load tickets. <button className="link" onClick={() => setAttempt(attempt + 1)}>Retry</button>
        {" · "}<Link className="link" to="/tickets">Reset Filters</Link>
      </div>}
      {current?.data && (
        <>
          <p role="status" className="mb-3 text-sm text-muted-foreground">
            {new Intl.NumberFormat().format(current.data.count)} {current.data.count === 1 ? "ticket" : "tickets"}
          </p>
          {current.data.results.length ? (
            <ul className="space-y-3">{current.data.results.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />)}</ul>
          ) : (
            <div className="feedback">
              <h2 className="font-semibold text-foreground">No Tickets Found</h2>
              <p>{query ? "Change or clear the filters to see more tickets." : "Open a new ticket to request support."}</p>
              {query && <Link className="link" to="/tickets">Clear Filters</Link>}
            </div>
          )}
          <Pagination page={page} count={current.data.count} pageLink={pageLink} name="Ticket pages" />
        </>
      )}
    </div>
  );
}

function Filter({ name, title, params, change, options, defaultLabel = "All" }) {
  return (
    <label className="min-w-0 text-sm font-semibold">{title}
      <select aria-label={title} name={name} className="field mt-1" value={params.get(name) || ""} onChange={(event) => change(name, event.target.value)}>
        <option value="">{defaultLabel}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}
