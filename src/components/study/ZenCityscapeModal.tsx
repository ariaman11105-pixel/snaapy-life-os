"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sun,
  SunDim,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import { useScreenWakeLock } from "@/lib/useScreenWakeLock";
import {
  formatTimerMMSS,
  getActivePomodoroConfig,
  isMissionCompleted,
} from "@/lib/pomodoro";
import {
  CITY_SCENE_CHANGED_EVENT,
  CITY_SCENE_META,
  loadCityScene,
  resolveCitySceneSrc,
  saveCityScene,
  type CitySceneId,
} from "@/lib/cityScene";
import { LivingAtmosphereCanvas } from "@/components/layout/LivingAtmosphereCanvas";

interface ZenCityscapeModalProps {
  open: boolean;
  onClose: () => void;
}

const DIAL_SIZE = 256;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 100;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
const TICK_INDICES = Array.from({ length: 60 }, (_, i) => i);

const AMBIENT_PRESETS = [
  { id: "rain", label: "Hujan" },
  { id: "brown", label: "Fokus" },
  { id: "wind", label: "Angin" },
] as const;

export function ZenCityscapeModal({ open, onClose }: ZenCityscapeModalProps) {
  const { studySubjects, motivationQuote, syncCloudPreferences } = useLifeOS();
  const {
    pomoMode,
    pomoPhase,
    secondsLeft,
    isRunning,
    customStudyMins,
    customBreakMins,
    missions,
    activeMissionId,
    toggleRunning,
    skipCurrentPhase,
    switchPomodoroMode,
    ambientPlaying,
    ambientPreset,
    toggleAmbientSound,
    changeAmbientPreset,
  } = usePomodoro();

  const [scene, setScene] = useState<CitySceneId>("night");
  const [sceneSrc, setSceneSrc] = useState<string>("/images/city-night-zen.jpg");
  const [keepScreenOn, setKeepScreenOn] = useState(true);

  const wakeLock = useScreenWakeLock(open && keepScreenOn);

  useEffect(() => {
    const syncScene = () => {
      const next = loadCityScene();
      setScene(next);
      setSceneSrc(resolveCitySceneSrc(next));
    };
    syncScene();
    const minuteTimer = open ? window.setInterval(syncScene, 60_000) : null;
    window.addEventListener(CITY_SCENE_CHANGED_EVENT, syncScene);
    return () => {
      if (minuteTimer !== null) window.clearInterval(minuteTimer);
      window.removeEventListener(CITY_SCENE_CHANGED_EVENT, syncScene);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const activeMission = missions.find(
    (m) => m.id === activeMissionId && !isMissionCompleted(m)
  );
  const activeSubject = activeMission?.subjectId
    ? studySubjects.find((s) => s.id === activeMission.subjectId) ??
      studySubjects[0]
    : studySubjects[0];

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
  const strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - phaseProgress);
  const { mm, ss } = formatTimerMMSS(secondsLeft);
  const isStudyPhase = pomoPhase === "study";

  const tipCoords = useMemo(() => {
    const angleRad = (phaseProgress * 360 - 90) * (Math.PI / 180);
    return {
      x: DIAL_CENTER + DIAL_RADIUS * Math.cos(angleRad),
      y: DIAL_CENTER + DIAL_RADIUS * Math.sin(angleRad),
    };
  }, [phaseProgress]);

  if (!open) return null;

  const activeSceneMeta =
    CITY_SCENE_META.find((s) => s.id === scene) ?? CITY_SCENE_META[0];

  function handleSelectScene(next: CitySceneId) {
    setScene(next);
    setSceneSrc(resolveCitySceneSrc(next));
    saveCityScene(next);
    void syncCloudPreferences({ city_scene: next });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mode Zen Pemandangan Kota"
      className="fixed inset-0 z-50 bg-[#120C08] text-amber-50 flex flex-col justify-between overflow-hidden animate-zen-modal"
    >
      {/* Full-Bleed Inspiring Cityscape Photography (with silky crossfade reveal on scene change) */}
      <img
        key={sceneSrc}
        src={sceneSrc}
        alt={`Pemandangan ${activeSceneMeta.label}`}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover animate-backdrop-reveal"
      />

      {/* Cinematic Vignette & Contrast Scrim — Keeps City Glowing & Numbers Razor-Sharp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 65% at 50% 48%, rgba(16, 10, 7, 0.36) 0%, rgba(14, 9, 6, 0.72) 72%, rgba(10, 6, 4, 0.90) 100%)",
        }}
      />

      {/* Living 120Hz Nocturnal Rain / Wind / Golden Bokeh Atmosphere */}
      <LivingAtmosphereCanvas
        mode={
          ambientPlaying
            ? ambientPreset === "rain"
              ? "rain"
              : ambientPreset === "wind"
                ? "wind"
                : "bokeh"
            : "bokeh"
        }
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Top Bar: Close Zen + Wake Lock Pill */}
      <div className="relative z-10 px-4 sm:px-6 pt-4 sm:pt-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-black/55 hover:bg-black/75 border border-white/20 px-3.5 py-2 text-xs font-semibold text-amber-50 flex items-center gap-1.5 transition-all active:scale-[0.96]"
        >
          <X className="h-3.5 w-3.5 text-amber-300" />
          <span>Keluar Zen</span>
        </button>

        <button
          type="button"
          onClick={() => setKeepScreenOn((prev) => !prev)}
          title={
            keepScreenOn
              ? "Layar dijaga tetap menyala selama Mode Zen"
              : "Layar mengikuti mati otomatis HP"
          }
          className={`rounded-full border px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-[0.96] ${
            keepScreenOn
              ? "bg-amber-500/25 border-amber-300/50 text-amber-100"
              : "bg-black/50 border-white/15 text-stone-300"
          }`}
        >
          {keepScreenOn ? (
            <Sun className="h-3.5 w-3.5 text-[#F59E0B]" />
          ) : (
            <SunDim className="h-3.5 w-3.5 text-stone-400" />
          )}
          <span>
            {keepScreenOn
              ? wakeLock.active
                ? "Layar Nyala"
                : "Jaga Layar"
              : "Layar Normal"}
          </span>
        </button>
      </div>

      {/* Center Stage: Floating Chronograph Dial Over the City Skyline */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-4 gap-5 text-center">
        {/* Active Mission & Subject Pill */}
        {activeMission && (
          <div className="inline-flex items-center gap-2 rounded-full bg-black/55 border border-amber-300/30 px-4 py-1.5 max-w-full">
            {activeSubject && (
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: activeSubject.color }}
              />
            )}
            <span className="text-xs font-semibold text-amber-100 truncate max-w-[210px] sm:max-w-[320px]">
              {activeSubject ? `${activeSubject.name} · ` : ""}
              {activeMission.title}
            </span>
            <span className="text-[11.5px] font-bold text-amber-300 tabular-nums shrink-0">
              {activeMission.completedSessions}/{activeMission.targetSessions}
            </span>
          </div>
        )}

        {/* Sculptural Translucent Chronograph Dial (City Shines Around It!) */}
        <div className="relative h-64 w-64 sm:h-72 sm:w-72 flex items-center justify-center">
          {/* Living AMOLED Breathing Halo while Timer Runs */}
          {isRunning && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-5 rounded-full animate-zen-breathe"
              style={{
                background: isStudyPhase
                  ? "radial-gradient(circle, rgba(245,158,11,0.38) 0%, rgba(245,158,11,0.10) 54%, rgba(245,158,11,0) 74%)"
                  : "radial-gradient(circle, rgba(52,211,153,0.35) 0%, rgba(52,211,153,0.10) 54%, rgba(52,211,153,0) 74%)",
              }}
            />
          )}
          <svg
            className="h-full w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
            viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
          >
            <defs>
              <linearGradient
                id="zenStudyArc"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#FEF3C7" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient
                id="zenBreakArc"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#A7F3D0" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>

            {/* Translucent Obsidian Glass Dial Face */}
            <circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={120}
              fill="rgba(16, 11, 8, 0.56)"
              stroke={
                isRunning
                  ? "rgba(253, 230, 138, 0.42)"
                  : "rgba(253, 230, 138, 0.22)"
              }
              strokeWidth="1.2"
            />

            {/* 60 Precision Chronograph Tick Marks */}
            {TICK_INDICES.map((tick) => {
              const isMajor = tick % 5 === 0;
              const angle = (tick * 6 - 90) * (Math.PI / 180);
              const rOuter = 115;
              const rInner = isMajor ? 108 : 111.5;
              return (
                <line
                  key={tick}
                  x1={DIAL_CENTER + rInner * Math.cos(angle)}
                  y1={DIAL_CENTER + rInner * Math.sin(angle)}
                  x2={DIAL_CENTER + rOuter * Math.cos(angle)}
                  y2={DIAL_CENTER + rOuter * Math.sin(angle)}
                  stroke={
                    isMajor
                      ? "rgba(253, 230, 138, 0.65)"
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

            {/* Active Glowing Progress Arc */}
            <circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={DIAL_RADIUS}
              fill="none"
              stroke={isStudyPhase ? "url(#zenStudyArc)" : "url(#zenBreakArc)"}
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
                  r={8}
                  fill={
                    isStudyPhase
                      ? "rgba(245, 158, 11, 0.36)"
                      : "rgba(52, 211, 153, 0.36)"
                  }
                />
                <circle
                  cx={tipCoords.x}
                  cy={tipCoords.y}
                  r={3.8}
                  fill={isStudyPhase ? "#FEF3C7" : "#A7F3D0"}
                />
              </g>
            )}
          </svg>

          {/* Center Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold bg-black/45 border border-white/15 text-amber-100 mb-2">
              {isStudyPhase ? (
                <>
                  <Flame className="h-3 w-3 text-[#F59E0B]" />
                  Fokus
                </>
              ) : (
                <>
                  <Coffee className="h-3 w-3 text-emerald-400" />
                  Istirahat
                </>
              )}
            </span>

            <p className="text-[48px] sm:text-[54px] font-extrabold tracking-wider text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)] tabular-nums leading-none">
              {mm}:{ss}
            </p>

            <span className="text-[12.5px] font-semibold text-amber-200/90 tabular-nums mt-2.5">
              {Math.round(phaseProgress * 100)}% selesai
            </span>
          </div>
        </div>

        {/* Play / Pause & Reset Orbs */}
        <div className="flex items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => switchPomodoroMode(pomoMode)}
            className="h-12 w-12 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 text-stone-200 hover:text-amber-100 flex items-center justify-center transition-all active:scale-[0.93]"
            aria-label="Reset timer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleRunning}
            className="h-13 px-8 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 text-sm font-bold flex items-center gap-2 shadow-[0_0_32px_-4px_rgba(245,158,11,0.75)] transition-all active:scale-[0.95]"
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
            onClick={skipCurrentPhase}
            className="h-12 w-12 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 text-stone-200 hover:text-amber-100 flex items-center justify-center transition-all active:scale-[0.93]"
            aria-label={
              isStudyPhase
                ? "Selesaikan fase belajar lebih awal"
                : "Lewati istirahat & tuntaskan sesi"
            }
            title={
              isStudyPhase
                ? "Selesaikan fase fokus lebih awal"
                : "Lewati istirahat & tuntaskan sesi"
            }
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        {/* Subtle Motivation Whisper */}
        <p className="font-display italic text-sm sm:text-base text-amber-100/85 max-w-md drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          &ldquo;{motivationQuote.quote}&rdquo;
        </p>
      </div>

      {/* Bottom Dock: Cityscape Switcher + Ambient Sound Pills */}
      <div className="relative z-10 px-4 sm:px-6 pb-safe pt-2 space-y-2.5">
        <div className="max-w-lg mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
          {/* City Scene Selector */}
          <div className="inline-flex items-center gap-1 rounded-full bg-black/60 border border-white/15 p-1 max-w-full overflow-x-auto">
            {CITY_SCENE_META.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectScene(opt.id)}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-all active:scale-[0.96] ${
                  scene === opt.id
                    ? "bg-[#F59E0B] text-stone-950 font-bold"
                    : "text-stone-300 hover:text-amber-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Ambient Sound Quick Toggle */}
          <div className="inline-flex items-center gap-1 rounded-full bg-black/60 border border-white/15 p-1">
            <button
              type="button"
              onClick={toggleAmbientSound}
              className={`rounded-full px-3 py-1 text-[11.5px] font-semibold flex items-center gap-1.5 transition-all active:scale-[0.96] ${
                ambientPlaying
                  ? "bg-emerald-400/25 border border-emerald-400/50 text-emerald-200"
                  : "text-stone-300 hover:text-amber-100"
              }`}
            >
              <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                <span
                  className={`w-[2px] rounded-full ${
                    ambientPlaying
                      ? "h-2 bg-emerald-300 animate-pulse"
                      : "h-1 bg-stone-400"
                  }`}
                />
                <span
                  className={`w-[2px] rounded-full ${
                    ambientPlaying
                      ? "h-3 bg-emerald-300 animate-pulse [animation-delay:150ms]"
                      : "h-2 bg-stone-400"
                  }`}
                />
                <span
                  className={`w-[2px] rounded-full ${
                    ambientPlaying
                      ? "h-1.5 bg-emerald-300 animate-pulse [animation-delay:300ms]"
                      : "h-1 bg-stone-400"
                  }`}
                />
              </span>
              <span>{ambientPlaying ? "ON" : "Suara"}</span>
            </button>
            {AMBIENT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => changeAmbientPreset(p.id)}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  ambientPreset === p.id
                    ? "text-amber-200 font-semibold"
                    : "text-stone-400 hover:text-amber-100"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
