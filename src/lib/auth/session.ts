import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security/crypto";

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-bds_session" : "bds_session";
const DAY = 24 * 60 * 60 * 1000;
const SHORT_TTL = 1 * DAY; // без „Запомни ме“
const LONG_TTL = 30 * DAY; // със „Запомни ме“
const TOUCH_INTERVAL = 5 * 60 * 1000;

export type SessionRecord = NonNullable<Awaited<ReturnType<typeof findSession>>>;

async function findSession(id: string) {
  return db.session.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true, email: true, firstName: true, lastName: true, role: true, status: true,
          emailVerifiedAt: true, avatarKey: true, mfaEnabledAt: true, isDemo: true,
        },
      },
    },
  });
}

async function requestMeta() {
  const h = await headers();
  const ua = (h.get("user-agent") ?? "").slice(0, 300) || null;
  const ip = (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local").slice(0, 64);
  return { ua, ip };
}

/** Създава нова сесия (винаги нов токен → защита срещу session fixation). */
export async function createSession(userId: string, opts: { rememberMe: boolean; mfaVerified: boolean }) {
  const store = await cookies();
  // Анулирай текущата сесия от бисквитката, ако има такава (ротация).
  const previous = store.get(SESSION_COOKIE)?.value;
  if (previous) await db.session.deleteMany({ where: { id: sha256(previous) } });

  const token = randomToken(32);
  const ttl = opts.rememberMe ? LONG_TTL : SHORT_TTL;
  const { ua, ip } = await requestMeta();
  await db.session.create({
    data: {
      id: sha256(token),
      userId,
      expiresAt: new Date(Date.now() + ttl),
      rememberMe: opts.rememberMe,
      userAgent: ua,
      ipAddress: ip ? sha256(ip).slice(0, 16) : null, // псевдонимизиран IP
      mfaVerified: opts.mfaVerified,
      reauthAt: new Date(),
    },
  });
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(opts.rememberMe ? { maxAge: ttl / 1000 } : {}),
  });
}

/** Чете и валидира сесията от бисквитката. Не пише бисквитки (безопасно в Server Components). */
export async function readSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const id = sha256(token);
  const session = await findSession(id);
  if (!session) return null;
  if (session.revokedAt || session.expiresAt < new Date()) return null;
  if (session.user.status === "BLOCKED" || session.user.status === "DEACTIVATED") return null;

  const now = Date.now();
  if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL) {
    const ttl = session.rememberMe ? LONG_TTL : SHORT_TTL;
    // плъзгащ се срок: удължаваме, когато е изминала половината от живота на сесията
    const extend = session.expiresAt.getTime() - now < ttl / 2;
    await db.session
      .update({
        where: { id },
        data: { lastSeenAt: new Date(), ...(extend ? { expiresAt: new Date(now + ttl) } : {}) },
      })
      .catch(() => undefined);
  }
  return session;
}

export async function destroyCurrentSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  store.delete(SESSION_COOKIE);
}

export async function revokeAllSessions(userId: string, exceptSessionId?: string) {
  await db.session.deleteMany({ where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) } });
}

export async function markSessionMfaVerified(sessionId: string) {
  await db.session.update({ where: { id: sessionId }, data: { mfaVerified: true, reauthAt: new Date() } });
}

export async function markReauthenticated(sessionId: string) {
  await db.session.update({ where: { id: sessionId }, data: { reauthAt: new Date() } });
}

export function isRecentlyReauthenticated(session: { reauthAt: Date | null }, minutes = 15) {
  return !!session.reauthAt && Date.now() - session.reauthAt.getTime() < minutes * 60 * 1000;
}
