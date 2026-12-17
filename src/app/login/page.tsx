"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  AlertTriangle,
  UserPlus,
  CheckCircle2,
  User,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  CITY_SCENE_META,
  loadCityScene,
  saveCityScene,
  type CitySceneId,
} from "@/lib/cityScene";

type AuthMode = "signin" | "signup";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const configured = isSupabaseConfigured();

  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [cityScene, setCityScene] = useState<CitySceneId>("night");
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

  useEffect(() => {
    setCityScene(loadCityScene());
  }, []);

  function handleSelectScene(next: CitySceneId) {
    setCityScene(next);
    saveCityScene(next);
  }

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
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden">
      {/* Subtle Ambient Vignette for Serene Zen Readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/55"
      />

      <div className="relative z-10 w-full max-w-[400px] space-y-5 animate-tab-enter">
        {/* Floating Open Zen Crest Above Glass Card */}
        <div className="text-center space-y-2.5">
          <div className="relative mx-auto h-18 w-18 flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full border border-amber-200/20"
            />
            <img
              src="/images/snaapy-logo.jpg"
              alt="Snaapy Logo"
              className="h-16 w-16 rounded-[20px] object-cover border border-amber-200/35 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.85)]"
            />
          </div>
          <div className="space-y-0.5">
            <h1 className="font-display text-3xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/90 bg-clip-text text-transparent drop-shadow-[0_2px_14px_rgba(0,0,0,0.75)] tracking-tight">
              Snaapy
            </h1>
            <p className="text-xs text-amber-100/80 font-medium tracking-[0.14em] uppercase drop-shadow-[0_1px_8px_rgba(0,0,0,0.75)]">
              Organize Your Life • Own Your Day
            </p>
          </div>
        </div>

        {/* Featherlight Translucent Zen Glass Auth Card */}
        <div className="relative overflow-hidden rounded-[30px] bg-black/28 border border-white/15 border-t-amber-200/30 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.88)] p-5 sm:p-6 space-y-5">
          {!configured ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl bg-amber-500/12 border border-amber-300/30 p-4 text-sm text-amber-100">
                <AlertTriangle className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-white">
                    Supabase Belum Terhubung
                  </p>
                  <p className="text-xs text-stone-200/90 leading-relaxed">
                    Tambahkan <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
                    <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di{" "}
                    <code className="text-amber-300">.env.local</code> untuk mengaktifkan akun cloud &amp; multi-pengguna.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="w-full rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 py-3 text-sm font-bold shadow-[0_8px_24px_-6px_rgba(245,158,11,0.6)] transition-all duration-150 active:scale-[0.97]"
              >
                Buka Mode Pratinjau Lokal
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Toggle Masuk / Daftar Akun — Translucent Zen Capsule */}
              <div className="grid grid-cols-2 gap-1 rounded-full bg-black/38 p-1 border border-white/14">
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className={`rounded-full py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                    authMode === "signin"
                      ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold shadow-[0_4px_14px_-4px_rgba(245,158,11,0.55)]"
                      : "text-stone-200 hover:text-white"
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className={`rounded-full py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
                    authMode === "signup"
                      ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold shadow-[0_4px_14px_-4px_rgba(245,158,11,0.55)]"
                      : "text-stone-200 hover:text-white"
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-2xl bg-rose-500/18 border border-rose-400/40 px-4 py-3 text-xs text-rose-100 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div className="rounded-2xl bg-emerald-500/18 border border-emerald-400/40 px-4 py-3 text-xs text-emerald-100 flex items-start gap-2.5 leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {authMode === "signup" && (
                <div className="space-y-1">
                  <label className="text-[11.5px] font-semibold text-amber-100/90 pl-2" htmlFor="displayName">
                    Nama Panggilan <span className="text-stone-400 font-normal">(opsional)</span>
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-amber-200/70 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="displayName"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="cth. Pampam"
                      className="w-full rounded-full bg-black/38 border border-white/15 pl-11 pr-4 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-300/65 transition-colors duration-200"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-amber-100/90 pl-2" htmlFor="email">
                  Email
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-amber-200/70 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-full bg-black/38 border border-white/15 pl-11 pr-4 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-300/65 transition-colors duration-200"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11.5px] font-semibold text-amber-100/90 pl-2" htmlFor="password">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-amber-200/70 absolute left-4 top-1/2 -translate-y-1/2" />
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
                    className="w-full rounded-full bg-black/38 border border-white/15 pl-11 pr-11 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-300/65 transition-colors duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-300 hover:text-amber-200 p-1 transition-colors duration-150"
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {authMode === "signup" && (
                <div className="space-y-1">
                  <label
                    className="text-[11.5px] font-semibold text-amber-100/90 pl-2"
                    htmlFor="confirmPassword"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-amber-200/70 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      className="w-full rounded-full bg-black/38 border border-white/15 pl-11 pr-4 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-300/65 transition-colors duration-200"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 hover:shadow-[0_0_26px_-4px_rgba(245,158,11,0.65)] disabled:opacity-55 disabled:hover:shadow-none text-stone-950 py-3 text-sm font-bold flex items-center justify-center gap-2 shadow-[0_8px_22px_-6px_rgba(245,158,11,0.55)] transition-all duration-150 active:scale-[0.97]"
              >
                {authMode === "signup" ? (
                  <>
                    <UserPlus className="h-4 w-4" />
                    {loading ? "Mendaftarkan..." : "Buat Akun Pribadi"}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    {loading ? "Sedang masuk..." : "Masuk ke Snaapy"}
                  </>
                )}
              </button>

              <p className="text-[11.5px] text-center text-stone-300/80 leading-relaxed pt-0.5">
                Data tiap akun terisolasi pribadi &amp; terlindungi enkripsi cloud.
              </p>
            </form>
          )}
        </div>

        {/* Calm Cityscape Ambiance Switcher Pill */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-1 rounded-full bg-black/40 border border-white/14 p-1 max-w-full overflow-x-auto">
            {CITY_SCENE_META.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectScene(opt.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all active:scale-[0.96] ${
                  cityScene === opt.id
                    ? "bg-amber-500/25 border border-amber-300/45 text-amber-100"
                    : "text-stone-300 hover:text-white border border-transparent"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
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
