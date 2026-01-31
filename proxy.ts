import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/approve(.*)",
  "/api/webhooks(.*)",
]);

function isIgnoredPath(pathname: string) {
  if (pathname.startsWith("/_next")) {
    return true;
  }

  if (pathname === "/favicon.ico") {
    return true;
  }

  return /\.[^/]+$/.test(pathname);
}

export default clerkMiddleware((auth, req) => {
  const { pathname } = req.nextUrl;

  if (isIgnoredPath(pathname)) {
    return NextResponse.next();
  }

  if (!isPublicRoute(req)) {
    auth.protect();
  }

  return NextResponse.next();
});
