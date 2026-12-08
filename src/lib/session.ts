import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Session, User } from "@prisma/client";
import type { SessionDb } from "./db";

/**
 * Sessions: a random token goes to the browser in a cookie, and only its
 * SHA-256 hash is stored. Stealing the database alone does not give away
 * usable session tokens.
 */

export const SESSION_COOKIE_NAME = "dsa_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const SESSION_TTL_SECONDS = SESSION_TTL_MS / 1000;

export class AuthError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function parseSessionCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) {
    return null;
  }
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${SESSION_COOKIE_NAME}=`)) {
      const value = trimmed.slice(SESSION_COOKIE_NAME.length + 1);
      return value.length > 0 ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

function sessionIsUsable(session: Session): boolean {
  if (session.revokedAt !== null) {
    return false;
  }
  return session.expiresAt.getTime() > Date.now();
}

export interface SessionMeta {
  ip: string;
  userAgent: string;
}

export async function createSession(
  db: SessionDb,
  userId: string,
  meta: SessionMeta
): Promise<{ token: string; session: Session }> {
  const token = randomBytes(32).toString("hex");
  const session = await db.session.create({
    data: {
      tokenHash: hashSessionToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
  });
  return { token, session };
}

export async function getSessionByToken(
  db: SessionDb,
  token: string
): Promise<{ session: Session; user: User } | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
  });
  if (!session || !sessionIsUsable(session)) {
    return null;
  }
  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user) {
    return null;
  }
  return { session, user };
}

export async function getSessionFromCookie(
  db: SessionDb,
  cookieHeader: string | null
): Promise<{ session: Session; user: User } | null> {
  const token = parseSessionCookie(cookieHeader);
  if (!token) {
    return null;
  }
  return getSessionByToken(db, token);
}

/**
 * Throws AuthError(401) when there is no usable session. Route handlers
 * use this so every protected endpoint fails the same way.
 */
export async function requireAuth(
  db: SessionDb,
  cookieHeader: string | null
): Promise<{ session: Session; user: User }> {
  const found = await getSessionFromCookie(db, cookieHeader);
  if (!found) {
    throw new AuthError(401, "You need to sign in to do that.");
  }
  return found;
}

/**
 * Replaces the current session token with a fresh one and revokes the old
 * one. Used on login and whenever credentials change, so a token seen by
 * someone else stops working.
 */
export async function rotateSession(
  db: SessionDb,
  oldToken: string,
  meta: SessionMeta
): Promise<{ token: string; session: Session } | null> {
  const found = await getSessionByToken(db, oldToken);
  if (!found) {
    return null;
  }
  await db.session.update({
    where: { id: found.session.id },
    data: { revokedAt: new Date() },
  });
  return createSession(db, found.session.userId, meta);
}

export async function revokeSession(
  db: SessionDb,
  token: string
): Promise<boolean> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
  });
  if (!session || session.revokedAt !== null) {
    return false;
  }
  await db.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });
  return true;
}

export async function revokeSessionById(
  db: SessionDb,
  userId: string,
  sessionId: string
): Promise<boolean> {
  const session = await db.session.findUnique({ where: { id: sessionId } });
  if (!session || session.userId !== userId || session.revokedAt !== null) {
    return false;
  }
  await db.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });
  return true;
}

/** Revokes every session for a user (logout everywhere). */
export async function revokeAllSessions(
  db: SessionDb,
  userId: string
): Promise<number> {
  const result = await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

export interface ListedSession {
  id: string;
  ip: string;
  userAgent: string;
  createdAt: Date;
  expiresAt: Date;
  current: boolean;
}

export async function listActiveSessions(
  db: SessionDb,
  userId: string,
  currentToken: string | null
): Promise<ListedSession[]> {
  const sessions = await db.session.findMany({ where: { userId } });
  const currentHash = currentToken ? hashSessionToken(currentToken) : null;
  return sessions
    .filter((session) => sessionIsUsable(session))
    .map((session) => ({
      id: session.id,
      ip: session.ip,
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      current:
        currentHash !== null &&
        timingSafeEqual(
          Buffer.from(session.tokenHash),
          Buffer.from(currentHash)
        ),
    }));
}

/** Cookie value for the session token. Secure only in production, so local
 * development over plain http still works. */
export function buildSessionCookie(token: string): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function clearSessionCookie(): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    "Max-Age=0",
  ];
  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }
  return parts.join("; ");
}
