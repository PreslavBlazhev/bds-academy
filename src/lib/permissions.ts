// Централизиран RBAC. Чист модул (без сървърни зависимости), за да е тестваем.
export type AppRole = "STUDENT" | "INSTRUCTOR" | "EDITOR" | "ADMIN" | "OWNER";

export const PERMISSIONS = [
  "admin.access",
  "stats.view",
  "courses.manage_all",
  "courses.manage_assigned",
  "courses.publish",
  "categories.manage",
  "events.manage",
  "submissions.review",
  "certificates.manage",
  "users.view",
  "users.manage",
  "users.export",
  "users.roles",
  "access.manage",
  "orders.view",
  "orders.manage",
  "refunds.manage",
  "coupons.manage",
  "bundles.manage",
  "marketing.manage",
  "content.manage",
  "media.manage",
  "messages.manage",
  "moderation.manage",
  "settings.operational",
  "settings.sensitive",
  "backups.manage",
  "security.view",
  "audit.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  STUDENT: [],
  INSTRUCTOR: ["admin.access", "courses.manage_assigned", "submissions.review", "media.manage"],
  EDITOR: ["admin.access", "categories.manage", "events.manage", "marketing.manage", "content.manage", "media.manage", "moderation.manage", "messages.manage"],
  ADMIN: [
    "admin.access", "stats.view", "courses.manage_all", "courses.manage_assigned", "courses.publish", "categories.manage",
    "events.manage", "submissions.review", "certificates.manage", "users.view", "users.manage", "users.export",
    "access.manage", "orders.view", "orders.manage", "refunds.manage", "coupons.manage", "bundles.manage",
    "marketing.manage", "content.manage", "media.manage", "messages.manage", "moderation.manage",
    "settings.operational", "audit.view",
  ],
  OWNER: PERMISSIONS,
};

export const ROLE_LABELS: Record<AppRole, string> = {
  STUDENT: "Курсист",
  INSTRUCTOR: "Преподавател",
  EDITOR: "Редактор",
  ADMIN: "Администратор",
  OWNER: "Собственик",
};

export const ROLE_RANK: Record<AppRole, number> = { STUDENT: 0, INSTRUCTOR: 1, EDITOR: 2, ADMIN: 3, OWNER: 4 };

export function permissionsFor(role: AppRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function can(role: AppRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return permissionsFor(role).includes(permission);
}

export function isStaff(role: AppRole | null | undefined): boolean {
  return can(role, "admin.access");
}

/** Може ли actor да присвои targetRole на друг потребител. */
export function canAssignRole(actorRole: AppRole, targetRole: AppRole, currentTargetRole: AppRole): boolean {
  if (!can(actorRole, "users.roles")) return false;
  // само OWNER може да прави/премахва OWNER и ADMIN
  if ((targetRole === "OWNER" || currentTargetRole === "OWNER") && actorRole !== "OWNER") return false;
  return ROLE_RANK[actorRole] >= ROLE_RANK[targetRole];
}
