export const ROLE_ALIASES = {
  COORDINATOR: "ASSET_MANAGER",
  CLIENT_MANAGER: "HR_VIEWER",
  FINANCE: "FINANCE_VIEWER",
  REPAIR_PARTNER: "ASSET_MANAGER"
} as const;

export const CANONICAL_ROLE_CODES = [
  "SUPER_ADMIN",
  "IT_ADMIN",
  "ASSET_MANAGER",
  "HR_VIEWER",
  "FINANCE_VIEWER",
  "EMPLOYEE"
] as const;

export type CanonicalRoleCode = (typeof CANONICAL_ROLE_CODES)[number];

export const PERMISSIONS = {
  VIEW_DASHBOARD: "VIEW_DASHBOARD",
  VIEW_ASSETS: "VIEW_ASSETS",
  VIEW_OWN_ASSETS: "VIEW_OWN_ASSETS",
  MANAGE_ASSETS: "MANAGE_ASSETS",
  VIEW_EMPLOYEES: "VIEW_EMPLOYEES",
  MANAGE_EMPLOYEES: "MANAGE_EMPLOYEES",
  VIEW_ASSIGNMENTS: "VIEW_ASSIGNMENTS",
  MANAGE_ASSIGNMENTS: "MANAGE_ASSIGNMENTS",
  VIEW_REPAIRS: "VIEW_REPAIRS",
  MANAGE_REPAIRS: "MANAGE_REPAIRS",
  VIEW_DISPOSITIONS: "VIEW_DISPOSITIONS",
  MANAGE_DISPOSITIONS: "MANAGE_DISPOSITIONS",
  VIEW_INVOICES: "VIEW_INVOICES",
  MANAGE_INVOICES: "MANAGE_INVOICES",
  VIEW_AUDIT_LOGS: "VIEW_AUDIT_LOGS",
  RUN_IMPORTS: "RUN_IMPORTS",
  VIEW_IMPORT_HISTORY: "VIEW_IMPORT_HISTORY",
  VIEW_REPORTS: "VIEW_REPORTS"
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

const ROLE_PERMISSIONS: Record<CanonicalRoleCode, Permission[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  IT_ADMIN: ALL_PERMISSIONS.filter((permission) => permission !== PERMISSIONS.VIEW_OWN_ASSETS),
  ASSET_MANAGER: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_ASSETS,
    PERMISSIONS.MANAGE_ASSETS,
    PERMISSIONS.VIEW_EMPLOYEES,
    PERMISSIONS.VIEW_ASSIGNMENTS,
    PERMISSIONS.MANAGE_ASSIGNMENTS,
    PERMISSIONS.VIEW_REPAIRS,
    PERMISSIONS.MANAGE_REPAIRS,
    PERMISSIONS.VIEW_DISPOSITIONS,
    PERMISSIONS.MANAGE_DISPOSITIONS,
    PERMISSIONS.VIEW_REPORTS
  ],
  HR_VIEWER: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_ASSETS,
    PERMISSIONS.VIEW_EMPLOYEES,
    PERMISSIONS.VIEW_ASSIGNMENTS,
    PERMISSIONS.VIEW_REPORTS
  ],
  FINANCE_VIEWER: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_ASSETS,
    PERMISSIONS.VIEW_DISPOSITIONS,
    PERMISSIONS.VIEW_INVOICES,
    PERMISSIONS.VIEW_REPORTS
  ],
  EMPLOYEE: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_OWN_ASSETS
  ]
};

export interface RbacUser {
  roleCode?: string | null;
  clientId?: string | null;
  employeeId?: string | null;
}

export interface AccessScope {
  clientId: string | null;
  employeeId: string | null;
  isSuperAdmin: boolean;
  restrictToEmployee: boolean;
  roleCode: CanonicalRoleCode | null;
}

export function normalizeRoleCode(roleCode?: string | null): CanonicalRoleCode | null {
  if (!roleCode) {
    return null;
  }

  const normalized = roleCode.toUpperCase();
  const canonical =
    normalized in ROLE_ALIASES
      ? ROLE_ALIASES[normalized as keyof typeof ROLE_ALIASES]
      : normalized;

  return CANONICAL_ROLE_CODES.includes(canonical as CanonicalRoleCode)
    ? (canonical as CanonicalRoleCode)
    : null;
}

export function isSuperAdmin(roleCode?: string | null) {
  return normalizeRoleCode(roleCode) === "SUPER_ADMIN";
}

export function hasPermission(roleCode: string | null | undefined, permission: Permission) {
  const normalizedRole = normalizeRoleCode(roleCode);
  if (!normalizedRole) {
    return false;
  }

  return ROLE_PERMISSIONS[normalizedRole].includes(permission);
}

export function buildAccessScope(user: RbacUser): AccessScope {
  const roleCode = normalizeRoleCode(user.roleCode);

  return {
    clientId: user.clientId ?? null,
    employeeId: user.employeeId ?? null,
    isSuperAdmin: roleCode === "SUPER_ADMIN",
    restrictToEmployee: roleCode === "EMPLOYEE",
    roleCode
  };
}
