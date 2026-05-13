import { compare } from "bcryptjs";
import type { Session } from "next-auth";
import NextAuth, { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { z } from "zod";

import { buildAuditLogEntry } from "@/lib/audit";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { buildAccessScope, hasPermission, normalizeRoleCode, type AccessScope, type Permission } from "@/lib/rbac";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export class UnauthorizedError extends Error {
  readonly code = "UNAUTHENTICATED";

  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  readonly code: string;

  constructor(message = "You do not have access to this resource", code = "FORBIDDEN") {
    super(message);
    this.name = "ForbiddenError";
    this.code = code;
  }
}

async function writeLoginAudit(userId: string, notes: string) {
  await db.auditLog.create({
    data: buildAuditLogEntry("USER", userId, "UPDATE", {
      changedBy: userId,
      notes
    })
  });
}

export const authOptions: NextAuthOptions = {
  secret: env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt"
  },
  pages: {
    signIn: "/login"
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(rawCredentials) {
        const parsedCredentials = credentialsSchema.safeParse(rawCredentials);
        if (!parsedCredentials.success) {
          return null;
        }

        const email = parsedCredentials.data.email.trim().toLowerCase();
        const user = await db.user.findUnique({
          where: { email },
          include: {
            role: true,
            employee: {
              select: {
                id: true,
                clientId: true
              }
            }
          }
        });

        if (!user || user.isDeleted || !user.isActive || !user.passwordHash) {
          if (user) {
            await writeLoginAudit(user.id, "[AUTH] Login failure: inactive user or password not configured");
          }
          return null;
        }

        const isPasswordValid = await compare(parsedCredentials.data.password, user.passwordHash);
        if (!isPasswordValid) {
          await writeLoginAudit(user.id, "[AUTH] Login failure: invalid password");
          return null;
        }

        const roleCode = normalizeRoleCode(user.role.code) ?? user.role.code;

        await db.$transaction(async (tx) => {
          await tx.user.update({
            where: { id: user.id },
            data: {
              lastLoginAt: new Date()
            }
          });

          await tx.auditLog.create({
            data: buildAuditLogEntry("USER", user.id, "UPDATE", {
              changedBy: user.id,
              notes: "[AUTH] Login success"
            })
          });
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          roleCode,
          clientId: user.employee?.clientId ?? null,
          employeeId: user.employee?.id ?? null
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.email = user.email;
        token.name = user.name;
        token.roleCode = user.roleCode;
        token.clientId = user.clientId ?? null;
        token.employeeId = user.employeeId ?? null;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.email = token.email ?? "";
        session.user.name = token.name ?? null;
        session.user.roleCode = typeof token.roleCode === "string" ? token.roleCode : "";
        session.user.clientId = typeof token.clientId === "string" ? token.clientId : null;
        session.user.employeeId = typeof token.employeeId === "string" ? token.employeeId : null;
      }

      return session;
    }
  }
};

export const nextAuthHandler = NextAuth(authOptions);

export function getServerAuthSession() {
  return getServerSession(authOptions);
}

export type SessionUser = Session["user"];

export async function requireSessionUser() {
  const session = await getServerAuthSession();

  if (!session?.user?.id) {
    throw new UnauthorizedError();
  }

  return session.user;
}

export async function requirePermission(permission: Permission) {
  const user = await requireSessionUser();

  if (!hasPermission(user.roleCode, permission)) {
    throw new ForbiddenError();
  }

  const accessScope = getAccessScope(user);
  return {
    user,
    accessScope
  };
}

export async function requireAnyPermission(permissions: Permission[]) {
  const user = await requireSessionUser();

  if (!permissions.some((permission) => hasPermission(user.roleCode, permission))) {
    throw new ForbiddenError();
  }

  const accessScope = getAccessScope(user);
  return {
    user,
    accessScope
  };
}

export function getAccessScope(user: SessionUser): AccessScope {
  const accessScope = buildAccessScope(user);

  if (!accessScope.isSuperAdmin && !accessScope.clientId) {
    throw new ForbiddenError("Client scope is required for this account", "CLIENT_SCOPE_REQUIRED");
  }

  if (accessScope.restrictToEmployee && !accessScope.employeeId) {
    throw new ForbiddenError("Employee account is not linked to an employee profile", "EMPLOYEE_SCOPE_REQUIRED");
  }

  return accessScope;
}

export function applyClientScopeToPayload<T extends Record<string, unknown>>(
  payload: T,
  accessScope: AccessScope
) {
  if (accessScope.isSuperAdmin) {
    return payload;
  }

  const payloadClientId =
    typeof payload.clientId === "string" && payload.clientId.length > 0
      ? payload.clientId
      : null;

  if (payloadClientId && payloadClientId !== accessScope.clientId) {
    throw new ForbiddenError("You can only modify records for your own client", "CLIENT_SCOPE_MISMATCH");
  }

  return {
    ...payload,
    clientId: payloadClientId ?? accessScope.clientId
  };
}
