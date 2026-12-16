"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  Upload,
  FileJson,
  FileSpreadsheet,
  ShieldCheck,
  Smartphone,
  Cloud,
  CloudOff,
  RotateCcw,
  LogOut,
  User,
  Sparkles,
  Check,
  KeyRound,
  Camera,
  Trash2,
  RefreshCw,
  Bell,
  Send,
  Clock,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { processAvatarFile } from "@/lib/avatar";
import {
  SUPPORTED_TIMEZONES,
  type SupportedTimezone,
} from "@/lib/telegram";
import {
  buildFullJSONBackup,
  buildStudySessionsCSV,
  buildTasksCSV,
  buildTransactionsCSV,
} from "@/lib/export";
import { getTodayISO } from "@/lib/format";
import type { LifeOSDataBundle } from "@/types/database";

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function SettingsView() {
  const {
    mode,
    userEmail,
    userDisplayName,
    userAvatar,
    motivationQuote,
    studySessions,
    tasks,
    transactions,
    telegramChatId,
    telegramEnabled,
    userTimezone,
    saveTelegramSettings,
    updateUserProfile,
    updateUserAvatar,
    forceCloudSync,
    updateUserPassword,
    getExportBundle,
    restoreLocalPreviewBundle,
    resetLocalPreviewData,
    signOut,
  } = useLifeOS();
  const { toast } = useToast();
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [processingAvatar, setProcessingAvatar] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);

  const [nameDraft, setNameDraft] = useState(userDisplayName ?? "Pampam");
  const [quoteDraft, setQuoteDraft] = useState(motivationQuote.quote);
  const [subtitleDraft, setSubtitleDraft] = useState(motivationQuote.subtitle);
  const [savingProfile, setSavingProfile] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [chatIdDraft, setChatIdDraft] = useState(telegramChatId);
  const [telegramEnabledDraft, setTelegramEnabledDraft] = useState(telegramEnabled);
  const [timezoneDraft, setTimezoneDraft] = useState<SupportedTimezone>(userTimezone);
  const [savingTelegram, setSavingTelegram] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    setNameDraft(userDisplayName ?? "Pampam");
  }, [userDisplayName]);

  useEffect(() => {
    setQuoteDraft(motivationQuote.quote);
    setSubtitleDraft(motivationQuote.subtitle);
  }, [motivationQuote]);

  useEffect(() => {
    setChatIdDraft(telegramChatId);
    setTelegramEnabledDraft(telegramEnabled);
    setTimezoneDraft(userTimezone);
  }, [telegramChatId, telegramEnabled, userTimezone]);

  const activeName = userDisplayName || "Pampam";
  const completedTasksCount = tasks.filter((t) => t.status === "done").length;

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setProcessingAvatar(true);
    const result = await processAvatarFile(file);
    setProcessingAvatar(false);

    if (!result.ok) {
      toast(result.error, "error");
      return;
    }

    updateUserAvatar(result.dataUrl);
    toast("Foto profil berhasil diperbarui!", "success");
  }

  function handleRemoveAvatar() {
    updateUserAvatar(null);
    toast("Foto profil dihapus.", "info");
  }

  async function handleForceSync() {
    setSyncingCloud(true);
    const res = await forceCloudSync();
    setSyncingCloud(false);
    toast(res.message, res.ok ? "success" : "error");
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    const ok = await updateUserProfile({
      displayName: nameDraft.trim() || "Pampam",
      motivationQuote: {
        quote: quoteDraft,
        subtitle: subtitleDraft,
      },
    });
    setSavingProfile(false);
    if (ok) {
      toast("Profil & kutipan motivasi berhasil disimpan!", "success");
    }
  }

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast("Kata sandi baru minimal 6 karakter.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast("Konfirmasi kata sandi tidak cocok.", "error");
      return;
    }
    setSavingPassword(true);
    const res = await updateUserPassword(newPassword);
    setSavingPassword(false);
    if (res.ok) {
      toast("Kata sandi akun berhasil diperbarui!", "success");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);
    } else {
      toast(res.error || "Gagal memperbarui kata sandi.", "error");
    }
  }

  async function handleSaveTelegram(e: React.FormEvent) {
    e.preventDefault();
    setSavingTelegram(true);
    const res = await saveTelegramSettings({
      chatId: chatIdDraft.trim(),
      enabled: telegramEnabledDraft,
      timezone: timezoneDraft,
    });
    setSavingTelegram(false);
    if (res.ok) {
      toast(
        telegramEnabledDraft
          ? "Notifikasi jadwal Telegram berhasil diaktifkan!"
          : "Pengaturan notifikasi Telegram disimpan.",
        "success"
      );
    } else {
      toast(res.error || "Gagal menyimpan pengaturan Telegram.", "error");
    }
  }

  async function handleSendTelegramTest() {
    const cleanId = chatIdDraft.trim();
    if (!cleanId) {
      toast("Isi Telegram Chat ID dulu sebelum mengirim pesan tes.", "error");
      return;
    }
    setSendingTest(true);
    try {
      const res = await fetch("/api/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId: cleanId,
          timezone: timezoneDraft,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (res.ok && payload.ok) {
        toast("Pesan tes terkirim! Cek Telegram di HP kamu sekarang.", "success");
      } else {
        toast(
          payload.error ||
            "Gagal mengirim tes. Pastikan kamu sudah tekan Start di Bot Telegram Snaapy.",
          "error"
        );
      }
    } catch {
      toast("Gagal menghubungi server. Coba lagi sebentar.", "error");
    } finally {
      setSendingTest(false);
    }
  }

  const today = getTodayISO();

  function handleExportJSON() {
    if (mode === "supabase") {
      window.location.href = "/api/export?format=json";
      toast("Mengunduh cadangan JSON lengkap dari Supabase...", "success");
      return;
    }
    const bundle = getExportBundle();
    triggerDownload(
      buildFullJSONBackup(bundle),
      `snaapy-backup-${today}.json`,
      "application/json;charset=utf-8"
    );
    toast("Cadangan JSON lengkap berhasil diunduh.", "success");
  }

  function handleRestoreJSON(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (mode === "supabase") {
      toast(
        "Mode Supabase aktif — impor JSON lokal hanya tersedia di Mode Pratinjau Lokal.",
        "info"
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<LifeOSDataBundle>;
        const ok = restoreLocalPreviewBundle(parsed);
        if (ok) {
          toast("Data berhasil dipulihkan dari file cadangan JSON!", "success");
        } else {
          toast("Format file JSON cadangan tidak dikenali.", "error");
        }
      } catch {
        toast("Gagal membaca file JSON. Pastikan file valid.", "error");
      }
    };
    reader.readAsText(file);
  }

  function handleExportCSV(moduleName: "transactions" | "study" | "tasks") {
    if (mode === "supabase") {
      window.location.href = `/api/export?format=csv&module=${moduleName}`;
      toast(`Mengunduh CSV ${moduleName}...`, "success");
      return;
    }

    const bundle = getExportBundle();
    if (moduleName === "transactions") {
      triggerDownload(
        buildTransactionsCSV(
          bundle.transactions,
          bundle.wallets,
          bundle.financeCategories
        ),
        `snaapy-transactions-${today}.csv`,
        "text/csv;charset=utf-8"
      );
    } else if (moduleName === "study") {
      triggerDownload(
        buildStudySessionsCSV(bundle.studySessions, bundle.studySubjects),
        `snaapy-study-${today}.csv`,
        "text/csv;charset=utf-8"
      );
    } else {
      triggerDownload(
        buildTasksCSV(bundle.tasks),
        `snaapy-tasks-${today}.csv`,
        "text/csv;charset=utf-8"
      );
    }
    toast(`File CSV (${moduleName}) siap dibuka di Excel!`, "success");
  }

  return (
    <div className="space-y-6 w-full">
      <header className="pb-4 border-b border-amber-200/15">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
          Personal Identity &amp; Controls
        </p>
        <h1 className="font-display text-2xl sm:text-[30px] font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] leading-tight mt-0.5">
          Profil &amp; Pengaturan
        </h1>
      </header>

      {/* Row 1: Mobile Stacked | Laptop 2-Column Split (Profil 7 + Telegram 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Card 0: Profil Saya & Personalisasi */}
      <section className="lg:col-span-7 rounded-[28px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-4">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleAvatarChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={processingAvatar}
              title="Ubah foto profil"
              className="relative group rounded-full shrink-0 focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/70 transition-transform duration-150 active:scale-[0.96]"
            >
              <UserAvatar
                src={userAvatar}
                name={activeName}
                size="xl"
                shape="circle"
                className="ring-2 ring-amber-300/25 group-hover:ring-[#F59E0B]/70 transition-all duration-200"
              />
              <span className="absolute inset-0 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center">
                <Camera className="h-5 w-5 text-amber-100" />
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-full bg-[#F59E0B] text-stone-950 border-2 border-[#16100C] flex items-center justify-center shadow-md">
                <Camera className="h-3 w-3 stroke-[2.5]" />
              </span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2 flex-wrap">
                <span>{activeName}</span>
                <span className="rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 px-2 py-0.5 font-sans text-[13px] font-semibold text-amber-200">
                  {mode === "supabase" ? "Akun Cloud" : "Pratinjau Lokal"}
                </span>
              </h2>
              <p className="text-xs text-stone-400 truncate mt-0.5">
                {userEmail ?? "Tersimpan di browser perangkat ini"}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <button
                  type="button"
                  disabled={processingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-amber-400/35 px-2.5 py-1 text-[14px] font-semibold text-amber-100 flex items-center gap-1 transition-all duration-150 active:scale-[0.97] disabled:opacity-50"
                >
                  <Camera className="h-3 w-3 text-[#F59E0B]" />
                  {processingAvatar
                    ? "Memproses..."
                    : userAvatar
                      ? "Ganti Foto"
                      : "Tambah Foto"}
                </button>
                {userAvatar && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 px-2.5 py-1 text-[13px] font-semibold text-rose-300 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                )}
                {mode === "supabase" && (
                  <>
                    <button
                      type="button"
                      disabled={syncingCloud}
                      onClick={handleForceSync}
                      className="rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 px-2.5 py-1 text-[13px] font-semibold text-emerald-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncingCloud ? "animate-spin" : ""}`}
                      />
                      {syncingCloud ? "Menyinkronkan..." : "Sinkronkan"}
                    </button>
                    <button
                      type="button"
                      onClick={signOut}
                      className="rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 px-2.5 py-1 text-[13px] font-semibold text-rose-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Keluar
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[14px] tabular-nums">
            <span className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-1 text-stone-300">
              <strong className="text-amber-200">{studySessions.length}</strong> sesi belajar
            </span>
            <span className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-1 text-stone-300">
              <strong className="text-amber-200">{completedTasksCount}</strong> tugas selesai
            </span>
            <span className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-1 text-stone-300">
              <strong className="text-amber-200">{transactions.length}</strong> transaksi
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4 space-y-1.5">
              <label
                htmlFor="profile-name"
                className="text-xs font-medium text-stone-300 flex items-center gap-1.5"
              >
                <User className="h-3.5 w-3.5 text-[#F59E0B]" />
                Nama Panggilan / Username
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={32}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="cth. Pampam"
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>

            <div className="sm:col-span-5 space-y-1.5">
              <label
                htmlFor="profile-quote"
                className="text-xs font-medium text-stone-300 flex items-center gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                Kutipan Motivasi (Halaman Belajar)
              </label>
              <input
                id="profile-quote"
                type="text"
                maxLength={120}
                value={quoteDraft}
                onChange={(e) => setQuoteDraft(e.target.value)}
                placeholder="Taking Responsibility for Your Journey"
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <label
                htmlFor="profile-subtitle"
                className="text-xs font-medium text-stone-300 block"
              >
                Label / Destinasi
              </label>
              <input
                id="profile-subtitle"
                type="text"
                maxLength={60}
                value={subtitleDraft}
                onChange={(e) => setSubtitleDraft(e.target.value)}
                placeholder="Motivasi • Krakow, Polandia"
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {mode === "supabase" ? (
              <button
                type="button"
                onClick={() => setShowPasswordForm((prev) => !prev)}
                className="rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 hover:border-amber-400/30 px-3.5 py-2 text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#F59E0B]" />
                {showPasswordForm ? "Tutup Ubah Kata Sandi" : "Ubah Kata Sandi"}
              </button>
            ) : (
              <p className="text-[14px] text-stone-400">
                Nama ini langsung muncul di sapaan beranda: <strong className="text-amber-200">Hai {nameDraft.trim() || "Pampam"}! Siap Produktif?</strong>
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] disabled:opacity-50 px-4 py-2 text-xs font-bold text-stone-950 flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              {savingProfile ? "Menyimpan..." : "Simpan Profil"}
            </button>
          </div>
        </form>

        {mode === "supabase" && showPasswordForm && (
          <form
            onSubmit={handleSavePassword}
            className="rounded-2xl bg-black/30 border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end animate-tab-enter"
          >
            <div className="sm:col-span-5 space-y-1">
              <label className="text-[14px] font-medium text-stone-400">
                Kata Sandi Baru (min. 6 karakter)
              </label>
              <input
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Masukkan kata sandi baru"
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>
            <div className="sm:col-span-5 space-y-1">
              <label className="text-[14px] font-medium text-stone-400">
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                type="password"
                minLength={6}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="w-full rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-stone-950 py-2 px-3 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
              >
                {savingPassword ? "Proses..." : "Perbarui"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Card 0.5: Notifikasi Jadwal di HP (Telegram Bot) */}
      <section className="lg:col-span-5 rounded-[28px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2 flex-wrap">
              <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                <Bell className="h-4 w-4" />
              </span>
              Notifikasi Jadwal (Telegram HP)
              <span
                className={`rounded-full px-2.5 py-0.5 font-sans text-[12px] font-semibold border ${
                  telegramEnabled && telegramChatId
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-200"
                    : "bg-white/[0.05] border-white/15 text-stone-400"
                }`}
              >
                {telegramEnabled && telegramChatId ? "Aktif" : "Nonaktif"}
              </span>
            </h2>
            <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">
              Terima pengingat otomatis langsung di layar kunci HP via Bot Telegram sesuai slot{" "}
              <strong className="text-amber-200">Time-Blocking (04:00–23:00)</strong> di Planner + ringkasan pagi pukul{" "}
              <strong className="text-amber-200">07:00</strong>.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={telegramEnabledDraft}
            onClick={() => setTelegramEnabledDraft((prev) => !prev)}
            className={`shrink-0 inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2 border text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${
              telegramEnabledDraft
                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                : "bg-white/[0.04] border-white/15 text-stone-300"
            }`}
          >
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                telegramEnabledDraft ? "bg-emerald-400" : "bg-stone-600"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-stone-950 transition-transform ${
                  telegramEnabledDraft ? "translate-x-4.5" : "translate-x-1"
                }`}
              />
            </span>
            <span>{telegramEnabledDraft ? "Pengingat ON" : "Pengingat OFF"}</span>
          </button>
        </div>

        <form onSubmit={handleSaveTelegram} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7 space-y-1.5">
              <label
                htmlFor="telegram-chat-id"
                className="text-xs font-medium text-stone-300 flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5 text-[#F59E0B]" />
                Telegram Chat ID (Angka)
              </label>
              <input
                id="telegram-chat-id"
                type="text"
                inputMode="numeric"
                value={chatIdDraft}
                onChange={(e) => setChatIdDraft(e.target.value)}
                placeholder="cth. 123456789"
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] tabular-nums"
              />
              <p className="text-[13px] text-stone-400 leading-relaxed">
                Cara dapat Chat ID: buka Bot Telegram Snaapy di HP lalu tekan{" "}
                <strong className="text-amber-200">Start (/start)</strong>, atau cek angka ID-mu lewat{" "}
                <strong className="text-amber-200">@userinfobot</strong>.
              </p>
            </div>

            <div className="sm:col-span-5 space-y-1.5">
              <label
                htmlFor="telegram-timezone"
                className="text-xs font-medium text-stone-300 flex items-center gap-1.5"
              >
                <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                Zona Waktu HP
              </label>
              <select
                id="telegram-timezone"
                value={timezoneDraft}
                onChange={(e) =>
                  setTimezoneDraft(e.target.value as SupportedTimezone)
                }
                className="w-full rounded-xl bg-black/45 border border-white/15 px-3.5 py-2.5 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B]"
              >
                {SUPPORTED_TIMEZONES.map((tz) => (
                  <option
                    key={tz.value}
                    value={tz.value}
                    className="bg-[#16100C] text-amber-50"
                  >
                    {tz.label}
                  </option>
                ))}
              </select>
              <p className="text-[13px] text-stone-400 leading-relaxed">
                Menjamin jam notifikasi tepat sesuai jam lokal kamu.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              disabled={sendingTest || mode !== "supabase"}
              onClick={handleSendTelegramTest}
              className="rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-amber-400/35 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-amber-100 flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
            >
              <Send className="h-3.5 w-3.5 text-[#F59E0B]" />
              {sendingTest ? "Mengirim Tes..." : "Kirim Tes ke HP"}
            </button>

            <button
              type="submit"
              disabled={savingTelegram}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] disabled:opacity-50 px-4 py-2 text-xs font-bold text-stone-950 flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              {savingTelegram ? "Menyimpan..." : "Simpan Notifikasi"}
            </button>
          </div>
        </form>
      </section>
      </div>

      {/* Row 2: Mobile Stacked | Laptop 2-Column Split (Ekspor 7 + Cloud & PWA 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Card 1: Cadangan & Ekspor Data 1-Klik */}
      <section className="lg:col-span-7 rounded-[28px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
              <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                <Download className="h-4 w-4" />
              </span>
              Cadangan &amp; Ekspor Data 1-Klik
            </h2>
            <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">
              Simpan salinan permanen seluruh data (termasuk Profil, Foto Profil, Kutipan Motivasi, Catatan Cepat, Evaluasi Mingguan, Time-Block, Mission List, deadline materi, siklus, &amp; target kustom) dalam format JSON atau CSV untuk Excel.
            </p>
          </div>

          <div className="shrink-0">
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreJSON}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 hover:border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
            >
              <Upload className="h-3.5 w-3.5 text-[#F59E0B]" />
              Pulihkan dari JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={handleExportJSON}
            className="rounded-2xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_24px_-4px_rgba(245,158,11,0.55)] p-4 text-left flex items-center gap-3.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
          >
            <div className="h-11 w-11 rounded-xl bg-stone-950/15 flex items-center justify-center shrink-0">
              <FileJson className="h-5 w-5 text-stone-950" />
            </div>
            <div>
              <p className="text-sm font-bold text-stone-950">Cadangan Lengkap (JSON)</p>
              <p className="text-[14px] text-stone-900/80 font-medium">
                Semua modul dalam 1 file arsip
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleExportCSV("transactions")}
            className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-amber-400/30 p-4 text-left flex items-center gap-3.5 transition-all duration-150 active:scale-[0.97]"
          >
            <div className="h-11 w-11 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-400/25 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-50">
                Ekspor Keuangan (CSV)
              </p>
              <p className="text-[14px] text-stone-400">
                Riwayat transaksi, kategori &amp; dompet
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleExportCSV("study")}
            className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-amber-400/30 p-4 text-left flex items-center gap-3.5 transition-all duration-150 active:scale-[0.97]"
          >
            <div className="h-11 w-11 rounded-xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/25 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-50">
                Ekspor Log Belajar (CSV)
              </p>
              <p className="text-[14px] text-stone-400">
                Durasi sesi &amp; catatan belajar harian
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleExportCSV("tasks")}
            className="rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-amber-400/30 p-4 text-left flex items-center gap-3.5 transition-all duration-150 active:scale-[0.97]"
          >
            <div className="h-11 w-11 rounded-xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/25 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-50">
                Ekspor Tugas &amp; Target (CSV)
              </p>
              <p className="text-[14px] text-stone-400">
                Checklist harian &amp; target mingguan
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Right Column on Laptop: Status Cloud + PWA Install */}
      <div className="lg:col-span-5 space-y-5">
      {/* Card 2: Status Koneksi Supabase Cloud / Lokal */}
      <section className="rounded-[28px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {mode === "supabase" ? (
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Cloud className="h-5 w-5" />
              </div>
            ) : (
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 flex items-center justify-center shrink-0">
                <CloudOff className="h-5 w-5" />
              </div>
            )}
            <div>
              <h2 className="text-sm font-bold text-amber-50">
                {mode === "supabase"
                  ? "Terhubung ke Supabase Cloud"
                  : "Mode Pratinjau Lokal (Penyimpanan Browser)"}
              </h2>
              <p className="text-xs text-stone-300 mt-0.5">
                {mode === "supabase"
                  ? `Masuk sebagai ${userEmail ?? "Akun Pribadi"}`
                  : "Data disimpan di browser ini sampai Supabase terhubung."}
              </p>
            </div>
          </div>

          {mode === "supabase" ? (
            <button
              type="button"
              onClick={signOut}
              className="rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 px-3.5 py-2 text-xs font-semibold text-rose-300 flex items-center gap-1.5 self-start sm:self-auto transition-all duration-150 active:scale-[0.97]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          ) : confirmingReset ? (
            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  resetLocalPreviewData();
                  setConfirmingReset(false);
                  toast("Data pratinjau lokal dikembalikan ke data awal.", "info");
                }}
                className="rounded-xl bg-rose-500 hover:bg-rose-400 px-3 py-2 text-xs font-bold text-stone-950 transition-all duration-150 active:scale-[0.97]"
              >
                Ya, Reset Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/15 px-3 py-2 text-xs font-semibold text-stone-200 transition-all duration-150 active:scale-[0.97]"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 hover:border-amber-400/30 px-3.5 py-2 text-xs font-semibold text-stone-200 flex items-center gap-1.5 self-start sm:self-auto transition-all duration-150 active:scale-[0.97]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#F59E0B]" />
              Reset Data Contoh
            </button>
          )}
        </div>

        {mode === "local-preview" && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2 text-xs text-stone-300 leading-relaxed">
            <p className="font-semibold text-amber-50 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Cara Mengaktifkan Sinkronisasi Cloud (Gratis):
            </p>
            <ol className="list-decimal list-inside space-y-1 text-stone-300">
              <li>
                Buat proyek gratis di <strong className="text-amber-200">supabase.com</strong> dan jalankan{" "}
                <code className="text-amber-300">supabase/schema.sql</code> di SQL Editor.
              </li>
              <li>
                Biarkan pendaftaran email aktif di <strong className="text-amber-200">Authentication → Providers → Email</strong> jika ingin membagikan Snaapy ke teman-temanmu (setiap akun terisolasi 100% dengan RLS).
              </li>
              <li>
                Salin <code className="text-amber-300">.env.example</code> menjadi <code className="text-amber-300">.env.local</code> lalu isi Project URL &amp; Anon Key. Kosongkan <code className="text-amber-300">ALLOWED_USER_EMAIL</code> agar terbuka untuk teman-teman, atau isi daftar email dipisah koma untuk akses khusus circle.
              </li>
            </ol>
          </div>
        )}
      </section>

      {/* Card 3: Pasang sebagai Aplikasi (PWA) di HP & Laptop */}
      <section className="rounded-[28px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
          <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Smartphone className="h-4 w-4" />
          </span>
          Pasang sebagai Aplikasi (PWA) di HP &amp; Laptop
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3.5 text-xs text-stone-300">
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-3.5 space-y-1 transition-colors duration-200">
            <p className="font-semibold text-amber-50">Android (Chrome)</p>
            <p className="leading-relaxed">
              Ketuk menu titik tiga (⋮) → pilih <strong className="text-amber-200">Install App</strong> / <strong className="text-amber-200">Tambahkan ke layar utama</strong>.
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-3.5 space-y-1 transition-colors duration-200">
            <p className="font-semibold text-amber-50">iPhone (Safari)</p>
            <p className="leading-relaxed">
              Ketuk ikon <strong className="text-amber-200">Bagikan</strong> di bawah → pilih <strong className="text-amber-200">Tambah ke Layar Utama</strong>.
            </p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-3.5 space-y-1 transition-colors duration-200">
            <p className="font-semibold text-amber-50">Laptop (Chrome / Edge)</p>
            <p className="leading-relaxed">
              Klik ikon <strong className="text-amber-200">Install</strong> di sisi kanan address bar untuk menempelkannya ke Taskbar Windows.
            </p>
          </div>
        </div>
      </section>
      </div>
      </div>
    </div>
  );
}
