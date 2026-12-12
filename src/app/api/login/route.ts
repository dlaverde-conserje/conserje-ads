import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, checkPassword, createSessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const next = String(form.get("next") ?? "/");
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (!(await checkPassword(password))) {
    const url = new URL("/login", request.url);
    url.searchParams.set("error", "1");
    if (target !== "/") url.searchParams.set("next", target);
    return NextResponse.redirect(url, 303);
  }

  const response = NextResponse.redirect(new URL(target, request.url), 303);
  response.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}
