import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "./config";

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Endpoint publik, webhook, cron dispatcher & manifest langsung lewat 0ms
  // (Keamanan endpoint dispatch & webhook diverifikasi langsung via secret header di route-nya)
  if (
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/notifications/dispatch") ||
    pathname.startsWith("/api/telegram/webhook") ||
    pathname.startsWith("/manifest")
  ) {
    return NextResponse.next();
  }

  // Jika Supabase belum dikonfigurasi:
  // - Development lokal: izinkan Mode Preview Lokal
  // - Production: arahkan ke /login agar tidak pernah bypass keamanan
  if (!isSupabaseConfigured()) {
    if (process.env.NODE_ENV === "production" && pathname !== "/login") {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const isAuthPage = pathname.startsWith("/login");
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));

  // Cek cookie instan (~0.1ms, nol network call & nol warning di tiap pindah tab).
  // Verifikasi kriptografi penuh + ALLOWED_USER_EMAIL dijalankan di /api/auth/verify saat masuk,
  // di /api/export, dan pada setiap query PostgreSQL via Row Level Security (RLS).
  if (!hasAuthCookie && !isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (hasAuthCookie && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
