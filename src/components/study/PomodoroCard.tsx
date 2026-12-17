"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import {
  POMODORO_MODE_CONFIG,
  formatTimerMMSS,
  getActivePomodoroConfig,
  isMissionCompleted,
} from "@/lib/pomodoro";
import { hapticTap } from "@/lib/haptics";

const DIAL_SIZE = 256;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 96;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
const TICK_INDICES = Array.from({ length: 60 }, (_, i) => i);
const CROWN_SUN_RAYS = Array.from({ length: 12 }, (_, i) => {
  const rad = (i * 30 - 90) * (Math.PI / 180);
  const isCardinal = i % 3 === 0;
  const rInner = 119;
  const rOuter = isCardinal ? 126 : 123.5;
  return {
    x1: DIAL_CENTER + rInner * Math.cos(rad),
    y1: DIAL_CENTER + rInner * Math.sin(rad),
    x2: DIAL_CENTER + rOuter * Math.cos(rad),
    y2: DIAL_CENTER + rOuter * Math.sin(rad),
    isCardinal,
  };
});

const AMBIENT_PRESETS = [
  {
    id: "rain",
    label: "Hujan",
    activeCls: "bg-sky-400/22 border-sky-300/45 text-sky-100 font-bold",
  },
  {
    id: "brown",
    label: "Fokus",
    activeCls: "bg-violet-400/22 border-violet-300/45 text-violet-100 font-bold",
  },
  {
    id: "wind",
    label: "Angin",
    activeCls:
      "bg-emerald-400/22 border-emerald-300/45 text-emerald-100 font-bold",
  },
] as const;

export function PomodoroCard() {
  const { studySubjects } = useLifeOS();
  const {
    pomoMode,
    pomoPhase,
    secondsLeft,
    isRunning,
    customStudyMins,
    customBreakMins,
    chimeMuted,
    missions,
    activeMissionId,
    toggleRunning,
    skipCurrentPhase,
    switchPomodoroMode,
    applyCustomPomodoro,
    toggleChimeMute,
    ambientPlaying,
    ambientPreset,
    ambientVolume,
    toggleAmbientSound,
    changeAmbientPreset,
    setAmbientVolume,
  } = usePomodoro();

  const [customStudyDraft, setCustomStudyDraft] = useState(
    String(customStudyMins)
  );
  const [customBreakDraft, setCustomBreakDraft] = useState(
    String(customBreakMins)
  );

  useEffect(() => {
    setCustomStudyDraft(String(customStudyMins));
    setCustomBreakDraft(String(customBreakMins));
  }, [customStudyMins, customBreakMins]);

  const { mm, ss } = formatTimerMMSS(secondsLeft);
  const activeMission = missions.find(
    (m) => m.id === activeMissionId && !isMissionCompleted(m)
  );
  const allMissionsCompleted =
    missions.length > 0 && missions.every((m) => isMissionCompleted(m));
  const activeSubject = activeMission?.subjectId
    ? studySubjects.find((s) => s.id === activeMission.subjectId) ??
      studySubjects[0]
    : studySubjects[0];
  const hasSubject = studySubjects.length > 0;
  const hasMission = Boolean(activeMission);
  const canStartPomodoro = hasSubject && hasMission;

  const activeConfig = getActivePomodoroConfig(pomoMode, {
    studyMins: customStudyMins,
    breakMins: customBreakMins,
  });
  const totalPhaseSeconds = Math.max(
    1,
    (pomoPhase === "study" ? activeConfig.studyMins : activeConfig.breakMins) *
      60
  );
  const phaseProgress = Math.max(
    0,
    Math.min(1, (totalPhaseSeconds - secondsLeft) / totalPhaseSeconds)
  );
  const phaseProgressPct = Math.round(phaseProgress * 100);
  const strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - phaseProgress);

  const tipCoords = useMemo(() => {
    const angleRad = (phaseProgress * 360 - 90) * (Math.PI / 180);
    return {
      x: DIAL_CENTER + DIAL_RADIUS * Math.cos(angleRad),
      y: DIAL_CENTER + DIAL_RADIUS * Math.sin(angleRad),
    };
  }, [phaseProgress]);

  function handleApplyCustom(e: React.FormEvent) {
    e.preventDefault();
    const studyMins = Number.parseInt(customStudyDraft, 10) || 30;
    const breakMins = Number.parseInt(customBreakDraft, 10) || 5;
    applyCustomPomodoro(studyMins, breakMins);
  }

  const isStudyPhase = pomoPhase === "study";

  return (
    /* Box-Free Breathable Floating Chronograph — Lets the Glowing Cityscape Shine Around the Dial! */
    <section className="relative py-2 sm:py-4 flex flex-col items-center gap-4 sm:gap-5 max-w-xl mx-auto">
      {/* Top Floating Jewel Mode Capsule + Chime Orb */}
      <div className="w-full flex items-center justify-center gap-2">
        <div className="grid grid-cols-3 gap-1.5 rounded-full bg-black/58 border border-white/15 p-1 flex-1 max-w-[330px] shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]">
          {(
            [
              {
                id: "santai",
                label: "Santai",
                sub: "25/5",
                activeCls:
                  "bg-gradient-to-b from-sky-300/28 via-cyan-400/20 to-black/60 text-sky-100 font-bold border-sky-300/60 shadow-[0_6px_16px_-6px_rgba(56,189,248,0.55)]",
                dotCls: "bg-sky-300",
              },
              {
                id: "bantai",
                label: "Fokus",
                sub: "50/10",
                activeCls:
                  "bg-gradient-to-b from-rose-300/28 via-orange-400/20 to-black/60 text-rose-100 font-bold border-rose-300/60 shadow-[0_6px_16px_-6px_rgba(251,113,133,0.55)]",
                dotCls: "bg-rose-300",
              },
              {
                id: "custom",
                label: "Kustom",
                sub: `${customStudyMins}/${customBreakMins}`,
                activeCls:
                  "bg-gradient-to-b from-violet-300/28 via-purple-400/20 to-black/60 text-violet-100 font-bold border-violet-300/60 shadow-[0_6px_16px_-6px_rgba(167,139,250,0.55)]",
                dotCls: "bg-violet-300",
              },
            ] as const
          ).map((opt) => {
            const selected = pomoMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  switchPomodoroMode(opt.id);
                }}
                className={`rounded-full px-2.5 py-1 text-center border transition-all duration-150 active:scale-[0.97] ${
                  selected
                    ? opt.activeCls
                    : "text-stone-300 hover:text-amber-50 font-medium border-transparent"
                }`}
              >
                <span className="inline-flex items-center justify-center gap-1 text-[12px] leading-tight">
                  {selected && (
                    <span className={`h-1.5 w-1.5 rounded-full ${opt.dotCls}`} />
                  )}
                  <span>{opt.label}</span>
                </span>
                <span className="block text-[10.5px] opacity-85 tabular-nums leading-tight">
                  {opt.sub}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            toggleChimeMute();
          }}
          className={`h-10 w-10 rounded-full border flex items-center justify-center transition-all active:scale-[0.94] shrink-0 ${
            chimeMuted
              ? "bg-black/55 border-white/15 text-stone-400 hover:text-stone-200"
              : "bg-amber-400/20 border-amber-300/50 text-amber-200 hover:bg-amber-400/30 shadow-[0_0_16px_-4px_rgba(251,191,36,0.5)]"
          }`}
          title={
            chimeMuted
              ? "Lonceng dibisukan — klik untuk aktifkan"
              : "Lonceng aktif — klik untuk bisukan"
          }
          aria-label={
            chimeMuted ? "Aktifkan lonceng Pomodoro" : "Bisukan lonceng Pomodoro"
          }
        >
          {chimeMuted ? (
            <BellOff className="h-4 w-4" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Custom Mode Inline Pill Drawer */}
      {pomoMode === "custom" && (
        <form
          onSubmit={handleApplyCustom}
          className="w-full max-w-md rounded-tl-[12px] rounded-br-[12px] rounded-tr-[24px] rounded-bl-[24px] bg-black/62 border border-violet-300/40 p-3.5 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[11.5px] font-semibold text-violet-200 block">
              Belajar (mnt)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={customStudyDraft}
              onChange={(e) => setCustomStudyDraft(e.target.value)}
              className="w-full rounded-full bg-black/55 border border-violet-200/25 px-3 py-1.5 text-xs font-bold text-violet-50 tabular-nums focus:outline-none focus:border-violet-300"
            />
          </div>
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[11.5px] font-semibold text-sky-200 block">
              Istirahat (mnt)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={customBreakDraft}
              onChange={(e) => setCustomBreakDraft(e.target.value)}
              className="w-full rounded-full bg-black/55 border border-sky-200/25 px-3 py-1.5 text-xs font-bold text-sky-50 tabular-nums focus:outline-none focus:border-sky-300"
            />
          </div>
          <div className="col-span-2 sm:col-span-4">
            <button
              type="submit"
              className="w-full rounded-full bg-gradient-to-b from-violet-200 via-violet-300 to-purple-400 hover:brightness-110 text-slate-950 py-1.5 px-3 text-xs font-bold transition-all active:scale-[0.97]"
            >
              Terapkan
            </button>
          </div>
        </form>
      )}

      {/* Floating Active Mission Pill OR Subtle Setup Guide */}
      <div className="w-full flex justify-center">
        {activeMission && hasSubject ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-black/65 via-amber-950/35 to-black/65 border border-amber-200/45 px-4 py-1.5 max-w-full shadow-[0_10px_28px_-10px_rgba(251,191,36,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
            {activeSubject && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold border shrink-0"
                style={{
                  backgroundColor: `${activeSubject.color}26`,
                  borderColor: `${activeSubject.color}65`,
                  color: activeSubject.color,
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activeSubject.color }}
                />
                <span className="max-w-[95px] truncate">
                  {activeSubject.name}
                </span>
              </span>
            )}
            <strong className="text-xs text-amber-50 truncate max-w-[160px] sm:max-w-[240px]">
              {activeMission.title}
            </strong>
            <span className="rounded-full bg-amber-400/18 border border-amber-300/35 px-2 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums shrink-0">
              {activeMission.completedSessions}/{activeMission.targetSessions}
            </span>
          </div>
        ) : allMissionsCompleted && hasSubject ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/18 border border-emerald-300/45 px-4 py-1.5 text-[12px] font-semibold text-emerald-100 shadow-[0_8px_24px_-8px_rgba(16,185,129,0.45)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
            <span>Semua misi tuntas! Tambah misi baru untuk lanjut fokus</span>
          </div>
        ) : (
          <div className="rounded-full bg-black/58 border border-sky-200/30 px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px]">
            <button
              type="button"
              onClick={() => {
                if (!hasSubject) {
                  hapticTap();
                  window.dispatchEvent(new Event("snaapy:open-add-subject"));
                }
              }}
              className={`inline-flex items-center gap-1 font-semibold ${
                hasSubject
                  ? "text-emerald-300 cursor-default"
                  : "text-sky-200 underline underline-offset-2 hover:text-sky-100"
              }`}
            >
              {hasSubject ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-sky-300 shrink-0" />
              )}
              1. Isi Rak Materi
            </button>
            <span className="text-amber-200/50">→</span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                hasMission ? "text-emerald-300" : "text-amber-100/90"
              }`}
            >
              {hasMission ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              )}
              2. Pilih Misi
            </span>
          </div>
        )}
      </div>

      {/* Centerpiece: Floating Translucent Sunburst Chronograph Dial (Zen Aesthetic!) */}
      <div className="relative h-64 w-64 sm:h-[268px] sm:w-[268px] flex items-center justify-center my-0.5">
        {/* Living AMOLED Breathing Halo while Timer Runs */}
        {isRunning && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-full animate-zen-breathe"
            style={{
              background: isStudyPhase
                ? "radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(56,189,248,0.10) 52%, rgba(245,158,11,0) 74%)"
                : "radial-gradient(circle, rgba(52,211,153,0.34) 0%, rgba(45,212,191,0.10) 52%, rgba(52,211,153,0) 74%)",
            }}
          />
        )}
        <svg
          className="h-full w-full overflow-visible drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]"
          viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
        >
          <defs>
            <linearGradient
              id="pomoStudyArc"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="48%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <linearGradient
              id="pomoBreakArc"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#99F6E4" />
              <stop offset="55%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>

          {/* Subtle 12-Ray Horology Crown Sunburst Around Bezel */}
          {CROWN_SUN_RAYS.map((ray, idx) => (
            <line
              key={idx}
              x1={ray.x1}
              y1={ray.y1}
              x2={ray.x2}
              y2={ray.y2}
              stroke={
                isStudyPhase
                  ? ray.isCardinal
                    ? "rgba(253, 230, 138, 0.72)"
                    : "rgba(186, 230, 253, 0.42)"
                  : ray.isCardinal
                    ? "rgba(110, 231, 183, 0.75)"
                    : "rgba(153, 246, 228, 0.42)"
              }
              strokeWidth={ray.isCardinal ? 1.8 : 1.1}
              strokeLinecap="round"
            />
          ))}

          {/* Translucent Smoky Obsidian Dial Face (Lets City Lights Breathe!) */}
          <circle
            cx={DIAL_CENTER}
            cy={DIAL_CENTER}
            r={115}
            fill="rgba(12, 10, 14, 0.58)"
            stroke={
              isRunning
                ? isStudyPhase
                  ? "rgba(253, 230, 138, 0.52)"
                  : "rgba(110, 231, 183, 0.52)"
                : "rgba(253, 230, 138, 0.28)"
            }
            strokeWidth="1.25"
          />

          {/* 60 Precision Chronograph Tick Marks */}
          {TICK_INDICES.map((tick) => {
            const isMajor = tick % 5 === 0;
            const angle = (tick * 6 - 90) * (Math.PI / 180);
            const rOuter = 110;
            const rInner = isMajor ? 103 : 106.5;
            return (
              <line
                key={tick}
                x1={DIAL_CENTER + rInner * Math.cos(angle)}
                y1={DIAL_CENTER + rInner * Math.sin(angle)}
                x2={DIAL_CENTER + rOuter * Math.cos(angle)}
                y2={DIAL_CENTER + rOuter * Math.sin(angle)}
                stroke={
                  isMajor
                    ? isStudyPhase
                      ? "rgba(253, 230, 138, 0.7)"
                      : "rgba(110, 231, 183, 0.7)"
                    : "rgba(255, 255, 255, 0.18)"
                }
                strokeWidth={isMajor ? 1.6 : 0.9}
                strokeLinecap="round"
              />
            );
          })}

          {/* Track Ring */}
          <circle
            cx={DIAL_CENTER}
            cy={DIAL_CENTER}
            r={DIAL_RADIUS}
            fill="none"
            stroke="rgba(255, 255, 255, 0.12)"
            strokeWidth="6.5"
          />

          {/* Glowing Progress Arc */}
          <circle
            cx={DIAL_CENTER}
            cy={DIAL_CENTER}
            r={DIAL_RADIUS}
            fill="none"
            stroke={
              isStudyPhase ? "url(#pomoStudyArc)" : "url(#pomoBreakArc)"
            }
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={DIAL_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})`}
            className="transition-all duration-700 ease-out"
          />

          {/* Orbiting Pearl */}
          {(isRunning || phaseProgress > 0) && (
            <g>
              <circle
                cx={tipCoords.x}
                cy={tipCoords.y}
                r={7.5}
                fill={
                  isStudyPhase
                    ? "rgba(253, 230, 138, 0.38)"
                    : "rgba(52, 211, 153, 0.38)"
                }
              />
              <circle
                cx={tipCoords.x}
                cy={tipCoords.y}
                r={3.6}
                fill={isStudyPhase ? "#FEF3C7" : "#A7F3D0"}
              />
            </g>
          )}
        </svg>

        {/* Center Crisp Gemstone Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold bg-black/52 border mb-1.5 ${
              isStudyPhase
                ? "border-amber-300/40 text-amber-100"
                : "border-emerald-300/45 text-emerald-100"
            }`}
          >
            {isStudyPhase ? (
              <>
                <Flame className="h-3 w-3 text-amber-300" />
                Fokus
              </>
            ) : (
              <>
                <Coffee className="h-3 w-3 text-emerald-300" />
                Istirahat
              </>
            )}
          </span>

          <p
            className={`text-[46px] sm:text-[50px] font-extrabold tracking-wider bg-clip-text text-transparent drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] tabular-nums leading-none ${
              isStudyPhase
                ? "bg-gradient-to-b from-white via-amber-100 to-sky-200"
                : "bg-gradient-to-b from-white via-emerald-100 to-teal-200"
            }`}
          >
            {mm}:{ss}
          </p>

          <span className="text-[12.5px] font-bold text-sky-200/90 tabular-nums mt-2">
            {phaseProgressPct}% •{" "}
            <span className="text-amber-200">
              {pomoMode === "custom"
                ? `${customStudyMins}m`
                : `${POMODORO_MODE_CONFIG[pomoMode].studyMins}m`}
            </span>
          </span>
        </div>
      </div>

      {/* Symmetrical 3-Orb Controls: Reset · Play/Pause · Skip */}
      <div className="flex items-center justify-center gap-3.5">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            switchPomodoroMode(pomoMode);
          }}
          className="h-11 w-11 rounded-full bg-black/58 hover:bg-sky-400/15 border border-sky-200/25 hover:border-sky-300/50 text-sky-100 flex items-center justify-center transition-all active:scale-[0.93]"
          aria-label="Reset timer"
          title="Reset timer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            toggleRunning();
          }}
          className={`h-12 px-7 rounded-full bg-gradient-to-b from-amber-200 via-[#F59E0B] to-orange-500 hover:brightness-110 text-stone-950 text-xs font-bold flex items-center gap-2 shadow-[0_0_28px_-4px_rgba(245,158,11,0.75),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all active:scale-[0.95] ${
            !isRunning && !canStartPomodoro ? "opacity-75" : ""
          }`}
        >
          {isRunning ? (
            <Pause className="h-4 w-4 fill-stone-950" />
          ) : (
            <Play className="h-4 w-4 fill-stone-950" />
          )}
          <span>{isRunning ? "Jeda Sesi" : "Mulai Fokus"}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            skipCurrentPhase();
          }}
          className="h-11 w-11 rounded-full bg-black/58 hover:bg-violet-400/15 border border-violet-200/25 hover:border-violet-300/50 text-violet-100 flex items-center justify-center transition-all active:scale-[0.93]"
          aria-label={
            isStudyPhase
              ? "Selesaikan fase belajar lebih awal"
              : "Lewati istirahat & tuntaskan sesi"
          }
          title={
            isStudyPhase
              ? "Tugas beres lebih cepat? Selesaikan fase fokus & lanjut istirahat"
              : "Lewati istirahat & langsung tuntaskan +1 sesi"
          }
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>

      {/* Floating Jewel Soundscape Dock Pill */}
      <div className="w-full max-w-md rounded-full bg-black/58 border border-sky-200/20 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              toggleAmbientSound();
            }}
            className={`rounded-full px-3 py-1 text-[12px] font-bold flex items-center gap-1.5 border transition-all active:scale-[0.96] ${
              ambientPlaying
                ? "bg-emerald-400/22 border-emerald-300/55 text-emerald-100 shadow-[0_0_14px_-4px_rgba(52,211,153,0.55)]"
                : "bg-white/[0.06] border-white/12 text-sky-100 hover:border-sky-300/40"
            }`}
          >
            <span
              className="inline-flex items-end gap-[2px] h-3"
              aria-hidden="true"
            >
              <span
                className={`w-[2px] rounded-full ${
                  ambientPlaying
                    ? "h-2 bg-emerald-300 animate-pulse"
                    : "h-1 bg-sky-300/70"
                }`}
              />
              <span
                className={`w-[2px] rounded-full ${
                  ambientPlaying
                    ? "h-3 bg-emerald-300 animate-pulse [animation-delay:150ms]"
                    : "h-2 bg-sky-300/70"
                }`}
              />
              <span
                className={`w-[2px] rounded-full ${
                  ambientPlaying
                    ? "h-1.5 bg-emerald-300 animate-pulse [animation-delay:300ms]"
                    : "h-1 bg-sky-300/70"
                }`}
              />
            </span>
            <span>{ambientPlaying ? "ON" : "Suara"}</span>
          </button>

          {AMBIENT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                hapticTap();
                changeAmbientPreset(p.id);
              }}
              className={`rounded-full px-2.5 py-1 text-[11.5px] border transition-colors ${
                ambientPreset === p.id
                  ? p.activeCls
                  : "border-transparent text-stone-300 hover:text-amber-100 font-medium"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <input
          type="range"
          min={0.05}
          max={1}
          step={0.05}
          value={ambientVolume}
          onChange={(e) => setAmbientVolume(Number(e.target.value))}
          aria-label="Volume suara latar"
          className="w-16 sm:w-20 accent-[#38BDF8] cursor-pointer mr-1"
        />
      </div>
    </section>
  );
}
