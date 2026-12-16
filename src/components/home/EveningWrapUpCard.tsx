"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  MoonStar,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDuration, formatMoney } from "@/lib/format";
import {
  getEveningClosingMessage,
  isEveningWrapUpWindow,
} from "@/lib/eveningWrapUp";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { useToast } from "@/components/ui/ToastProvider";

interface EveningWrapUpCardProps {
  todayISO: string;
  currentHour: number;
  username: string;
  hideBalances: boolean;
  completedMissionsCount: number;
  totalMissionsCount: number;
  todayStudyMinutes: number;
  spentToday: number;
  dailySafeLimit: number;
  dailyDone: number;
  dailyTop3Total: number;
  doneRoutinesCount: number;
  visibleRoutinesTotal: number;
  dailyFocusScore: number;
  onClearCompletedMissions: () => number;
  onOpenPlanner: () => void;
  onOpenStudy: () => void;
}

export function EveningWrapUpCard({
  todayISO,
  currentHour,
  username,
  hideBalances,
  completedMissionsCount,
  totalMissionsCount,
  todayStudyMinutes,
  spentToday,
  dailySafeLimit,
  dailyDone,
  dailyTop3Total,
  doneRoutinesCount,
  visibleRoutinesTotal,
  dailyFocusScore,
  onClearCompletedMissions,
  onOpenPlanner,
  onOpenStudy,
}: EveningWrapUpCardProps) {
  const { toast } = useToast();
  const eveningWindow = isEveningWrapUpWindow(currentHour);
  const dismissKey = `snaapy-wrapup-dismissed-${todayISO}`;

  const [expanded, setExpanded] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(dismissKey) === "true";
    } catch {
      dismissed = false;
    }
    setExpanded(eveningWindow && !dismissed);
    setHydrated(true);
  }, [eveningWindow, dismissKey]);

  function handleDismissTonight() {
    hapticSuccess();
    setExpanded(false);
    try {
      sessionStorage.setItem(dismissKey, "true");
    } catch {
      // Abaikan
    }
    toast(`Selamat istirahat, ${username}! Sampai jumpa besok.`, "success");
  }

  function handleToggleExpand() {
    hapticTap();
    setExpanded((prev) => !prev);
  }

  const isOverDailySafe = dailySafeLimit > 0 && spentToday > dailySafeLimit;
  const verdict = getEveningClosingMessage({
    completedMissions: completedMissionsCount,
    totalMissions: totalMissionsCount,
    todayStudyMinutes,
    spentToday,
    dailySafeLimit,
    dailyFocusScore,
  });

  if (!hydrated) return null;

  // Collapsed Compact Zen Pill (default during 04:00–19:59 or after user closes tonight's wrap-up)
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={handleToggleExpand}
        className="w-full rounded-full bg-black/28 hover:bg-black/38 border border-amber-200/20 hover:border-amber-300/45 px-4 py-2.5 flex items-center justify-between gap-3 transition-all active:scale-[0.99] group"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="h-7 w-7 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
            <MoonStar className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold text-amber-50 truncate">
            Tutup Hari Ini
          </span>
          <span className="hidden sm:inline text-[11.5px] text-stone-300/80 truncate tabular-nums">
            • {completedMissionsCount}/{totalMissionsCount} misi •{" "}
            {formatDuration(todayStudyMinutes)} fokus • Skor {dailyFocusScore}%
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-amber-200/90 shrink-0">
          <span>Rekap</span>
          <ChevronDown className="h-3.5 w-3.5 group-hover:translate-y-0.5 transition-transform" />
        </span>
      </button>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-[26px] bg-black/32 border border-amber-200/30 shadow-[0_18px_46px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-4 animate-tab-enter">
      {/* Soft Nocturnal Ambient Moon Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-40 w-40 rounded-full opacity-25"
        style={{
          background:
            "radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(129,140,248,0.18) 50%, rgba(0,0,0,0) 75%)",
        }}
      />

      {/* Header */}
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-10 w-10 rounded-full bg-gradient-to-b from-amber-300/25 to-indigo-400/15 border border-amber-300/40 text-amber-200 flex items-center justify-center shrink-0 shadow-[0_0_18px_-4px_rgba(245,158,11,0.5)]">
            <MoonStar className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200/85">
              {eveningWindow ? "Ritual Tutup Hari" : "Pratinjau Tutup Hari"}
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold text-white leading-snug">
              {verdict.headline}
            </h2>
            <p className="text-[12px] text-stone-200/85 leading-relaxed mt-0.5">
              {verdict.subtext}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleExpand}
          aria-label="Lipat kartu Tutup Hari"
          className="h-8 w-8 rounded-full bg-black/40 hover:bg-white/10 border border-white/14 flex items-center justify-center text-stone-300 hover:text-amber-100 shrink-0 transition-colors"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
      </div>

      {/* 3 Compact Daily Summary Tiles */}
      <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenStudy();
          }}
          className="rounded-[20px] bg-black/30 hover:bg-black/40 border border-white/12 px-3.5 py-2.5 text-left space-y-1 transition-colors"
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-200/80">
            Belajar &amp; Misi
          </p>
          <p className="font-display text-base font-extrabold text-white tabular-nums">
            {completedMissionsCount}/{totalMissionsCount} misi
          </p>
          <p className="text-[11.5px] text-stone-300/85 tabular-nums">
            Total fokus {formatDuration(todayStudyMinutes)}
          </p>
        </button>

        <div className="rounded-[20px] bg-black/30 border border-white/12 px-3.5 py-2.5 space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-200/80">
              Belanja Hari Ini
            </p>
            <span
              className={`rounded-full border px-1.5 py-[1px] text-[10px] font-semibold ${
                isOverDailySafe
                  ? "bg-rose-500/18 text-rose-200 border-rose-400/40"
                  : "bg-emerald-500/18 text-emerald-200 border-emerald-400/40"
              }`}
            >
              {isOverDailySafe ? "Lewat" : "Aman"}
            </span>
          </div>
          <p className="font-display text-base font-extrabold text-white tabular-nums truncate">
            {formatMoney(spentToday, hideBalances)}
          </p>
          <p className="text-[11.5px] text-stone-300/85 tabular-nums truncate">
            Batas {formatMoney(dailySafeLimit, hideBalances)}/hari
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenPlanner();
          }}
          className="rounded-[20px] bg-black/30 hover:bg-black/40 border border-white/12 px-3.5 py-2.5 text-left space-y-1 transition-colors"
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-200/80">
              Ritme Harian
            </p>
            <span className="text-[11px] font-bold text-amber-200 tabular-nums">
              {dailyFocusScore}%
            </span>
          </div>
          <p className="font-display text-base font-extrabold text-white tabular-nums">
            {dailyDone}/{dailyTop3Total} prioritas
          </p>
          <p className="text-[11.5px] text-stone-300/85 tabular-nums">
            Rutinitas {doneRoutinesCount}/{visibleRoutinesTotal} tuntas
          </p>
        </button>
      </div>

      {/* Action Bar: 1-Click Clean Completed Missions + Plan Tomorrow + Good Night */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          {completedMissionsCount > 0 ? (
            <button
              type="button"
              onClick={() => onClearCompletedMissions()}
              className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_4px_14px_-4px_rgba(245,158,11,0.6)] transition-all active:scale-[0.96]"
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[2.25]" />
              <span>Bersihkan Misi Selesai ({completedMissionsCount})</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-emerald-300/90 font-medium px-1">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Antrean misi sudah bersih untuk besok</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onOpenPlanner();
            }}
            className="rounded-full bg-black/40 hover:bg-amber-500/18 border border-white/15 hover:border-amber-300/40 px-3 py-1.5 text-xs font-semibold text-amber-100 inline-flex items-center gap-1 transition-all active:scale-[0.96]"
          >
            <span>Atur Besok</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleDismissTonight}
          className="rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 transition-all active:scale-[0.96]"
        >
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>Selesai Hari Ini</span>
        </button>
      </div>
    </section>
  );
}
