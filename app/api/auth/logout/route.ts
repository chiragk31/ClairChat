import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  return new URL(request.url).protocol === "https:";
}

function clearSessionCookie(response: NextResponse, request: Request) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return response;
}

export async function POST(request: Request) {
  return clearSessionCookie(NextResponse.json({ ok: true }), request);
}

export async function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  return clearSessionCookie(response, request);
}
