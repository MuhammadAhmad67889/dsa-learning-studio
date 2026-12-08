import { randomBytes } from "node:crypto";

/**
 * Short-lived MFA challenges for the two-step login. The first login call
 * returns a challenge id; the second call presents it with a TOTP code.
 * Challenges live in memory, expire after 5 minutes, and can be used
 * exactly once. A fresh server start clears them, which is safe — the
 * user just logs in again.
 */

const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;

interface MfaChallenge {
  userId: string;
  expiresAt: number;
}

const challenges = new Map<string, MfaChallenge>();

export function createMfaChallenge(userId: string): string {
  const id = randomBytes(32).toString("hex");
  challenges.set(id, { userId, expiresAt: Date.now() + MFA_CHALLENGE_TTL_MS });
  return id;
}

/** Returns the user id and consumes the challenge, or null if it is
 * unknown, expired, or already used. */
export function consumeMfaChallenge(challengeId: string): string | null {
  const challenge = challenges.get(challengeId);
  challenges.delete(challengeId);
  if (!challenge) {
    return null;
  }
  if (challenge.expiresAt <= Date.now()) {
    return null;
  }
  return challenge.userId;
}

/** Test hook: empties the in-memory challenge store. */
export function clearMfaChallenges(): void {
  challenges.clear();
}
