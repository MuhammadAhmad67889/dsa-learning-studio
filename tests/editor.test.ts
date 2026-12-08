import { describe, expect, it } from "vitest";
import {
  applyAutoClose,
  applyEnterIndent,
  applyIndent,
  applyOutdent,
  codeFileName,
  normalizeEditorSettings,
} from "../src/lib/editor";

describe("editor settings", () => {
  it("keeps valid saved settings", () => {
    expect(normalizeEditorSettings({ fontSize: 16, wordWrap: true })).toEqual({
      fontSize: 16,
      wordWrap: true,
    });
  });

  it("falls back for invalid saved settings", () => {
    expect(normalizeEditorSettings(null)).toEqual({
      fontSize: 14,
      wordWrap: false,
    });
    expect(normalizeEditorSettings({ fontSize: 99, wordWrap: "yes" })).toEqual({
      fontSize: 14,
      wordWrap: false,
    });
  });
});

describe("editor typing helpers", () => {
  it("closes brackets and quotes around the cursor", () => {
    expect(applyAutoClose("f", 1, 1, "(")).toEqual({
      code: "f()",
      selectionStart: 2,
      selectionEnd: 2,
    });
    expect(applyAutoClose("name", 0, 4, '"')).toEqual({
      code: '"name"',
      selectionStart: 1,
      selectionEnd: 5,
    });
  });

  it("moves over an existing closing character", () => {
    expect(applyAutoClose("f()", 2, 2, ")")).toEqual({
      code: "f()",
      selectionStart: 3,
      selectionEnd: 3,
    });
  });

  it("does not pair an apostrophe inside a word", () => {
    expect(applyAutoClose("don", 3, 3, "'")).toBeNull();
  });

  it("keeps indentation and adds one level inside a block", () => {
    expect(applyEnterIndent("  return x", 10, 10).code).toBe(
      "  return x\n  "
    );
    const edit = applyEnterIndent("if (ok) {}", 9, 9);
    expect(edit.code).toBe("if (ok) {\n  \n}");
    expect(edit.selectionStart).toBe(12);
    expect(applyEnterIndent("def solve():", 12, 12).code).toBe(
      "def solve():\n  "
    );
  });

  it("indents and outdents", () => {
    expect(applyIndent("x", 0, 0).code).toBe("  x");
    expect(applyOutdent("  x", 3, 3)).toEqual({
      code: "x",
      selectionStart: 1,
      selectionEnd: 1,
    });
    expect(applyOutdent("x", 1, 1)).toBeNull();
  });

  it("names downloads by problem and language", () => {
    expect(codeFileName("two-sum", "javascript")).toBe("two-sum.js");
    expect(codeFileName("two-sum", "python")).toBe("two-sum.py");
  });
});
