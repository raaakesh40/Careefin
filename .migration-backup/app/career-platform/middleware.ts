import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const USER_COOKIE = "cp_session";

const BYPASS_PREFIXES = [
  "/_next/",
  "/favicon",
  "/auth/unlock",
  "/auth/code/verify",
  "/auth/session",
  "/api/",
];

function getUserSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET not set");
  return new TextEncoder().encode(s);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (BYPASS_PREFIXES.some((p) => pathname === p || pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = request.cookies.get(USER_COOKIE)?.value;

  if (!token) {
    return NextResponse.redirect(new URL("/auth/unlock", request.url));
  }

  try {
    const { payload } = await jwtVerify(token, getUserSecret());
    const session = payload as {
      uid: string;
      hasUnlocked: boolean;
      hasSelectedStage: boolean;
    };

    const { hasUnlocked, hasSelectedStage } = session;

    if (pathname === "/" || pathname.startsWith("/auth/login") || pathname.startsWith("/auth/signup")) {
      return NextResponse.redirect(
        new URL(
          !hasUnlocked ? "/auth/unlock" : !hasSelectedStage ? "/onboarding/stage" : "/dashboard",
          request.url
        )
      );
    }

    if (!hasUnlocked) {
      return NextResponse.redirect(new URL("/auth/unlock", request.url));
    }

    if (pathname.startsWith("/onboarding/stage")) {
      if (hasSelectedStage) return NextResponse.redirect(new URL("/dashboard", request.url));
      return NextResponse.next();
    }

    if (!hasSelectedStage) {
      return NextResponse.redirect(new URL("/onboarding/stage", request.url));
    }

    return NextResponse.next();
  } catch {
    const res = NextResponse.redirect(new URL("/auth/unlock", request.url));
    res.cookies.delete(USER_COOKIE);
    return res;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
