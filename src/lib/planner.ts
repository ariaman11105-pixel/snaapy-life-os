export type TimeBlockCategory = "study" | "personal";

export interface TimeBlockItem {
  id: string;
  hour: number; // 4..23 (04:00 - 23:00)
  title: string;
  category: TimeBlockCategory;
  completed: boolean;
}

export const SCHEDULE_START_HOUR = 4;
export const SCHEDULE_END_HOUR = 23;

export const TIME_BLOCK_HOURS: number[] = Array.from(
  { length: SCHEDULE_END_HOUR - SCHEDULE_START_HOUR + 1 },
  (_, index) => index + SCHEDULE_START_HOUR
);

export const MAX_DAILY_TOP_3 = 3;
export const MAX_DAILY_ROUTINES = 5;

export function getTimeBlocksStorageKey(dateISO: string): string {
  return `snaapy_time_blocks_${dateISO}`;
}

export function loadTimeBlocks(dateISO: string): TimeBlockItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getTimeBlocksStorageKey(dateISO));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTimeBlocks(dateISO: string, blocks: TimeBlockItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      getTimeBlocksStorageKey(dateISO),
      JSON.stringify(blocks)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function formatHourSlot(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function formatRemainingHM(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}j`;
  return `${h}j ${String(m).padStart(2, "0")}m`;
}

export interface ActiveDayStatus {
  currentHour: number;
  currentMinute: number;
  clockLabel: string;
  remainingScheduleMinutes: number;
  remainingDayMinutes: number;
  scheduleProgressPct: number;
  isWithinSchedule: boolean;
}

export function getActiveDayStatus(now: Date = new Date()): ActiveDayStatus {
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTotalMinutes = currentHour * 60 + currentMinute;

  const scheduleStart = SCHEDULE_START_HOUR * 60; // 04:00
  const scheduleEnd = SCHEDULE_END_HOUR * 60; // 23:00
  const dayEnd = 24 * 60; // 24:00

  const remainingScheduleMinutes = Math.max(0, scheduleEnd - currentTotalMinutes);
  const remainingDayMinutes = Math.max(0, dayEnd - currentTotalMinutes);
  const scheduleProgressPct = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        ((currentTotalMinutes - scheduleStart) / (scheduleEnd - scheduleStart)) *
          100
      )
    )
  );

  const clockLabel = `${String(currentHour).padStart(2, "0")}:${String(
    currentMinute
  ).padStart(2, "0")}`;

  return {
    currentHour,
    currentMinute,
    clockLabel,
    remainingScheduleMinutes,
    remainingDayMinutes,
    scheduleProgressPct,
    isWithinSchedule:
      currentHour >= SCHEDULE_START_HOUR && currentHour <= SCHEDULE_END_HOUR,
  };
}
