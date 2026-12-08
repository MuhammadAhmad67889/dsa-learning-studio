/**
 * Health probing: a tiny "SELECT 1" against the database, with a short
 * timeout. The probe never leaks details — the caller only learns
 * "up" or "down", never why the database could not be reached.
 */

export type DatabaseHealth = "up" | "down";

const DEFAULT_TIMEOUT_MS = 3000;

/** Runs the probe and reports "up" only when it resolves in time. */
export async function checkDatabase(
  probe: () => Promise<unknown>,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<DatabaseHealth> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<DatabaseHealth>((resolve) => {
    timer = setTimeout(() => resolve("down"), timeoutMs);
  });
  try {
    const result = await Promise.race([
      probe().then((): DatabaseHealth => "up"),
      timeout,
    ]);
    return result;
  } catch {
    // Any failure — no database configured, refused connection, bad
    // credentials — is just "down". The reason stays in the server log.
    return "down";
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}
