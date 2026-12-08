"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { apiRequest } from "@/lib/api-client";

/**
 * Admin security dashboard. Every number on this page comes from the
 * admin API — nothing is invented here. Empty sections say so plainly.
 * The role check already ran on the server; this page only displays
 * what the API returns.
 */

interface Overview {
  usersByRole: Record<string, number>;
  totalUsers: number;
  activeSessions: number;
  failedLoginsLast24h: number;
  securityAlertsLast24h: number;
  recentAdminOps: {
    id: string;
    type: string;
    outcome: string;
    userId: string | null;
    severity: string;
    createdAt: string;
  }[];
}

interface SafeUser {
  id: string;
  email: string;
  role: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  createdAt: string;
}

interface AdminSessionRow {
  id: string;
  userId: string;
  email: string | null;
  ip: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
}

interface AuditRow {
  id: string;
  userId: string | null;
  type: string;
  outcome: string;
  severity: string;
  createdAt: string;
}

interface Health {
  database: { status: string; detail: string };
  backups: { status: string; detail: string };
  execution: { status: string; detail: string };
  checkedAt: string;
}

const ROLES = ["STUDENT", "INSTRUCTOR", "ADMIN", "GUEST"];
const AUDIT_TYPES = [
  "login",
  "register",
  "logout",
  "role_change",
  "admin_session_revoke",
  "session_revoke",
  "password_reset_complete",
  "mfa_disable",
  "rate_limit_hit",
  "csrf_failure",
  "forbidden_attempt",
  "security_alert",
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {description}
      </p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-sm text-zinc-500 dark:text-zinc-400">{text}</p>;
}

function formatTime(value: string): string {
  return new Date(value).toLocaleString();
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [userTotal, setUserTotal] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [userRole, setUserRole] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [securityEvents, setSecurityEvents] = useState<AuditRow[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditRow[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditType, setAuditType] = useState("");
  const [auditSeverity, setAuditSeverity] = useState("");
  const [auditUser, setAuditUser] = useState("");
  const [auditOutcome, setAuditOutcome] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadUsers = useCallback(
    async (page: number, role: string, search: string) => {
      const params = new URLSearchParams({ page: String(page) });
      if (role) {
        params.set("role", role);
      }
      if (search.trim()) {
        params.set("search", search.trim());
      }
      const result = await apiRequest<{
        users: SafeUser[];
        total: number;
      }>(`/api/admin/users?${params.toString()}`);
      if (result.ok && result.data) {
        setUsers(result.data.users);
        setUserTotal(result.data.total);
      }
    },
    []
  );

  const loadAudit = useCallback(
    async (
      page: number,
      filters: {
        from: string;
        to: string;
        type: string;
        severity: string;
        userId: string;
        outcome: string;
      }
    ) => {
      const params = new URLSearchParams({ page: String(page) });
      if (filters.from) {
        params.set("from", filters.from);
      }
      if (filters.to) {
        params.set("to", filters.to);
      }
      if (filters.type) {
        params.set("type", filters.type);
      }
      if (filters.severity) {
        params.set("severity", filters.severity);
      }
      if (filters.userId) {
        params.set("userId", filters.userId);
      }
      if (filters.outcome) {
        params.set("outcome", filters.outcome);
      }
      const result = await apiRequest<{
        events: AuditRow[];
        total: number;
      }>(`/api/admin/audit?${params.toString()}`);
      if (result.ok && result.data) {
        setAuditEvents(result.data.events);
        setAuditTotal(result.data.total);
      }
    },
    []
  );

  const loadAll = useCallback(async () => {
    const overviewResult = await apiRequest<Overview>("/api/admin/overview");
    if (!overviewResult.ok) {
      setError(
        overviewResult.error ?? "Could not load the admin dashboard."
      );
      setLoading(false);
      return;
    }
    setOverview(overviewResult.data);
    const healthResult = await apiRequest<Health>("/api/admin/health");
    if (healthResult.ok && healthResult.data) {
      setHealth(healthResult.data);
    }
    const sessionResult = await apiRequest<{ sessions: AdminSessionRow[] }>(
      "/api/admin/sessions"
    );
    if (sessionResult.ok && sessionResult.data) {
      setSessions(sessionResult.data.sessions);
    }
    const securityResult = await apiRequest<{ events: AuditRow[] }>(
      "/api/admin/security-events?pageSize=25"
    );
    if (securityResult.ok && securityResult.data) {
      setSecurityEvents(securityResult.data.events);
    }
    await loadUsers(1, "", "");
    await loadAudit(1, {
      from: "",
      to: "",
      type: "",
      severity: "",
      userId: "",
      outcome: "",
    });
    setLoading(false);
  }, [loadUsers, loadAudit]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (cancelled) {
        return;
      }
      await loadAll();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  async function applyUserFilters() {
    setUserPage(1);
    await loadUsers(1, userRole, userSearch);
  }

  async function applyAuditFilters() {
    setAuditPage(1);
    await loadAudit(1, {
      from: auditFrom,
      to: auditTo,
      type: auditType,
      severity: auditSeverity,
      userId: auditUser,
      outcome: auditOutcome,
    });
  }

  async function changeRole(user: SafeUser, newRole: string) {
    if (newRole === user.role || newRole === "") {
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await apiRequest<{ user: SafeUser }>(
      `/api/admin/users/${user.id}/role`,
      { method: "PATCH", body: { role: newRole } }
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      setNotice(result.error ?? "Could not change that role.");
      return;
    }
    setNotice(`Role for ${user.email} changed to ${newRole}.`);
    await loadUsers(userPage, userRole, userSearch);
    const overviewResult = await apiRequest<Overview>("/api/admin/overview");
    if (overviewResult.ok && overviewResult.data) {
      setOverview(overviewResult.data);
    }
  }

  async function revokeSession(session: AdminSessionRow) {
    setBusy(true);
    setNotice(null);
    const result = await apiRequest<{ ok: boolean }>(
      `/api/admin/sessions/${session.id}`,
      { method: "DELETE" }
    );
    setBusy(false);
    if (!result.ok) {
      setNotice(result.error ?? "Could not revoke that session.");
      return;
    }
    setNotice(`Session for ${session.email ?? session.userId} revoked.`);
    setSessions((current) =>
      current.filter((row) => row.id !== session.id)
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 px-6 py-16 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <p className="mx-auto max-w-5xl text-sm text-zinc-500">
          Loading the admin dashboard…
        </p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="min-h-screen bg-zinc-50 px-6 py-16 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <main className="mx-auto max-w-5xl">
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {error ?? "Could not load the admin dashboard."}
          </p>
          <p className="mt-4 text-sm">
            <Link className="underline underline-offset-2" href="/">
              Back to DSA Learning Studio
            </Link>
          </p>
        </main>
      </div>
    );
  }

  const failedLogins = securityEvents.filter(
    (event) => event.type === "login" && event.outcome === "failure"
  );
  const suspicious = securityEvents.filter(
    (event) => event.type !== "login" || event.outcome !== "failure"
  );

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-10">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">
            Admin security dashboard
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Users, sessions, and security events for DSA Learning Studio.
            Every number below comes from the server.
          </p>
          <p className="mt-2 text-sm">
            <Link className="underline underline-offset-2" href="/">
              Back to DSA Learning Studio
            </Link>
          </p>
        </header>

        {notice ? (
          <p
            role="status"
            className="rounded-md border border-zinc-200 bg-zinc-100 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
          >
            {notice}
          </p>
        ) : null}

        <Section
          title="Users by role"
          description="Accounts on the platform, counted by role."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-2xl font-bold">{overview.totalUsers}</p>
              <p className="text-sm text-zinc-500">Total users</p>
            </div>
            {ROLES.map((role) => (
              <div
                key={role}
                className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <p className="text-2xl font-bold">
                  {overview.usersByRole[role] ?? 0}
                </p>
                <p className="text-sm text-zinc-500">{role}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-2xl font-bold">{overview.activeSessions}</p>
              <p className="text-sm text-zinc-500">Active sessions</p>
            </div>
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-2xl font-bold">
                {overview.failedLoginsLast24h}
              </p>
              <p className="text-sm text-zinc-500">
                Failed logins, last 24 hours
              </p>
            </div>
            <div className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-2xl font-bold">
                {overview.securityAlertsLast24h}
              </p>
              <p className="text-sm text-zinc-500">
                Security alerts, last 24 hours
              </p>
            </div>
          </div>
        </Section>

        <Section
          title="Users"
          description="Filter by role or search by email. Changing a role is audited. You cannot remove your own admin role, or the last admin's."
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              Role
              <select
                value={userRole}
                onChange={(event) => setUserRole(event.target.value)}
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="">All roles</option>
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Search email
              <input
                type="search"
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="name@example.com"
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
            <button
              type="button"
              onClick={() => void applyUserFilters()}
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Apply
            </button>
          </div>
          {users.length === 0 ? (
            <p className="mt-4">
              <Empty text="No users match these filters." />
            </p>
          ) : (
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-2 pr-2 font-medium">Email</th>
                  <th className="py-2 pr-2 font-medium">Role</th>
                  <th className="py-2 pr-2 font-medium">Joined</th>
                  <th className="py-2 font-medium">Change role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-zinc-100 dark:border-zinc-800"
                  >
                    <td className="py-2 pr-2">{user.email}</td>
                    <td className="py-2 pr-2">{user.role}</td>
                    <td className="py-2 pr-2">
                      {formatTime(user.createdAt)}
                    </td>
                    <td className="py-2">
                      <select
                        aria-label={`Change role for ${user.email}`}
                        value={user.role}
                        disabled={busy}
                        onChange={(event) =>
                          void changeRole(user, event.target.value)
                        }
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-3 flex items-center gap-3 text-sm">
            <span>
              {userTotal} user{userTotal === 1 ? "" : "s"} · page {userPage}
            </span>
            <button
              type="button"
              disabled={userPage <= 1}
              onClick={() => {
                const next = userPage - 1;
                setUserPage(next);
                void loadUsers(next, userRole, userSearch);
              }}
              className="rounded-md border border-zinc-300 px-2 py-1 disabled:opacity-50 dark:border-zinc-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={userPage * 25 >= userTotal}
              onClick={() => {
                const next = userPage + 1;
                setUserPage(next);
                void loadUsers(next, userRole, userSearch);
              }}
              className="rounded-md border border-zinc-300 px-2 py-1 disabled:opacity-50 dark:border-zinc-700"
            >
              Next
            </button>
          </div>
        </Section>

        <Section
          title="Active sessions"
          description="Every live session, with the account, IP address, and browser. Revoking a session signs that device out."
        >
          {sessions.length === 0 ? (
            <Empty text="No active sessions." />
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-2 pr-2 font-medium">Account</th>
                  <th className="py-2 pr-2 font-medium">IP</th>
                  <th className="py-2 pr-2 font-medium">Browser</th>
                  <th className="py-2 pr-2 font-medium">Expires</th>
                  <th className="py-2 font-medium">Revoke</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr
                    key={session.id}
                    className="border-b border-zinc-100 dark:border-zinc-800"
                  >
                    <td className="py-2 pr-2">
                      {session.email ?? session.userId}
                    </td>
                    <td className="py-2 pr-2">{session.ip}</td>
                    <td className="max-w-40 truncate py-2 pr-2">
                      {session.userAgent}
                    </td>
                    <td className="py-2 pr-2">
                      {formatTime(session.expiresAt)}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void revokeSession(session)}
                        className="rounded-md border border-red-300 px-2 py-1 text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section
          title="Failed logins and suspicious auth events"
          description="Recent security events: failed sign-ins, blocked requests, and denied privilege attempts."
        >
          {failedLogins.length === 0 && suspicious.length === 0 ? (
            <Empty text="No events yet." />
          ) : (
            <>
              <h3 className="text-sm font-semibold">
                Failed logins ({failedLogins.length})
              </h3>
              {failedLogins.length === 0 ? (
                <p className="mt-2">
                  <Empty text="No failed logins in the latest events." />
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {failedLogins.map((event) => (
                    <li key={event.id}>
                      {formatTime(event.createdAt)} — failed sign-in
                      {event.userId ? ` for user ${event.userId}` : ""}
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="mt-4 text-sm font-semibold">
                Other suspicious events ({suspicious.length})
              </h3>
              {suspicious.length === 0 ? (
                <p className="mt-2">
                  <Empty text="No other suspicious events." />
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {suspicious.map((event) => (
                    <li key={event.id}>
                      {formatTime(event.createdAt)} — {event.type} (
                      {event.severity}, {event.outcome})
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Section>

        <Section
          title="Recent admin operations"
          description="The latest role changes and admin session revocations."
        >
          {overview.recentAdminOps.length === 0 ? (
            <Empty text="No admin operations yet." />
          ) : (
            <ul className="space-y-1 text-sm">
              {overview.recentAdminOps.map((op) => (
                <li key={op.id}>
                  {formatTime(op.createdAt)} — {op.type} ({op.outcome})
                  {op.userId ? ` by user ${op.userId}` : ""}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          title="API anomalies and code execution"
          description="Blocked or unusual API traffic, and the state of the code execution service."
        >
          <p className="text-sm leading-6">
            Execution service:{" "}
            {health ? health.execution.detail : "Loading…"}
          </p>
          <p className="mt-2 text-sm leading-6">
            No execution service yet — execution failures will be listed here
            once Phase 4 adds the runner.
          </p>
          <p className="mt-2 text-sm leading-6">
            API anomalies in the latest security events:{" "}
            {
              securityEvents.filter(
                (event) =>
                  event.type === "rate_limit_hit" ||
                  event.type === "csrf_failure" ||
                  event.type === "forbidden_attempt"
              ).length
            }
            . When there are none, this section stays at zero rather than
            showing a made-up number.
          </p>
        </Section>

        <Section
          title="Dependencies and backups"
          description="Live status, checked when this page loaded."
        >
          {health ? (
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="font-medium">Database: {health.database.status}</dt>
                <dd className="text-zinc-600 dark:text-zinc-400">
                  {health.database.detail}
                </dd>
              </div>
              <div>
                <dt className="font-medium">Backups: {health.backups.status}</dt>
                <dd className="text-zinc-600 dark:text-zinc-400">
                  {health.backups.detail}
                </dd>
              </div>
              <div>
                <dt className="font-medium">
                  Code execution: {health.execution.status}
                </dt>
                <dd className="text-zinc-600 dark:text-zinc-400">
                  {health.execution.detail}
                </dd>
              </div>
              <p className="text-xs text-zinc-500">
                Checked at {formatTime(health.checkedAt)}
              </p>
            </dl>
          ) : (
            <Empty text="Health status is not available." />
          )}
        </Section>

        <Section
          title="Recent audit events"
          description="Filter the audit log by date, event type, severity, user, or outcome. Audit rows are append-only."
        >
          <div className="flex flex-wrap items-end gap-3 text-sm">
            <label>
              From
              <input
                type="date"
                value={auditFrom}
                onChange={(event) => setAuditFrom(event.target.value)}
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={auditTo}
                onChange={(event) => setAuditTo(event.target.value)}
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
            <label>
              Type
              <select
                value={auditType}
                onChange={(event) => setAuditType(event.target.value)}
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="">All types</option>
                {AUDIT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Severity
              <select
                value={auditSeverity}
                onChange={(event) => setAuditSeverity(event.target.value)}
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="">All severities</option>
                <option value="info">info</option>
                <option value="warning">warning</option>
                <option value="critical">critical</option>
              </select>
            </label>
            <label>
              User id
              <input
                type="text"
                value={auditUser}
                onChange={(event) => setAuditUser(event.target.value)}
                placeholder="user id"
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
            <label>
              Outcome
              <select
                value={auditOutcome}
                onChange={(event) => setAuditOutcome(event.target.value)}
                className="ml-2 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="">All outcomes</option>
                <option value="success">success</option>
                <option value="failure">failure</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => void applyAuditFilters()}
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Apply filters
            </button>
          </div>
          {auditEvents.length === 0 ? (
            <p className="mt-4">
              <Empty text="No events yet." />
            </p>
          ) : (
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-2 pr-2 font-medium">When</th>
                  <th className="py-2 pr-2 font-medium">Type</th>
                  <th className="py-2 pr-2 font-medium">Severity</th>
                  <th className="py-2 pr-2 font-medium">Outcome</th>
                  <th className="py-2 font-medium">User</th>
                </tr>
              </thead>
              <tbody>
                {auditEvents.map((event) => (
                  <tr
                    key={event.id}
                    className="border-b border-zinc-100 dark:border-zinc-800"
                  >
                    <td className="py-2 pr-2">
                      {formatTime(event.createdAt)}
                    </td>
                    <td className="py-2 pr-2">{event.type}</td>
                    <td className="py-2 pr-2">{event.severity}</td>
                    <td className="py-2 pr-2">{event.outcome}</td>
                    <td className="py-2">{event.userId ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-3 flex items-center gap-3 text-sm">
            <span>
              {auditTotal} event{auditTotal === 1 ? "" : "s"} · page{" "}
              {auditPage}
            </span>
            <button
              type="button"
              disabled={auditPage <= 1}
              onClick={() => {
                const next = auditPage - 1;
                setAuditPage(next);
                void loadAudit(next, {
                  from: auditFrom,
                  to: auditTo,
                  type: auditType,
                  severity: auditSeverity,
                  userId: auditUser,
                  outcome: auditOutcome,
                });
              }}
              className="rounded-md border border-zinc-300 px-2 py-1 disabled:opacity-50 dark:border-zinc-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={auditPage * 25 >= auditTotal}
              onClick={() => {
                const next = auditPage + 1;
                setAuditPage(next);
                void loadAudit(next, {
                  from: auditFrom,
                  to: auditTo,
                  type: auditType,
                  severity: auditSeverity,
                  userId: auditUser,
                  outcome: auditOutcome,
                });
              }}
              className="rounded-md border border-zinc-300 px-2 py-1 disabled:opacity-50 dark:border-zinc-700"
            >
              Next
            </button>
          </div>
        </Section>
      </main>
    </div>
  );
}
