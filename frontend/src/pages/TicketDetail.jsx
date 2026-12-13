import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import client, { getAll } from "../api/client";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import PriorityBadge from "../components/PriorityBadge";
import RatingStars from "../components/RatingStars";
import { dateFormat, errorMessage, label, priorities, statuses } from "../ticketOptions";

const transitions = {
  OPEN: ["IN_PROGRESS", "CLOSED"],
  IN_PROGRESS: ["RESOLVED", "OPEN", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
};

export default function TicketDetail() {
  const { id } = useParams();
  return <Ticket key={id} id={id} />;
}

function Ticket({ id }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const path = "/tickets/" + id + "/";
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [agents, setAgents] = useState([]);
  const [agentError, setAgentError] = useState(false);
  const [rating, setRating] = useState(undefined);
  const [ratingError, setRatingError] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState("");
  const [commentError, setCommentError] = useState("");
  const [stars, setStars] = useState(0);
  const owner = ticket?.owner.id === user.id;
  const admin = user.role === "ADMIN";
  const manager = admin || (user.role === "SUPPORT_AGENT" && ticket?.assignee?.id === user.id);
  const canRate = ["RESOLVED", "CLOSED"].includes(ticket?.status);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      client.get(path, options),
      getAll(path + "comments/", controller.signal),
      client.get(path + "attachments/", options),
    ]).then(([details, thread, files]) => {
      setTicket(details.data);
      setComments(thread);
      setAttachments(files.data);
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(
        [403, 404].includes(error.response?.status)
          ? "This ticket is unavailable or you do not have access."
          : "Could not load the ticket. Try again."
      );
    });
    return () => controller.abort();
  }, [path, attempt]);

  useEffect(() => {
    if (!manager) return;
    const controller = new AbortController();
    getAll("/agents/", controller.signal).then(setAgents).catch(() => {
      if (!controller.signal.aborted) setAgentError(true);
    });
    return () => controller.abort();
  }, [manager]);

  useEffect(() => {
    if (!canRate) return;
    const controller = new AbortController();
    client.get(path + "rating/", { signal: controller.signal }).then(({ data }) => setRating(data)).catch((error) => {
      if (controller.signal.aborted) return;
      if (error.response?.status === 404) setRating(null);
      else setRatingError(true);
    });
    return () => controller.abort();
  }, [canRate, path]);

  async function run(action, request, success, failure) {
    setBusy(action);
    try {
      await request();
      if (success) toast.success(success);
    } catch (error) {
      toast.error(errorMessage(error, failure));
    } finally {
      setBusy("");
    }
  }

  function update(field, value) {
    return run(field, async () => {
      const response = field === "priority"
        ? await client.patch(path, { priority: value })
        : await client.post(path + field + "/", field === "assign" ? { assignee_id: value } : { status: value });
      if (field === "assign" && !admin && !owner && response.data.assignee?.id !== user.id) {
        navigate("/tickets", { replace: true });
      } else {
        setTicket(response.data);
      }
    }, "Ticket updated.", "Could not update the ticket. Try again.");
  }

  function addComment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form).get("body").trim();
    if (!body) {
      setCommentError("Enter a comment.");
      form.elements.namedItem("body").focus();
      return;
    }
    run("comment", async () => {
      const { data } = await client.post(path + "comments/", { body });
      setComments((thread) => [...thread, data]);
      form.reset();
    }, "Comment posted.", "Could not post the comment. Try again.");
  }

  function addAttachment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("file").size > 10485760) {
      toast.error("Choose a file no larger than 10 MB.");
      return;
    }
    run("upload", async () => {
      const response = await client.post(path + "attachments/", data);
      setAttachments((files) => [...files, response.data]);
      form.reset();
    }, "Attachment added.", "Could not upload the attachment. Try again.");
  }

  function download(file) {
    run("download", async () => {
      const { data } = await client.get(path + "attachments/" + file.id + "/", { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "", "Could not download the attachment. Check your access and try again.");
  }

  function submitRating(event) {
    event.preventDefault();
    const feedback = new FormData(event.currentTarget).get("feedback");
    run("rate", async () => {
      const { data } = await client.post(path + "rating/", { stars, feedback });
      setRating(data);
    }, "Rating submitted.", "Could not submit your rating. Try again.");
  }

  const nextStatuses = ticket && (admin ? statuses.filter((status) => status !== ticket.status) : transitions[ticket.status]);
  const canEditPriority = manager || (owner && user.role === "USER");
  const canUpload = manager || (owner && user.role === "USER");

  return (
    <div className="page">
      <Link to="/tickets" className="link text-sm">Back to Tickets</Link>
      {loadError ? (
        <div className="feedback mt-4" role="alert">{loadError}{" "}
          <button className="link" onClick={() => { setLoadError(""); setAttempt(attempt + 1); }}>Retry</button>
        </div>
      ) : !ticket ? <p className="feedback mt-4" role="status">Loading ticket…</p> : (
        <>
          <header className="mb-6 mt-4">
            <p className="text-sm text-muted-foreground">Ticket #{id}</p>
            <h1 className="page-title [overflow-wrap:anywhere]">{ticket.subject}</h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge status={ticket.status} /> <PriorityBadge priority={ticket.priority} />
            </div>
          </header>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="space-y-5">
              <section className="card p-4 sm:p-6">
                <h2 className="text-lg font-semibold">Description</h2>
                <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{ticket.description}</p>
              </section>
              <section className="card p-4 sm:p-6">
                <h2 className="text-lg font-semibold">Comments</h2>
                {comments.length ? (
                  <ol className="mt-3 divide-y divide-border">
                    {comments.map((comment) => (
                      <li key={comment.id} className="py-3 [overflow-wrap:anywhere]">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <strong>{comment.author.username}</strong>
                          <time className="text-xs text-muted-foreground" dateTime={comment.created_at}>{dateFormat.format(new Date(comment.created_at))}</time>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap">{comment.body}</p>
                      </li>
                    ))}
                  </ol>
                ) : <p className="mt-2 text-sm text-muted-foreground">No comments yet.</p>}
                <form className="mt-4 space-y-2" onSubmit={addComment}>
                  <label htmlFor="body" className="label">Add a Comment</label>
                  <textarea id="body" name="body" className="field" rows={3} required autoComplete="off"
                    aria-invalid={Boolean(commentError)} aria-describedby={commentError ? "comment-error" : undefined}
                    onChange={() => setCommentError("")} />
                  {commentError && <p id="comment-error" className="field-error" role="alert">{commentError}</p>}
                  <button className="btn btn-primary" disabled={Boolean(busy)}>{busy === "comment" ? "Posting…" : "Post Comment"}</button>
                </form>
              </section>
              {(canRate || rating) && (
                <section className="card p-4 sm:p-6">
                  <h2 className="mb-3 text-lg font-semibold">Resolution Rating</h2>
                  {rating ? (
                    <div>
                      <RatingStars value={rating.stars} readOnly />
                      {rating.feedback && <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{rating.feedback}</p>}
                    </div>
                  ) : ratingError ? <p role="alert" className="field-error">Could not load the rating. Reload the page to try again.</p>
                    : rating === undefined ? <p role="status">Loading rating…</p>
                      : owner ? (
                        <form className="space-y-3" onSubmit={submitRating}>
                          <RatingStars value={stars} onChange={setStars} />
                          <label htmlFor="feedback" className="label">Feedback (optional)</label>
                          <textarea id="feedback" name="feedback" className="field" rows={3} autoComplete="off" />
                          <button className="btn btn-primary" disabled={Boolean(busy)}>{busy === "rate" ? "Submitting…" : "Submit Rating"}</button>
                        </form>
                      ) : <p className="text-sm text-muted-foreground">No rating yet.</p>}
                </section>
              )}
            </div>
            <div className="space-y-5">
              <section className="card p-4 sm:p-5">
                <h2 className="text-lg font-semibold">Ticket Details</h2>
                <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm [overflow-wrap:anywhere]">
                  <dt>Owner</dt><dd>{ticket.owner.username}</dd>
                  <dt>Assignee</dt><dd>{ticket.assignee?.username || "Unassigned"}</dd>
                  <dt>Created</dt><dd><time dateTime={ticket.created_at}>{dateFormat.format(new Date(ticket.created_at))}</time></dd>
                  <dt>Updated</dt><dd><time dateTime={ticket.updated_at}>{dateFormat.format(new Date(ticket.updated_at))}</time></dd>
                </dl>
                {(manager || canEditPriority) && (
                  <fieldset disabled={Boolean(busy)} className="mt-4 space-y-3 border-t border-border pt-3">
                    {manager && nextStatuses.length > 0 && <label className="block text-sm font-semibold">Change Status
                      <select aria-label="Change Status" name="status" className="field mt-1" value={ticket.status} onChange={(event) => update("status", event.target.value)}>
                        <option value={ticket.status}>{label(ticket.status)}</option>
                        {nextStatuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}
                      </select>
                    </label>}
                    {manager && <label className="block text-sm font-semibold">Assign to Agent
                      <select aria-label="Assign to Agent" name="assignee" className="field mt-1" value={ticket.assignee?.id || ""} disabled={agentError}
                        onChange={(event) => update("assign", Number(event.target.value) || null)}>
                        <option value="">Unassigned</option>
                        {ticket.assignee && !agents.some((agent) => agent.id === ticket.assignee.id) &&
                          <option value={ticket.assignee.id}>{ticket.assignee.username}</option>}
                        {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.username}</option>)}
                      </select>
                    </label>}
                    {agentError && <p className="field-error" role="alert">Could not load agents. Reload the page to try again.</p>}
                    {canEditPriority && <label className="block text-sm font-semibold">Change Priority
                      <select aria-label="Change Priority" name="priority" className="field mt-1" value={ticket.priority} onChange={(event) => update("priority", event.target.value)}>
                        {priorities.map((priority) => <option key={priority} value={priority}>{label(priority)}</option>)}
                      </select>
                    </label>}
                  </fieldset>
                )}
              </section>
              <section className="card p-4 sm:p-5">
                <h2 className="text-lg font-semibold">Attachments</h2>
                {attachments.length ? (
                  <ul className="mt-2 divide-y divide-border">
                    {attachments.map((file) => (
                      <li key={file.id} className="py-2">
                        <button type="button" className="link text-left text-sm [overflow-wrap:anywhere]" disabled={Boolean(busy)}
                          onClick={() => download(file)}>Download {file.name}</button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-muted-foreground">No attachments yet.</p>}
                {canUpload && <form onSubmit={addAttachment} className="mt-3 space-y-2">
                  <label htmlFor="file" className="label">Add an Attachment</label>
                  <input id="file" name="file" type="file" required className="field" aria-describedby="file-limit" />
                  <p id="file-limit" className="text-xs text-muted-foreground">Maximum file size 10 MB.</p>
                  <button className="btn btn-outline" disabled={Boolean(busy)}>{busy === "upload" ? "Uploading…" : "Upload File"}</button>
                </form>}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
