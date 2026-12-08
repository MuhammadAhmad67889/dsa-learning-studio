// Docs completeness: every security document listed in
// docs/security/README.md must exist on disk, so the doc set cannot
// silently rot when a file is moved or deleted.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SECURITY_DOCS = [
  "README.md",
  "authentication-architecture.md",
  "authorization-rbac-matrix.md",
  "cia-triad.md",
  "aaa-framework.md",
  "api-security-guidelines.md",
  "database-security-guidelines.md",
  "code-execution-architecture.md",
  "incident-response-plan.md",
  "backup-recovery-plan.md",
  "security-testing-checklist.md",
  "vulnerability-reporting.md",
];

describe("security docs completeness", () => {
  it("every document listed in docs/security/README.md exists", () => {
    const docsDir = join(process.cwd(), "docs/security");
    const index = readFileSync(join(docsDir, "README.md"), "utf8");
    for (const file of SECURITY_DOCS) {
      expect(index, `README.md should list ${file}`).toContain(file);
      expect(existsSync(join(docsDir, file)), `${file} is missing`).toBe(true);
      const text = readFileSync(join(docsDir, file), "utf8");
      expect(text.trim().length, `${file} is empty`).toBeGreaterThan(200);
    }
  });

  it("SECURITY.md exists at the project root", () => {
    const path = join(process.cwd(), "SECURITY.md");
    expect(existsSync(path)).toBe(true);
    const text = readFileSync(path, "utf8");
    expect(text).toContain("How to report");
    expect(text).toContain("not claimed to be completely secure");
  });

  it("no security doc claims the platform is completely secure", () => {
    const docsDir = join(process.cwd(), "docs/security");
    for (const file of SECURITY_DOCS) {
      const text = readFileSync(join(docsDir, file), "utf8");
      expect(text.toLowerCase()).not.toContain("completely secure");
      expect(text.toLowerCase()).not.toContain("fully secure");
    }
  });
});
