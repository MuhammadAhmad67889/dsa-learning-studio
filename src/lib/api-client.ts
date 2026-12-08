/**
 * Small client-side helper for talking to the API. Every state-changing
 * request first fetches a CSRF token and sends it in the x-csrf-token
 * header; the proxy checks it against the matching cookie.
 */

let cachedCsrfToken: string | null = null;

export async function getCsrfToken(): Promise<string> {
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }
  const response = await fetch("/api/auth/csrf", {
    credentials: "same-origin",
  });
  if (!response.ok) {
    throw new Error("Could not start a secure session. Please reload the page.");
  }
  const data = (await response.json()) as { csrfToken?: unknown };
  if (typeof data.csrfToken !== "string") {
    throw new Error("Could not start a secure session. Please reload the page.");
  }
  cachedCsrfToken = data.csrfToken;
  return cachedCsrfToken;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

export async function apiRequest<T>(
  path: string,
  options?: { method?: string; body?: Record<string, unknown> }
): Promise<ApiResult<T>> {
  const method = options?.method ?? "GET";
  const headers: Record<string, string> = {};
  let payload: string | undefined;
  if (method !== "GET") {
    // Every state-changing request carries the CSRF token, even one
    // with no body (for example DELETE), or the proxy rejects it.
    headers["x-csrf-token"] = await getCsrfToken();
  }
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(options.body);
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: payload,
      credentials: "same-origin",
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
  const data = (await response.json().catch(() => null)) as {
    error?: unknown;
    message?: unknown;
  } | null;
  if (!response.ok) {
    const serverMessage =
      typeof data?.error === "string"
        ? data.error
        : typeof data?.message === "string"
          ? data.message
          : `Request failed (${response.status}).`;
    return { ok: false, status: response.status, data: null, error: serverMessage };
  }
  return { ok: true, status: response.status, data: data as T, error: null };
}
