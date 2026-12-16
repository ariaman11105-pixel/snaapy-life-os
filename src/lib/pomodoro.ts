export type PomodoroMode = "santai" | "bantai" | "custom";
export type PomodoroPhase = "study" | "break";

export interface MissionItem {
  id: string;
  title: string;
  targetSessions: number;
  completedSessions: number;
  subjectId?: string;
  topicId?: string;
}

export interface CustomPomodoroConfig {
  studyMins: number;
  breakMins: number;
}

export const MISSIONS_STORAGE_KEY = "snaapy-study-missions-v1";
export const CUSTOM_POMO_STORAGE_KEY = "snaapy-study-custom-pomodoro-v1";
export const CHIME_MUTE_STORAGE_KEY = "snaapy-study-chime-muted-v1";
export const STUDY_REWARD_MODE_KEY = "snaapy-study-reward-mode-v1";
export const STUDY_REWARD_MODE_EVENT = "snaapy:reward-mode-updated";

export type StudyRewardMode = "missions" | "hours";

export const POMODORO_MODE_CONFIG: Record<
  Exclude<PomodoroMode, "custom">,
  { label: string; studyMins: number; breakMins: number; desc: string }
> = {
  santai: {
    label: "Mode Santai",
    studyMins: 25,
    breakMins: 5,
    desc: "25m Focus • 5m Break",
  },
  bantai: {
    label: "Mode Fokus",
    studyMins: 50,
    breakMins: 10,
    desc: "50m Focus • 10m Break",
  },
};

export function clampCustomPomodoro(input: {
  studyMins?: number;
  breakMins?: number;
}): CustomPomodoroConfig {
  const studyMins = Math.max(
    1,
    Math.min(180, Math.round(Number(input.studyMins) || 30))
  );
  const breakMins = Math.max(
    1,
    Math.min(60, Math.round(Number(input.breakMins) || 5))
  );
  return { studyMins, breakMins };
}

export function getActivePomodoroConfig(
  mode: PomodoroMode,
  custom: CustomPomodoroConfig
): { label: string; studyMins: number; breakMins: number } {
  if (mode === "custom") {
    return {
      label: "Mode Kustom",
      studyMins: custom.studyMins,
      breakMins: custom.breakMins,
    };
  }
  const preset = POMODORO_MODE_CONFIG[mode];
  return {
    label: preset.label,
    studyMins: preset.studyMins,
    breakMins: preset.breakMins,
  };
}

/**
 * Wall-clock anti-drift countdown calculator.
 * Computes exact remaining seconds from targetEndAtMs so background tab throttling
 * never causes timer drift.
 */
export function computeRemainingSeconds(
  targetEndAtMs: number,
  nowMs: number = Date.now()
): number {
  const diffMs = targetEndAtMs - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / 1000);
}

export function formatTimerMMSS(totalSeconds: number): {
  mm: string;
  ss: string;
  formatted: string;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return { mm, ss, formatted: `${mm}:${ss}` };
}

/**
 * Menghitung menit belajar nyata yang benar-benar sudah dijalani saat pengguna
 * menyelesaikan fase belajar lebih awal (task-based jujur).
 * Jika kurang dari 60 detik, mengembalikan 0 agar tidak mencatat menit fiktif.
 */
export function computeElapsedStudyMinutes(
  configuredStudyMins: number,
  secondsLeft: number
): number {
  const totalSec = Math.max(60, Math.round(configuredStudyMins) * 60);
  const clampedLeft = Math.max(0, Math.min(totalSec, Math.floor(secondsLeft)));
  const elapsedSec = totalSec - clampedLeft;
  if (elapsedSec < 60) return 0;
  return Math.max(1, Math.round(elapsedSec / 60));
}

export function isMissionCompleted(
  mission: Pick<MissionItem, "completedSessions" | "targetSessions"> | undefined
): boolean {
  if (!mission) return false;
  return mission.completedSessions >= Math.max(1, mission.targetSessions);
}

export function findNextUnfinishedMissionId(
  missions: MissionItem[],
  excludeId?: string
): string {
  const found = missions.find(
    (m) => m.id !== excludeId && !isMissionCompleted(m)
  );
  return found?.id ?? "";
}
