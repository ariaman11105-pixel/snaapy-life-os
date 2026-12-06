export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      anonKey &&
      !url.includes("your-project-id") &&
      !anonKey.includes("your-anon-public-key")
  );
}

/**
 * Kontrol akses akun:
 * - Kosong / tidak diset: terbuka untuk semua akun terdaftar (multi-user publik / teman-teman)
 * - 1 email: mode pribadi 1 orang
 * - Beberapa email dipisah koma (mis. "a@gmail.com, b@gmail.com"): mode invite-only / circle
 */
export function isAllowedUserEmail(
  email: string | undefined | null,
  allowedRaw: string | undefined = process.env.ALLOWED_USER_EMAIL
): boolean {
  const raw = allowedRaw?.trim();
  if (!raw) return true;
  if (!email) return false;

  const normalized = email.trim().toLowerCase();
  const allowedList = raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  if (allowedList.length === 0) return true;
  return allowedList.includes(normalized);
}
