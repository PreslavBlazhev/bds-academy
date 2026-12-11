import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import { can, type AppRole, type Permission } from "@/lib/permissions";

export type CurrentUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: AppRole;
  emailVerified: boolean;
  avatarKey: string | null;
  mfaEnabled: boolean;
  isDemo: boolean;
  sessionId: string;
  reauthAt: Date | null;
};

/** Връща сесията (включително такава, която чака MFA). Кешира се за една заявка. */
export const getSessionState = cache(async () => {
  const session = await readSession();
  if (!session) return { user: null, mfaPending: false } as const;
  const needsMfa = !!session.user.mfaEnabledAt && !session.mfaVerified;
  const user: CurrentUser = {
    id: session.user.id,
    email: session.user.email,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    role: session.user.role as AppRole,
    emailVerified: !!session.user.emailVerifiedAt,
    avatarKey: session.user.avatarKey,
    mfaEnabled: !!session.user.mfaEnabledAt,
    isDemo: session.user.isDemo,
    sessionId: session.id,
    reauthAt: session.reauthAt,
  };
  return { user: needsMfa ? null : user, pendingUser: needsMfa ? user : null, mfaPending: needsMfa } as const;
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await getSessionState()).user;
}

export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const state = await getSessionState();
  if (state.mfaPending) redirect("/login/mfa");
  if (!state.user) redirect(`/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`);
  return state.user;
}

export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (!can(user.role, permission)) redirect("/admin/forbidden");
  return user;
}

export class ForbiddenError extends Error {
  constructor(message = "Нямате права за това действие.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class UnauthorizedError extends Error {
  constructor(message = "Моля, влезте в профила си.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** За Server Actions и Route Handlers — хвърля грешка вместо redirect. */
export async function assertUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

export async function assertPermission(permission: Permission): Promise<CurrentUser> {
  const user = await assertUser();
  if (!can(user.role, permission)) throw new ForbiddenError();
  return user;
}
