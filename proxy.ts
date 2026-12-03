import { NextRequest, NextResponse } from "next/server";
import { isSessionValid, SESSION_COOKIE } from "@/lib/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Пропускаем статику, API авторизации и страницу логина
  if (
    pathname.startsWith("/.well-known/oauth-") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  // API Routes проверяют X-API-Key сами
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Проверяем сессию для защищённых страниц
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!(await isSessionValid(token))) {
    const login = new URL("/login", request.url);
    if (pathname === "/oauth/authorize") {
      login.searchParams.set("oauth", request.nextUrl.search);
    }
    return NextResponse.redirect(login);
  }
  if (pathname === "/oauth/authorize") {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    response.headers.set("Referrer-Policy", "same-origin");
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
