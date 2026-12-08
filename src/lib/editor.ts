export const EDITOR_FONT_SIZES = [12, 13, 14, 15, 16, 18] as const;

export interface EditorSettings {
  fontSize: number;
  wordWrap: boolean;
}

export interface EditorEdit {
  code: string;
  selectionStart: number;
  selectionEnd: number;
}

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  fontSize: 14,
  wordWrap: false,
};

export function normalizeEditorSettings(value: unknown): EditorSettings {
  if (typeof value !== "object" || value === null) {
    return DEFAULT_EDITOR_SETTINGS;
  }
  const raw = value as Record<string, unknown>;
  const fontSize =
    typeof raw.fontSize === "number" &&
    (EDITOR_FONT_SIZES as readonly number[]).includes(raw.fontSize)
      ? raw.fontSize
      : DEFAULT_EDITOR_SETTINGS.fontSize;
  return {
    fontSize,
    wordWrap: raw.wordWrap === true,
  };
}

const CLOSING_FOR: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
  '"': '"',
  "'": "'",
  "`": "`",
};

const CLOSING_CHARS = new Set(Object.values(CLOSING_FOR));

export function applyAutoClose(
  code: string,
  selectionStart: number,
  selectionEnd: number,
  key: string
): EditorEdit | null {
  const start = Math.max(0, Math.min(selectionStart, code.length));
  const end = Math.max(start, Math.min(selectionEnd, code.length));

  // Typing the closing character that is already there just moves past it.
  if (start === end && CLOSING_CHARS.has(key) && code[start] === key) {
    return {
      code,
      selectionStart: start + 1,
      selectionEnd: start + 1,
    };
  }

  const closing = CLOSING_FOR[key];
  if (!closing) {
    return null;
  }
  // Do not turn the apostrophe in a word or comment into a pair.
  if (key === "'" && /[A-Za-z0-9]/.test(code[start - 1] ?? "")) {
    return null;
  }

  const selected = code.slice(start, end);
  return {
    code: code.slice(0, start) + key + selected + closing + code.slice(end),
    selectionStart: start + 1,
    selectionEnd: end + 1,
  };
}

function lineIndentAt(code: string, index: number): string {
  const lineStart = code.lastIndexOf("\n", index - 1) + 1;
  const match = /^[ \t]*/.exec(code.slice(lineStart, index));
  return match ? match[0] : "";
}

export function applyEnterIndent(
  code: string,
  selectionStart: number,
  selectionEnd: number
): EditorEdit {
  const start = Math.max(0, Math.min(selectionStart, code.length));
  const end = Math.max(start, Math.min(selectionEnd, code.length));
  const indent = lineIndentAt(code, start);
  const before = code[start - 1] ?? "";
  const after = code[end] ?? "";
  const opensBlock = before === "{" || before === "[" || before === "(";
  const pythonBlock = before === ":";
  const childIndent = opensBlock || pythonBlock ? `${indent}  ` : indent;

  if (opensBlock && CLOSING_FOR[before] === after) {
    const inserted = `\n${childIndent}\n${indent}`;
    return {
      code: code.slice(0, start) + inserted + code.slice(end),
      selectionStart: start + childIndent.length + 1,
      selectionEnd: start + childIndent.length + 1,
    };
  }

  const inserted = `\n${childIndent}`;
  return {
    code: code.slice(0, start) + inserted + code.slice(end),
    selectionStart: start + inserted.length,
    selectionEnd: start + inserted.length,
  };
}

export function applyIndent(
  code: string,
  selectionStart: number,
  selectionEnd: number
): EditorEdit {
  const start = Math.max(0, Math.min(selectionStart, code.length));
  const end = Math.max(start, Math.min(selectionEnd, code.length));
  return {
    code: code.slice(0, start) + "  " + code.slice(end),
    selectionStart: start + 2,
    selectionEnd: start + 2,
  };
}

export function applyOutdent(
  code: string,
  selectionStart: number,
  selectionEnd: number
): EditorEdit | null {
  const start = Math.max(0, Math.min(selectionStart, code.length));
  const end = Math.max(start, Math.min(selectionEnd, code.length));
  const lineStart = code.lastIndexOf("\n", start - 1) + 1;
  const line = code.slice(lineStart, end);
  const outdented = line.replace(/^ {1,2}/, "");
  const removed = line.length - outdented.length;
  if (removed === 0) {
    return null;
  }
  return {
    code: code.slice(0, lineStart) + outdented + code.slice(end),
    selectionStart: Math.max(lineStart, start - removed),
    selectionEnd: Math.max(lineStart, end - removed),
  };
}

export function codeFileName(slug: string, language: string): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, "-") || "solution";
  return `${safeSlug}.${language === "python" ? "py" : "js"}`;
}
