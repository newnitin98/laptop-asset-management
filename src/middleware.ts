import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

import { env } from "@/lib/env";

const PUBLIC_PATHS = ["/login"];
const PROTECTED_PAGE_PREFIXES = [
  "/assets",
  "/employees",
  "/repairs",
  "/dispositions",
  "/invoices",
  "/import",
  "/audit",
  "/reports",
  "/settings",
  "/workflows"
];

function isProtectedPage(pathname: string) {
  return pathname === "/" || PROTECTED_PAGE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isProtectedApi(pathname: string) {
  return pathname.startsWith("/api/") && !pathname.startsWith("/api/auth/") && pathname !== "/api/health";
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublicPath = PUBLIC_PATHS.includes(pathname);

  if (!isProtectedPage(pathname) && !isProtectedApi(pathname) && !isPublicPath) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: env.NEXTAUTH_SECRET
  });

  if (isPublicPath && token) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (isPublicPath) {
    return NextResponse.next();
  }

  if (!token) {
    if (isProtectedApi(pathname)) {
      return NextResponse.json(
        {
          data: null,
          error: {
            code: "UNAUTHENTICATED",
            message: "Authentication required"
          },
          meta: null
        },
        { status: 401 }
      );
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
