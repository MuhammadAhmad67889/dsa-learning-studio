// Injection, XSS and CSRF checks (OWASP checks from the security plan,
// sections 4 and 11). SQL injection is prevented by Prisma's
// parameterized queries plus server-side validation; XSS is prevented
// by React's escaping (no raw HTML rendering anywhere); CSRF is
// prevented by the Origin check plus the double-submit token in
// src/lib/csrf.ts, already covered for the happy path in Phase 1.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { loginUser } from "../../src/lib/auth-service";
import { isCsrfValid } from "../../src/lib/csrf";
import { FakeDb, TEST_META } from "../fake-db";

/** Every .ts/.tsx source file under src/, recursively. */
function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      found.push(...sourceFiles(path));
    } else if (path.endsWith(".ts") || path.endsWith(".tsx")) {
      found.push(path);
    }
  }
  return found;
}

describe("SQL injection style input", () => {
  it("an injection-shaped email is rejected by validation, never run as a query", async () => {
    const db = new FakeDb();
    await expect(
      loginUser(db.asAuthDb(), { email: "' OR '1'='1", password: "whatever-1" }, TEST_META)
    ).rejects.toMatchObject({ name: "ValidationError" });
    expect(db.users).toHaveLength(0);
    expect(db.auditEvents).toHaveLength(0);
  });

  it("an injection-shaped email that passes the shape check still matches no user and leaks nothing", async () => {
    const db = new FakeDb();
    await db.user.create({
      data: {
        email: "real@example.com",
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
      },
    });
    // No spaces, so it passes the email shape check — but it is still
    // just a string the lookup compares by equality.
    await expect(
      loginUser(
        db.asAuthDb(),
        { email: "x'OR'1'='1@example.com", password: "whatever-1" },
        TEST_META
      )
    ).rejects.toMatchObject({ status: 401 });
    // The failure message is the generic one, not a database error.
    await expect(
      loginUser(
        db.asAuthDb(),
        { email: "x'OR'1'='1@example.com", password: "whatever-1" },
        TEST_META
      )
    ).rejects.toThrow("Email or password is incorrect.");
    expect(db.users).toHaveLength(1);
  });

  it("no raw SQL reaches the database: the codebase uses no $queryRaw or $executeRaw", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(join(process.cwd(), "src"))) {
      const text = readFileSync(file, "utf8");
      if (text.includes("$queryRaw") || text.includes("$executeRaw")) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("XSS — lesson content is rendered escaped, never as raw HTML", () => {
  it("React escapes a script tag in lesson text instead of emitting it", () => {
    const paragraph = "<script>alert(1)</script> Arrays are zero-indexed.";
    const html = renderToStaticMarkup(createElement("p", null, paragraph));
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
  });

  it("no source file uses dangerouslySetInnerHTML anywhere", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(join(process.cwd(), "src"))) {
      if (readFileSync(file, "utf8").includes("dangerouslySetInnerHTML")) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("the lesson reader renders step paragraphs through React text interpolation", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/lesson-reader.tsx"),
      "utf8"
    );
    expect(source).toContain("{paragraph}");
    expect(source).not.toContain("dangerouslySetInnerHTML");
    expect(source).not.toContain("__html");
  });
});

describe("CSRF — forged Origin header", () => {
  const APP_URL = "http://localhost:3000";

  function check(origin: string | null, headerToken: string | null = "token-abc"): boolean {
    return isCsrfValid({
      method: "POST",
      origin,
      cookieToken: "token-abc",
      headerToken,
      appUrl: APP_URL,
    });
  }

  it("rejects a forged Origin even when the token matches", () => {
    expect(check("https://evil.example.com")).toBe(false);
    expect(check("https://attacker.test")).toBe(false);
  });

  it("rejects a lookalike Origin that only shares a suffix", () => {
    expect(check("http://localhost:3000.evil.example.com")).toBe(false);
    expect(check("http://localhost:3000@evil.example.com")).toBe(false);
  });

  it("rejects a state-changing request with no token at all", () => {
    expect(check(null, null)).toBe(false);
  });

  it("accepts the real Origin with a matching token (positive control)", () => {
    expect(check(APP_URL)).toBe(true);
    expect(check(null)).toBe(true);
  });
});
