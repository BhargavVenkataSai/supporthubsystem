import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import client from "../api/client";
import AccountFields from "../components/AccountFields";
import { setFormError } from "../formErrors";
import Pagination from "../components/Pagination";
import { label, priorities, roles, statuses } from "../ticketOptions";

const number = new Intl.NumberFormat();

export default function AdminPanel() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [stats, setStats] = useState();
  const [result, setResult] = useState();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    client.get("/tickets/stats/", { signal: controller.signal })
      .then(({ data }) => setStats(data))
      .catch(() => { if (!controller.signal.aborted) setStats(null); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const controller = new AbortController();
    client.get("/admin/users/", { params: { page }, signal: controller.signal })
      .then(({ data }) => setResult({ page, revision, data }))
      .catch(() => { if (!controller.signal.aborted) setResult({ page, revision, error: true }); });
    return () => controller.abort();
  }, [page, revision]);

  const current = result?.page === page && result.revision === revision ? result : null;

  async function changeUser(user, update) {
    if (!update && !window.confirm("Remove " + user.username + "? This also removes their tickets and comments.")) return;
    setBusy(true);
    try {
      const path = "/admin/users/" + user.id + "/";
      if (update) await client.patch(path, update);
      else await client.delete(path);
      if (!update && page > 1 && current.data.results.length === 1) setParams({ page: page - 1 });
      setRevision((value) => value + 1);
      toast.success(update ? "User updated." : "User removed.");
    } catch {
      toast.error("Could not save this change. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function created() {
    setShowCreate(false);
    setParams({});
    setRevision((value) => value + 1);
    toast.success("User created.");
  }

  return (
    <div className="page space-y-8">
      <h1 className="page-title">Admin Panel</h1>
      <section aria-labelledby="stats">
        <h2 id="stats" className="mb-3 text-xl font-semibold">Ticket Statistics</h2>
        {stats === undefined ? <p className="feedback" role="status">Loading statistics…</p>
          : stats === null ? <p className="feedback" role="alert">Could not load statistics.{" "}
            <button className="link" onClick={() => setRevision(revision + 1)}>Retry</button></p>
            : <>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Stat title="Total Tickets" value={stats.total_tickets} />
                <Stat title="Users" value={stats.total_users} />
                <Stat title="Agents" value={stats.total_agents} />
              </dl>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Breakdown title="By Status" values={stats.by_status} options={statuses} />
                <Breakdown title="By Priority" values={stats.by_priority} options={priorities} />
              </div>
            </>}
      </section>
      <section aria-labelledby="manage">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="manage" className="text-xl font-semibold">User Management</h2>
          <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)} aria-expanded={showCreate}>
            {showCreate ? "Cancel" : "New User"}
          </button>
        </header>
        {showCreate && <CreateUser onCreated={created} />}
        {!current ? <p className="feedback" role="status">Loading users…</p>
          : current.error ? <p className="feedback" role="alert">Could not load users.{" "}
            <button className="link" onClick={() => setRevision(revision + 1)}>Retry</button>
            {" · "}<Link className="link" to="/admin">First Page</Link></p>
            : current.data.results.length ? (
              <>
                <ul className="divide-y divide-border card">
                  {current.data.results.map((user) => (
                    <li key={user.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <h3 className="font-semibold">{user.username}</h3>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                        <span className={"badge mt-1 " + (user.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                          {user.is_active ? "Active" : "Disabled"}
                        </span>
                      </div>
                      <label className="text-sm font-semibold">Role <span className="sr-only">for {user.username}</span>
                        <select aria-label={"Role for " + user.username} name="role" className="field mt-1" value={user.role} disabled={busy}
                          onChange={(event) => changeUser(user, { role: event.target.value })}>
                          {roles.map((role) => <option key={role} value={role}>{label(role)}</option>)}
                        </select>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button className="btn btn-outline" disabled={busy} onClick={() => changeUser(user, { is_active: !user.is_active })}>
                          {user.is_active ? "Disable" : "Enable"} <span className="sr-only">{user.username}</span>
                        </button>
                        <button className="btn btn-outline text-destructive" disabled={busy} onClick={() => changeUser(user)}>
                          Remove <span className="sr-only">{user.username}</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <Pagination page={page} count={current.data.count} name="User pages" pageLink={(value) => "?page=" + value} />
              </>
            ) : <p className="feedback">No users found.</p>}
      </section>
    </div>
  );
}

function CreateUser({ onCreated }) {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } =
    useForm({ defaultValues: { role: "USER" } });
  async function submit(data) {
    try {
      await client.post("/admin/users/", data);
      onCreated();
    } catch (error) {
      setFormError(error, ["username", "email", "password", "role"], setError, "Could not create the user. Try again.");
    }
  }

  return (
    <form className="card mb-4 max-w-xl space-y-4 p-4 sm:p-6" onSubmit={handleSubmit(submit)} noValidate>
      <h3 className="text-lg font-semibold">Create a User</h3>
      <AccountFields register={register} errors={errors} />
      <label className="block text-sm font-semibold">Role
        <select aria-label="Role" className="field mt-1" {...register("role")}>
          {roles.map((role) => <option key={role} value={role}>{label(role)}</option>)}
        </select>
      </label>
      {errors.role && <p className="field-error" role="alert">{errors.role.message}</p>}
      {errors.root && <p className="field-error" role="alert">{errors.root.message}</p>}
      <button className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? "Creating User…" : "Create User"}</button>
    </form>
  );
}

function Stat({ title, value }) {
  return <div className="card p-4"><dt className="text-sm text-muted-foreground">{title}</dt><dd className="text-2xl font-bold tabular-nums">{number.format(value)}</dd></div>;
}

function Breakdown({ title, values, options }) {
  return (
    <div className="card p-4">
      <h3 className="mb-2 font-semibold">{title}</h3>
      <dl className="space-y-1 text-sm">
        {options.map((key) => (
          <div key={key} className="flex justify-between gap-4"><dt>{label(key)}</dt><dd className="tabular-nums">{number.format(values[key] || 0)}</dd></div>
        ))}
      </dl>
    </div>
  );
}
