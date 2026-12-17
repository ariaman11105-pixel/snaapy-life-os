"use client";

import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Wallet,
  CalendarCheck2,
  Settings,
  LogOut,
  Pause,
  X,
} from "lucide-react";
import { useLifeOS, type DashboardTab } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import { formatTimerMMSS, getActivePomodoroConfig } from "@/lib/pomodoro";
import { hapticTap } from "@/lib/haptics";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { HomeView } from "@/components/views/HomeView";
import { StudyView } from "@/components/views/StudyView";
import { FinanceView } from "@/components/views/FinanceView";
import { PlannerView } from "@/components/views/PlannerView";
import { SettingsView } from "@/components/views/SettingsView";

const CORE_NAV_ITEMS: {
  tab: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { tab: "home", label: "Overview", icon: LayoutDashboard },
  { tab: "study", label: "Belajar", icon: BookOpen },
  { tab: "finance", label: "Keuangan", icon: Wallet },
  { tab: "planner", label: "Planner", icon: CalendarCheck2 },
];

const TAB_ORDER: Record<DashboardTab, number> = {
  home: 0,
  study: 1,
  finance: 2,
  planner: 3,
  settings: 4,
};

const PREVIEW_BANNER_DISMISSED_KEY = "snaapy-preview-banner-dismissed";

export function AppShell({ children }: { children?: React.ReactNode }) {
  const {
    mode,
    userEmail,
    userDisplayName,
    userAvatar,
    activeTab,
    navigateTab,
    signOut,
  } = useLifeOS();
  const {
    isRunning,
    pomoMode,
    pomoPhase,
    secondsLeft,
    customStudyMins,
    customBreakMins,
    missions,
    activeMissionId,
    pauseTimer,
  } = usePomodoro();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [tabTransition, setTabTransition] = useState<{
    tab: DashboardTab;
    cls: string;
  }>({ tab: activeTab, cls: "animate-tab-enter" });

  if (tabTransition.tab !== activeTab) {
    const prevIdx = TAB_ORDER[tabTransition.tab];
    const nextIdx = TAB_ORDER[activeTab];
    const cls =
      activeTab === "settings" || tabTransition.tab === "settings"
        ? "animate-tab-enter"
        : nextIdx > prevIdx
          ? "animate-tab-from-right"
          : "animate-tab-from-left";
    setTabTransition({ tab: activeTab, cls });
  }

  function handleNavClick(next: DashboardTab) {
    if (next !== activeTab) {
      hapticTap();
    }
    navigateTab(next);
  }

  useEffect(() => {
    try {
      if (sessionStorage.getItem(PREVIEW_BANNER_DISMISSED_KEY) === "true") {
        setBannerDismissed(true);
      }
    } catch {
      // Abaikan
    }
  }, []);

  // Pintasan keyboard ringan untuk pengguna laptop (Alt+1..5)
  useEffect(() => {
    const tabMap: Record<string, DashboardTab> = {
      "1": "home",
      "2": "study",
      "3": "finance",
      "4": "planner",
      "5": "settings",
    };
    function handleKeyDown(e: KeyboardEvent) {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const nextTab = tabMap[e.key];
      if (nextTab) {
        e.preventDefault();
        navigateTab(nextTab);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigateTab]);

  function handleDismissBanner() {
    setBannerDismissed(true);
    try {
      sessionStorage.setItem(PREVIEW_BANNER_DISMISSED_KEY, "true");
    } catch {
      // Abaikan
    }
  }

  const username = userDisplayName || "Pampam";
  const timerDisplay = formatTimerMMSS(secondsLeft).formatted;
  const activeMission = missions.find((m) => m.id === activeMissionId);
  const activePomoCfg = getActivePomodoroConfig(pomoMode, {
    studyMins: customStudyMins,
    breakMins: customBreakMins,
  });
  const totalPhaseSecs = Math.max(
    1,
    (pomoPhase === "study" ? activePomoCfg.studyMins : activePomoCfg.breakMins) *
      60
  );
  const pomoProgressPct = Math.max(
    0,
    Math.min(100, Math.round(((totalPhaseSecs - secondsLeft) / totalPhaseSecs) * 100))
  );
  const showFloatingPomoPill = isRunning && activeTab !== "study";
  const isSettingsActive = activeTab === "settings";
  const syncTooltip =
    mode === "supabase"
      ? `Profil & Pengaturan • Tersinkron Cloud (${userEmail ?? ""})`
      : "Profil & Pengaturan • Mode Pratinjau Lokal";

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Desktop Top Navigation Bar — Symmetrical 3-Column Executive Layout */}
      <header className="hidden md:block sticky top-0 z-30 glass-mobile-bar border-b border-amber-200/15 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.75)]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Left: Brand Identity */}
          <div className="justify-self-start min-w-0">
            <button
              type="button"
              onClick={() => navigateTab("home")}
              className="flex items-center gap-2.5 text-left shrink-0 group transition-transform duration-150 active:scale-[0.97]"
            >
              <img
                src="/images/snaapy-logo.jpg"
                alt="Snaapy Logo"
                className="h-9 w-9 rounded-xl object-cover border border-amber-300/45 shadow-[0_0_16px_-6px_rgba(245,158,11,0.5)] group-hover:border-amber-300/80 transition-colors duration-200 shrink-0"
              />
              <div className="leading-none min-w-0">
                <p className="font-display text-[15px] font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent">
                  Snaapy
                </p>
                <p className="hidden lg:block text-[10.5px] tracking-[0.11em] uppercase text-amber-200/85 mt-1">
                  Personal Life Organizer
                </p>
              </div>
            </button>
          </div>

          {/* Center: Mathematically Centered Core Navigation Capsule */}
          <nav
            aria-label="Navigasi utama"
            className="justify-self-center flex items-center gap-1 rounded-full bg-black/35 border border-t-amber-200/20 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] p-1"
          >
            {CORE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.tab;

              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => handleNavClick(item.tab)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 lg:px-4 py-1.5 text-[13.5px] transition-all duration-200 active:scale-[0.97] ${
                    active
                      ? "bg-gradient-to-b from-amber-400/25 to-amber-600/15 text-amber-50 font-semibold border border-amber-300/45 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_16px_-4px_rgba(245,158,11,0.45)]"
                      : "text-stone-300/85 font-medium hover:text-amber-50 hover:bg-white/[0.07] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                      active ? "text-[#F59E0B]" : "text-stone-400"
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Live Pomodoro Pill + Profile & Settings Pill + Sign Out */}
          <div className="justify-self-end flex items-center gap-2 shrink-0">
            {showFloatingPomoPill && (
              <div className="flex items-center rounded-full bg-amber-500/20 border border-amber-400/45 shadow-[0_0_16px_-4px_rgba(245,158,11,0.45)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigateTab("study")}
                  title="Kembali ke timer Pomodoro"
                  className="flex items-center gap-1.5 pl-3 pr-2.5 py-1.5 text-[14px] font-bold text-amber-200 hover:bg-amber-500/15 tabular-nums transition-colors duration-150"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                  <span>{timerDisplay}</span>
                  <span className="hidden xl:inline font-medium text-amber-100/80">
                    {pomoPhase === "study" ? "Belajar" : "Istirahat"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={pauseTimer}
                  title="Jeda timer Pomodoro"
                  aria-label="Jeda timer Pomodoro"
                  className="px-2.5 py-1.5 border-l border-amber-400/30 text-amber-200 hover:bg-amber-500/25 transition-colors duration-150"
                >
                  <Pause className="h-3 w-3" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigateTab("settings")}
              title={syncTooltip}
              aria-label="Profil & Pengaturan"
              className={`group flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1 border transition-all duration-150 active:scale-[0.97] ${
                isSettingsActive
                  ? "bg-gradient-to-b from-amber-400/25 to-amber-600/15 border-amber-300/50 text-amber-50 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2),0_0_16px_-4px_rgba(245,158,11,0.45)]"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border-t-amber-200/20 border-x-white/10 border-b-white/5 text-stone-200 hover:border-amber-300/35"
              }`}
            >
              <span className="relative shrink-0">
                <UserAvatar
                  src={userAvatar}
                  name={username}
                  size="sm"
                  shape="circle"
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#16100C] ${
                    mode === "supabase" ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
              </span>
              <span className="hidden lg:inline text-xs font-semibold text-amber-50 max-w-[96px] truncate">
                {username}
              </span>
              <Settings
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:rotate-45 ${
                  isSettingsActive
                    ? "text-[#F59E0B]"
                    : "text-stone-400 group-hover:text-amber-200"
                }`}
              />
            </button>

            {mode === "supabase" && (
              <button
                type="button"
                onClick={signOut}
                title="Keluar dari akun"
                aria-label="Keluar dari akun"
                className="h-9 w-9 rounded-full bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 hover:border-rose-400/35 flex items-center justify-center text-stone-300 hover:text-rose-300 transition-all duration-150 active:scale-[0.95]"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Top Header + Sticky Live Pomodoro Countdown Ribbon */}
      <div className="md:hidden sticky top-0 z-30 glass-mobile-bar border-b border-amber-200/15">
        <header className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTab("home")}
            className="flex items-center gap-2 text-left min-w-0"
          >
            <img
              src="/images/snaapy-logo.jpg"
              alt="Snaapy Logo"
              className="h-8 w-8 rounded-xl object-cover border border-amber-300/45 shrink-0"
            />
            <div className="leading-none min-w-0">
              <p className="font-display text-sm font-bold text-amber-50">
                Snaapy
              </p>
              <p className="text-[10.5px] tracking-wider uppercase text-amber-200/85 mt-0.5 truncate">
                Personal Life Organizer
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateTab("settings")}
              title={syncTooltip}
              aria-label="Profil & Pengaturan"
              className={`flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-1 border transition-all duration-150 active:scale-[0.97] ${
                isSettingsActive
                  ? "bg-amber-500/20 border-amber-300/50 text-amber-200"
                  : "bg-white/[0.05] border-white/15 text-stone-200 hover:border-amber-300/35"
              }`}
            >
              <span className="relative shrink-0">
                <UserAvatar
                  src={userAvatar}
                  name={username}
                  size="xs"
                  shape="circle"
                />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#16100C] ${
                    mode === "supabase" ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
              </span>
              <Settings
                className={`h-3.5 w-3.5 shrink-0 ${
                  isSettingsActive ? "text-[#F59E0B]" : "text-stone-300"
                }`}
              />
            </button>
          </div>
        </header>

        {/* Live Mobile Floating Countdown Strip — Always Visible Across Tabs & Scrolling */}
        {isRunning && (
          <div className="relative border-t border-amber-300/15 bg-black/35 px-3.5 py-2 flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                navigateTab("study");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              <span
                className={`h-2 w-2 rounded-full animate-pulse shrink-0 ${
                  pomoPhase === "study"
                    ? "bg-[#F59E0B] shadow-[0_0_8px_#F59E0B]"
                    : "bg-emerald-400 shadow-[0_0_8px_#34D399]"
                }`}
              />
              <span
                className={`text-sm font-extrabold tabular-nums tracking-wide shrink-0 ${
                  pomoPhase === "study" ? "text-amber-200" : "text-emerald-300"
                }`}
              >
                {timerDisplay}
              </span>
              <span className="text-[12px] text-stone-300 truncate">
                {pomoPhase === "study"
                  ? activeMission?.title || "Fokus Belajar"
                  : "Waktu Istirahat"}
              </span>
            </button>

            <button
              type="button"
              onClick={pauseTimer}
              aria-label="Jeda timer Pomodoro"
              className="h-7 px-2.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 text-[11.5px] font-bold text-amber-200 flex items-center gap-1 shrink-0 active:scale-[0.95]"
            >
              <Pause className="h-3 w-3" />
              <span>Jeda</span>
            </button>

            {/* Bottom 2px Live Progress Hairline */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.06]">
              <div
                className={`h-full transition-all duration-500 ${
                  pomoPhase === "study" ? "bg-[#F59E0B]" : "bg-emerald-400"
                }`}
                style={{ width: `${pomoProgressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Content Container — Full Width (No Left Sidebar!) */}
      <main className="flex-1 pb-20 md:pb-8">
        {mode === "local-preview" && !bannerDismissed && (
          <div className="bg-[#1E1510]/85 backdrop-blur-md border-b border-amber-300/20 px-4 py-1.5 flex items-center justify-center gap-3 text-center text-[14px] text-amber-100/90 relative">
            <span>
              Anda sedang berada di <strong className="text-amber-300">Mode Pratinjau Lokal</strong>. Buka{" "}
              <button
                type="button"
                onClick={() => navigateTab("settings")}
                className="underline font-semibold text-amber-200 hover:text-amber-100 transition-colors"
              >
                Profil &amp; Pengaturan
              </button>{" "}
              untuk panduan koneksi Supabase.
            </span>
            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="Tutup banner mode lokal"
              title="Tutup info ini"
              className="p-0.5 rounded-md text-stone-400 hover:text-amber-200 hover:bg-white/10 transition-colors duration-150 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="max-w-[1360px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-6">
          <div key={activeTab} className={tabTransition.cls}>
            {activeTab === "home" && <HomeView />}
            {activeTab === "study" && <StudyView />}
            {activeTab === "finance" && <FinanceView />}
            {activeTab === "planner" && <PlannerView />}
            {activeTab === "settings" && <SettingsView />}
            {children}
          </div>

          <footer className="mt-10 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[14px] text-stone-300/85">
            <span className="font-display tracking-wide text-amber-100/90">
              Snaapy <span className="font-sans text-stone-300/85">• Personal Life Organizer</span>
            </span>
            <span className="hidden md:inline text-[14px] text-stone-300/75 tabular-nums">
              Pintasan cepat: Alt+1 Overview • Alt+2 Belajar • Alt+3 Keuangan • Alt+4 Planner • Alt+5 Profil
            </span>
          </footer>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar with Sliding Jewel Indicator Pill */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-mobile-bar border-t pb-safe">
        <div className="relative grid grid-cols-4 items-center px-2 py-1.5">
          {/* GPU-gliding active jewel indicator pill */}
          {activeTab !== "settings" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-2 right-2 grid grid-cols-4"
            >
              <div
                className="flex justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                style={{
                  transform: `translate3d(${TAB_ORDER[activeTab] * 100}%, 0, 0)`,
                }}
              >
                <span className="h-[28px] w-[50px] rounded-full bg-gradient-to-b from-amber-300/28 via-amber-500/20 to-black/40 border border-amber-300/50 shadow-[0_0_16px_-3px_rgba(251,191,36,0.65),inset_0_1px_0_rgba(255,255,255,0.25)]" />
              </div>
            </div>
          )}

          <MobileNavButton
            label="Overview"
            icon={LayoutDashboard}
            active={activeTab === "home"}
            onClick={() => handleNavClick("home")}
          />
          <MobileNavButton
            label="Belajar"
            icon={BookOpen}
            active={activeTab === "study"}
            onClick={() => handleNavClick("study")}
          />
          <MobileNavButton
            label="Keuangan"
            icon={Wallet}
            active={activeTab === "finance"}
            onClick={() => handleNavClick("finance")}
          />
          <MobileNavButton
            label="Planner"
            icon={CalendarCheck2}
            active={activeTab === "planner"}
            onClick={() => handleNavClick("planner")}
          />
        </div>
      </nav>
    </div>
  );
}

function MobileNavButton({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative z-10 flex flex-col items-center gap-0.5 py-1 text-[12px] transition-colors duration-200 active:scale-[0.94] ${
        active
          ? "text-amber-200 font-bold"
          : "text-stone-400 hover:text-stone-200 font-medium"
      }`}
    >
      <span
        className={`flex items-center justify-center rounded-full px-3.5 py-1 transition-transform duration-250 ${
          active
            ? "text-amber-200 scale-105"
            : "text-stone-400 scale-100"
        }`}
      >
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span>{label}</span>
    </button>
  );
}
