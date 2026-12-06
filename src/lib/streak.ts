import type { StudySession } from "@/types/database";
import { getTodayISO, getWeekStartISO } from "./format";

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
}

function addDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return getTodayISO(dt);
}

/**
 * Menghitung streak harian belajar (hari beruntun).
 * Jika belum belajar hari ini namun kemarin belajar, streak tetap hidup sampai akhir hari ini.
 */
export function calculateStudyStreak(
  sessions: Pick<StudySession, "session_date" | "duration_minutes">[],
  todayISO: string = getTodayISO()
): StreakResult {
  const activeDates = Array.from(
    new Set(
      sessions
        .filter((s) => s.duration_minutes > 0 && Boolean(s.session_date))
        .map((s) => s.session_date.slice(0, 10))
    )
  ).sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, studiedToday: false };
  }

  const dateSet = new Set(activeDates);
  const studiedToday = dateSet.has(todayISO);
  const yesterdayISO = addDays(todayISO, -1);

  // Hitung current streak
  let currentStreak = 0;
  let cursor = studiedToday ? todayISO : dateSet.has(yesterdayISO) ? yesterdayISO : "";

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Hitung longest streak sepanjang masa
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < activeDates.length; i += 1) {
    const expectedNext = addDays(activeDates[i - 1], 1);
    if (activeDates[i] === expectedNext) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  return { currentStreak, longestStreak, studiedToday };
}

export function calculateWeeklyStudyMinutes(
  sessions: Pick<StudySession, "session_date" | "duration_minutes">[],
  referenceDate: Date = new Date()
): number {
  const weekStart = getWeekStartISO(referenceDate);
  return sessions
    .filter((s) => s.session_date.slice(0, 10) >= weekStart)
    .reduce((sum, s) => sum + s.duration_minutes, 0);
}
