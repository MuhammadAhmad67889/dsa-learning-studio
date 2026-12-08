import { describe, expect, it } from "vitest";
import { logAudit, queryAudit } from "../src/lib/audit";
import type { AuditDb } from "../src/lib/db";
import { FakeDb, TEST_META } from "./fake-db";

describe("logAudit never stores secrets", () => {
  it("strips password, token and secret keys from metadata, at any depth", async () => {
    const db = new FakeDb();
    await logAudit(db.asAuthDb(), {
      userId: "user-1",
      type: "login",
      outcome: "failure",
      severity: "warning",
      metadata: {
        password: "hunter2",
        token: "abc123",
        mfaSecret: "JBSWY3DPEHPK3PXP",
        sessionToken: "sess-xyz",
        reason: "bad password",
        nested: { apiKey: "key-123", ok: 1 },
        mfa: true,
      },
    });
    expect(db.auditEvents).toHaveLength(1);
    const stored = db.auditEvents[0].metadata as Record<string, unknown>;
    const storedText = JSON.stringify(stored);
    expect(storedText).not.toContain("hunter2");
    expect(storedText).not.toContain("abc123");
    expect(storedText).not.toContain("JBSWY3DPEHPK3PXP");
    expect(storedText).not.toContain("sess-xyz");
    expect(storedText).not.toContain("key-123");
    expect(stored.reason).toBe("bad password");
    expect(stored.mfa).toBe(true);
    expect(
      (stored.nested as Record<string, unknown>).ok
    ).toBe(1);
  });

  it("stores nothing secret when metadata is absent", async () => {
    const db = new FakeDb();
    await logAudit(db.asAuthDb(), {
      userId: null,
      type: "register",
      outcome: "success",
    });
    expect(db.auditEvents).toHaveLength(1);
    expect(db.auditEvents[0].metadata).toBeNull();
  });
});

describe("logAudit never breaks the request", () => {
  it("resolves instead of throwing when the audit write fails", async () => {
    const brokenDb = {
      auditEvent: {
        create: async () => {
          throw new Error("database is down");
        },
      },
    } as unknown as AuditDb;
    await expect(
      logAudit(brokenDb, {
        userId: "user-1",
        type: "login",
        outcome: "success",
      })
    ).resolves.toBeUndefined();
  });
});

describe("queryAudit filters", () => {
  async function seededDb(): Promise<FakeDb> {
    const db = new FakeDb();
    const authDb = db.asAuthDb();
    await logAudit(authDb, {
      userId: "user-1",
      type: "login",
      outcome: "failure",
      severity: "warning",
      ip: TEST_META.ip,
      userAgent: TEST_META.userAgent,
    });
    await logAudit(authDb, {
      userId: "user-1",
      type: "login",
      outcome: "success",
      severity: "info",
    });
    await logAudit(authDb, {
      userId: "user-2",
      type: "role_change",
      outcome: "success",
      severity: "info",
    });
    await logAudit(authDb, {
      userId: "user-2",
      type: "forbidden_attempt",
      outcome: "failure",
      severity: "critical",
    });
    return db;
  }

  it("returns only events matching type, severity, user and outcome", async () => {
    const db = await seededDb();
    const byType = await queryAudit(db.asAuthDb(), { type: "login" });
    expect(byType.total).toBe(2);

    const bySeverity = await queryAudit(db.asAuthDb(), {
      severity: "critical",
    });
    expect(bySeverity.total).toBe(1);
    expect(bySeverity.events[0].type).toBe("forbidden_attempt");

    const byUser = await queryAudit(db.asAuthDb(), { userId: "user-2" });
    expect(byUser.total).toBe(2);

    const byOutcome = await queryAudit(db.asAuthDb(), {
      outcome: "failure",
    });
    expect(byOutcome.total).toBe(2);
  });

  it("filters by date range", async () => {
    const db = await seededDb();
    const past = await queryAudit(db.asAuthDb(), {
      to: new Date(Date.now() - 60_000),
    });
    expect(past.total).toBe(0);
    const recent = await queryAudit(db.asAuthDb(), {
      from: new Date(Date.now() - 60_000),
    });
    expect(recent.total).toBe(4);
  });

  it("paginates", async () => {
    const db = await seededDb();
    const first = await queryAudit(db.asAuthDb(), {
      page: 1,
      pageSize: 3,
    });
    expect(first.events).toHaveLength(3);
    expect(first.total).toBe(4);
    expect(first.totalPages).toBe(2);
    const second = await queryAudit(db.asAuthDb(), {
      page: 2,
      pageSize: 3,
    });
    expect(second.events).toHaveLength(1);
  });
});
