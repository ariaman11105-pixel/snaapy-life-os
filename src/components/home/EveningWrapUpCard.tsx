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

  // Collapsed Compact Zen Pill — Luminous Sky-Indigo Accent
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={handleToggleExpand}
        className="w-full rounded-full bg-gradient-to-r from-sky-950/42 via-black/42 to-indigo-950/40 hover:from-sky-950/55 hover:to-indigo-950/55 border border-sky-300/32 hover:border-sky-200/55 px-4 py-2.5 flex items-center justify-between gap-3 transition-all active:scale-[0.99] group"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="h-7 w-7 rounded-full bg-sky-500/22 border border-sky-300/45 text-sky-200 flex items-center justify-center shrink-0">
            <MoonStar className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-bold text-sky-100 truncate">
            Tutup hari ini?
          </span>
          <span className="hidden sm:inline text-[11.5px] text-indigo-200/85 truncate tabular-nums">
            • {completedMissionsCount}/{totalMissionsCount} misi •{" "}
            {formatDuration(todayStudyMinutes)} fokus • Skor {dailyFocusScore}%
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-sky-200 shrink-0">
          <span>Rekap</span>
          <ChevronDown className="h-3.5 w-3.5 group-hover:translate-y-0.5 transition-transform" />
        </span>
      </button>
    );
  }

  return (
    <section className="relative py-2 border-b border-sky-300/20 space-y-3.5 animate-tab-enter">
      {/* Header — Open-Air Nocturnal Greeting */}
      <div className="relative flex items-start justify-between gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-10 w-10 rounded-full bg-gradient-to-b from-sky-300/28 to-indigo-400/20 border border-sky-300/45 text-sky-200 flex items-center justify-center shrink-0 shadow-[0_0_18px_-4px_rgba(56,189,248,0.55)]">
            <MoonStar className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-sky-200/90">
              Tutup hari ini?
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold bg-gradient-to-r from-sky-100 via-indigo-100 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-snug">
              {verdict.headline}
            </h2>
            <p className="text-[12px] text-sky-100/85 leading-relaxed mt-0.5">
              {verdict.subtext}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleExpand}
          aria-label="Lipat kartu Tutup Hari"
          className="h-8 w-8 rounded-full bg-black/45 hover:bg-white/10 border border-white/14 flex items-center justify-center text-stone-300 hover:text-amber-100 shrink-0 transition-colors"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
      </div>

      {/* 3 Floating Pill Telemetry Capsules (Zero Heavy Boxes!) */}
      <div className="relative grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenStudy();
          }}
          className="rounded-full bg-black/38 hover:bg-black/50 border border-white/14 px-3 py-2 text-center transition-colors"
        >
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-amber-200/80">
            Misi
          </p>
          <p className="text-xs sm:text-sm font-extrabold text-white tabular-nums truncate">
            {completedMissionsCount}/{totalMissionsCount}
          </p>
          <p className="text-[10px] text-stone-300/80 tabular-nums truncate">
            {formatDuration(todayStudyMinutes)}
          </p>
        </button>

        <div className="rounded-full bg-black/38 border border-white/14 px-3 py-2 text-center">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-amber-200/80">
            Belanja
          </p>
          <p className="text-xs sm:text-sm font-extrabold text-white tabular-nums truncate">
            {formatMoney(spentToday, hideBalances)}
          </p>
          <p
            className={`text-[10px] font-semibold truncate ${
              isOverDailySafe ? "text-rose-300" : "text-emerald-300"
            }`}
          >
            {isOverDailySafe ? "Lewat batas" : "Aman"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenPlanner();
          }}
          className="rounded-full bg-black/38 hover:bg-black/50 border border-white/14 px-3 py-2 text-center transition-colors"
        >
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-amber-200/80">
            Skor
          </p>
          <p className="text-xs sm:text-sm font-extrabold text-amber-200 tabular-nums truncate">
            {dailyFocusScore}%
          </p>
          <p className="text-[10px] text-stone-300/80 tabular-nums truncate">
            {dailyDone}/{dailyTop3Total} • {doneRoutinesCount}/{visibleRoutinesTotal}
          </p>
        </button>
      </div>

      {/* Action Bar: 1-Click Clean Completed Missions + Plan Tomorrow + Good Night */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 pb-1">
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
              <span>Antrean misi sudah bersih</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onOpenPlanner();
            }}
            className="rounded-full bg-black/45 hover:bg-amber-500/18 border border-white/15 hover:border-amber-300/40 px-3 py-1.5 text-xs font-semibold text-amber-100 inline-flex items-center gap-1 transition-all active:scale-[0.96]"
          >
            <span>Atur Besok</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleDismissTonight}
          className="rounded-full bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/40 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 transition-all active:scale-[0.96]"
        >
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>Selesai Hari Ini</span>
        </button>
      </div>
    </section>
  );
}
