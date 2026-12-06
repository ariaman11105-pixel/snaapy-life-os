"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  AlertTriangle,
  UserPlus,
  CheckCircle2,
  User,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type AuthMode = "signin" | "signup";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const configured = isSupabaseConfigured();

  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === "unauthorized_email"
      ? "Email ini belum terdaftar di daftar akses yang diizinkan."
      : null
  );

  function switchMode(next: AuthMode) {
    setAuthMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("Supabase belum dikonfigurasi di .env.local.");
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Masukkan alamat email yang valid.");
      return;
    }

    if (authMode === "signup") {
      if (password.length < 6) {
        setErrorMsg("Kata sandi minimal 6 karakter.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("Konfirmasi kata sandi tidak cocok.");
        return;
      }

      setLoading(true);
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: displayName.trim() || undefined,
          },
        },
      });
      setLoading(false);

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("already registered")) {
          setErrorMsg("Email ini sudah terdaftar. Silakan pindah ke tab Masuk.");
        } else if (msg.includes("signups not allowed") || msg.includes("disabled")) {
          setErrorMsg(
            "Pendaftaran akun baru sedang dinonaktifkan oleh pemilik aplikasi."
          );
        } else {
          setErrorMsg("Gagal membuat akun. Periksa kembali email dan kata sandimu.");
        }
        return;
      }

      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }

      setSuccessMsg(
        "Akun berhasil dibuat! Cek inbox (atau folder spam) email kamu untuk verifikasi, lalu masuk di tab Masuk."
      );
      setPassword("");
      setConfirmPassword("");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      setErrorMsg("Email atau kata sandi salah. Silakan coba lagi.");
      setLoading(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5 animate-tab-enter">
        <div className="hero-header-glass backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-3xl px-6 py-6 text-center space-y-2.5">
          <img
            src="/images/snaapy-logo.jpg"
            alt="Snaapy Logo"
            className="mx-auto h-14 w-14 rounded-2xl object-cover border border-amber-300/45 shadow-lg shadow-amber-950/50"
          />
          <h1 className="font-display text-2xl sm:text-3xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent pb-0.5">
            Snaapy
          </h1>
          <p className="text-xs sm:text-sm text-amber-100/85 font-medium tracking-wide">
            Organize Your Life, Own Your Day
          </p>
        </div>

        <div className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-3xl p-6 sm:p-7 space-y-5">
          {!configured ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 p-4 text-sm text-amber-100">
                <AlertTriangle className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-amber-50">
                    Supabase Belum Terhubung
                  </p>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    Tambahkan <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
                    <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di{" "}
                    <code className="text-amber-300">.env.local</code> untuk mengaktifkan akun cloud &amp; multi-pengguna.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="w-full rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_22px_-3px_rgba(245,158,11,0.55)] text-stone-950 py-3 text-sm font-bold shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
              >
                Buka Mode Pratinjau Lokal
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Toggle Masuk / Daftar Akun */}
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-black/35 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className={`rounded-xl py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                    authMode === "signin"
                      ? "bg-[#F59E0B] text-stone-950 font-bold shadow-sm"
                      : "text-stone-300 hover:text-amber-50"
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className={`rounded-xl py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                    authMode === "signup"
                      ? "bg-[#F59E0B] text-stone-950 font-bold shadow-sm"
                      : "text-stone-300 hover:text-amber-50"
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-xs text-rose-200 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2.5 leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {authMode === "signup" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-stone-300" htmlFor="displayName">
                    Nama Panggilan <span className="text-stone-500 font-normal">(opsional)</span>
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="displayName"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="cth. Rafi / Dina"
                      className="w-full rounded-xl bg-black/35 border border-white/15 pl-10 pr-4 py-3 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-colors duration-200"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl bg-black/35 border border-white/15 px-4 py-3 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-colors duration-200"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300" htmlFor="password">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={authMode === "signup" ? 6 : undefined}
                    autoComplete={
                      authMode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      authMode === "signup"
                        ? "Minimal 6 karakter"
                        : "Masukkan kata sandi"
                    }
                    className="w-full rounded-xl bg-black/35 border border-white/15 px-4 py-3 pr-11 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-colors duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-amber-200 p-1 transition-colors duration-150"
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {authMode === "signup" && (
                <div className="space-y-1.5">
                  <label
                    className="text-xs font-semibold text-stone-300"
                    htmlFor="confirmPassword"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full rounded-xl bg-black/35 border border-white/15 px-4 py-3 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-colors duration-200"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_22px_-3px_rgba(245,158,11,0.55)] disabled:opacity-55 disabled:hover:shadow-none text-stone-950 py-3 text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
              >
                {authMode === "signup" ? (
                  <>
                    <UserPlus className="h-4 w-4" />
                    {loading ? "Mendaftarkan..." : "Buat Akun Pribadi"}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    {loading ? "Sedang masuk..." : "Masuk"}
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-stone-400 pt-1">
                Setiap akun memiliki ruang data pribadi yang terisolasi &amp; terlindungi Row Level Security.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center text-sm text-amber-100">
          Memuat halaman masuk...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
