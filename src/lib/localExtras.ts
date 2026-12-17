import type {
  LifeOSDataBundle,
  LifeOSLocalExtras,
  MotivationQuoteConfig,
  QuickNoteItem,
  SubjectMeta,
} from "@/types/database";
import {
  CHIME_MUTE_STORAGE_KEY,
  CUSTOM_POMO_STORAGE_KEY,
  MISSIONS_STORAGE_KEY,
  STUDY_REWARD_MODE_EVENT,
  STUDY_REWARD_MODE_KEY,
  clampCustomPomodoro,
  type MissionItem,
} from "@/lib/pomodoro";
import { getTimeBlocksStorageKey, type TimeBlockItem } from "@/lib/planner";
import { isValidAvatarSrc } from "@/lib/avatar";
import {
  CITY_SCENE_CHANGED_EVENT,
  CITY_SCENE_STORAGE_KEY,
} from "@/lib/cityScene";

export const SUBJECT_META_STORAGE_KEY = "snaapy-study-subject-meta-v1";
export const SUBJECT_META_UPDATED_EVENT = "snaapy:subject-meta-updated";
export const DAILY_GOAL_STORAGE_KEY = "snaapy-study-daily-goal-hours";
export const DAILY_GOAL_UPDATED_EVENT = "snaapy:daily-goal-updated";
export const SELF_REWARD_STORAGE_KEY = "snaapy-study-self-reward-v1";
export const PRIVACY_HIDE_BALANCES_KEY = "snaapy-privacy-hide-balances";
export const KRAKOW_IMG_STORAGE_KEY = "snaapy-study-motivation-img";
export const PROFILE_NAME_STORAGE_KEY = "snaapy-profile-name-v1";
export const PROFILE_AVATAR_STORAGE_KEY = "snaapy-profile-avatar-v1";
export const MOTIVATION_QUOTE_STORAGE_KEY = "snaapy-motivation-quote-v1";
export const QUICK_NOTES_STORAGE_KEY = "snaapy-quick-notes-v1";
export const TIME_BLOCK_PREFIX = "snaapy_time_blocks_";

export const DEFAULT_MOTIVATION_QUOTE: MotivationQuoteConfig = {
  quote: "Taking Responsibility for Your Journey",
  subtitle: "Motivasi • Krakow, Polandia",
};

export interface StorageLike {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function collectLocalExtras(
  overrides?: {
    cycleStartDay?: number;
    monthlySavingsTarget?: number;
    displayName?: string | null;
    avatarDataUrl?: string | null;
    motivationQuote?: MotivationQuoteConfig;
  },
  storage: StorageLike | null = getDefaultStorage()
): LifeOSLocalExtras {
  const extras: LifeOSLocalExtras = {};

  if (typeof overrides?.cycleStartDay === "number") {
    extras.cycleStartDay = overrides.cycleStartDay;
  }
  if (typeof overrides?.monthlySavingsTarget === "number") {
    extras.monthlySavingsTarget = overrides.monthlySavingsTarget;
  }
  if (typeof overrides?.displayName === "string" && overrides.displayName.trim()) {
    extras.displayName = overrides.displayName.trim();
  }
  if (isValidAvatarSrc(overrides?.avatarDataUrl)) {
    extras.avatarDataUrl = overrides.avatarDataUrl.trim();
  }
  if (overrides?.motivationQuote?.quote?.trim()) {
    extras.motivationQuote = {
      quote: overrides.motivationQuote.quote.trim(),
      subtitle:
        overrides.motivationQuote.subtitle?.trim() ||
        DEFAULT_MOTIVATION_QUOTE.subtitle,
    };
  }

  if (!storage) return extras;

  try {
    if (!extras.displayName) {
      const nameRaw = storage.getItem(PROFILE_NAME_STORAGE_KEY);
      if (nameRaw && nameRaw.trim()) extras.displayName = nameRaw.trim();
    }

    if (!extras.avatarDataUrl) {
      const avatarRaw = storage.getItem(PROFILE_AVATAR_STORAGE_KEY);
      if (isValidAvatarSrc(avatarRaw)) {
        extras.avatarDataUrl = avatarRaw.trim();
      }
    }

    if (!extras.motivationQuote) {
      const quoteRaw = storage.getItem(MOTIVATION_QUOTE_STORAGE_KEY);
      if (quoteRaw) {
        const parsed = JSON.parse(quoteRaw) as Partial<MotivationQuoteConfig>;
        if (parsed?.quote?.trim()) {
          extras.motivationQuote = {
            quote: parsed.quote.trim(),
            subtitle: parsed.subtitle?.trim() || DEFAULT_MOTIVATION_QUOTE.subtitle,
          };
        }
      }
    }

    const notesRaw = storage.getItem(QUICK_NOTES_STORAGE_KEY);
    if (notesRaw) {
      const parsed = JSON.parse(notesRaw) as QuickNoteItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        extras.quickNotes = parsed;
      }
    }

    const missionsRaw = storage.getItem(MISSIONS_STORAGE_KEY);
    if (missionsRaw) {
      const parsed = JSON.parse(missionsRaw) as MissionItem[];
      if (Array.isArray(parsed)) extras.missions = parsed;
    }

    const metaRaw = storage.getItem(SUBJECT_META_STORAGE_KEY);
    if (metaRaw) {
      const parsed = JSON.parse(metaRaw) as Record<string, SubjectMeta>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        extras.subjectMetaMap = parsed;
      }
    }

    const goalRaw = storage.getItem(DAILY_GOAL_STORAGE_KEY);
    if (goalRaw) {
      const parsed = Number(goalRaw);
      if (Number.isFinite(parsed) && parsed >= 0.5) {
        extras.dailyGoalHours = parsed;
      }
    }

    const rewardModeRaw = storage.getItem(STUDY_REWARD_MODE_KEY);
    if (rewardModeRaw === "missions" || rewardModeRaw === "hours") {
      extras.rewardMode = rewardModeRaw;
    }

    const selfRewardRaw = storage.getItem(SELF_REWARD_STORAGE_KEY);
    if (selfRewardRaw && selfRewardRaw.trim()) {
      extras.selfRewardTitle = selfRewardRaw.trim();
    }

    const citySceneRaw = storage.getItem(CITY_SCENE_STORAGE_KEY);
    if (
      citySceneRaw === "auto" ||
      citySceneRaw === "night" ||
      citySceneRaw === "avenue" ||
      citySceneRaw === "sunset" ||
      citySceneRaw === "krakow"
    ) {
      extras.cityScene = citySceneRaw;
    }

    const customRaw = storage.getItem(CUSTOM_POMO_STORAGE_KEY);
    if (customRaw) {
      const parsed = JSON.parse(customRaw) as {
        studyMins?: number;
        breakMins?: number;
      };
      if (parsed && typeof parsed === "object") {
        extras.customPomodoro = clampCustomPomodoro(parsed);
      }
    }

    const muteRaw = storage.getItem(CHIME_MUTE_STORAGE_KEY);
    if (muteRaw === "true" || muteRaw === "false") {
      extras.chimeMuted = muteRaw === "true";
    }

    const timeBlocksByDate: Record<string, TimeBlockItem[]> = {};
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(TIME_BLOCK_PREFIX)) continue;
      const dateISO = key.slice(TIME_BLOCK_PREFIX.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const blocks = JSON.parse(raw) as TimeBlockItem[];
        if (Array.isArray(blocks) && blocks.length > 0) {
          timeBlocksByDate[dateISO] = blocks;
        }
      } catch {
        // Abaikan entri rusak
      }
    }
    if (Object.keys(timeBlocksByDate).length > 0) {
      extras.timeBlocksByDate = timeBlocksByDate;
    }
  } catch {
    // Abaikan error penyimpanan
  }

  return extras;
}

export function restoreLocalExtras(
  extras: LifeOSLocalExtras | undefined,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!extras || !storage) return;

  try {
    if (typeof extras.displayName === "string" && extras.displayName.trim()) {
      storage.setItem(PROFILE_NAME_STORAGE_KEY, extras.displayName.trim());
    }
    if (isValidAvatarSrc(extras.avatarDataUrl)) {
      storage.setItem(PROFILE_AVATAR_STORAGE_KEY, extras.avatarDataUrl.trim());
    }
    if (extras.motivationQuote?.quote?.trim()) {
      storage.setItem(
        MOTIVATION_QUOTE_STORAGE_KEY,
        JSON.stringify({
          quote: extras.motivationQuote.quote.trim(),
          subtitle:
            extras.motivationQuote.subtitle?.trim() ||
            DEFAULT_MOTIVATION_QUOTE.subtitle,
        })
      );
    }
    if (Array.isArray(extras.quickNotes)) {
      storage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(extras.quickNotes));
    }
    if (Array.isArray(extras.missions)) {
      storage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(extras.missions));
    }
    if (
      extras.subjectMetaMap &&
      typeof extras.subjectMetaMap === "object" &&
      !Array.isArray(extras.subjectMetaMap)
    ) {
      storage.setItem(
        SUBJECT_META_STORAGE_KEY,
        JSON.stringify(extras.subjectMetaMap)
      );
    }
    if (
      typeof extras.dailyGoalHours === "number" &&
      Number.isFinite(extras.dailyGoalHours) &&
      extras.dailyGoalHours >= 0.5
    ) {
      storage.setItem(DAILY_GOAL_STORAGE_KEY, String(extras.dailyGoalHours));
    }
    if (extras.rewardMode === "missions" || extras.rewardMode === "hours") {
      storage.setItem(STUDY_REWARD_MODE_KEY, extras.rewardMode);
    }
    if (
      typeof extras.selfRewardTitle === "string" &&
      extras.selfRewardTitle.trim()
    ) {
      storage.setItem(SELF_REWARD_STORAGE_KEY, extras.selfRewardTitle.trim());
    }
    if (
      extras.cityScene === "auto" ||
      extras.cityScene === "night" ||
      extras.cityScene === "avenue" ||
      extras.cityScene === "sunset" ||
      extras.cityScene === "krakow"
    ) {
      storage.setItem(CITY_SCENE_STORAGE_KEY, extras.cityScene);
    }
    if (extras.customPomodoro && typeof extras.customPomodoro === "object") {
      const clamped = clampCustomPomodoro(extras.customPomodoro);
      storage.setItem(CUSTOM_POMO_STORAGE_KEY, JSON.stringify(clamped));
    }
    if (typeof extras.chimeMuted === "boolean") {
      storage.setItem(CHIME_MUTE_STORAGE_KEY, String(extras.chimeMuted));
    }
    if (
      extras.timeBlocksByDate &&
      typeof extras.timeBlocksByDate === "object" &&
      !Array.isArray(extras.timeBlocksByDate)
    ) {
      for (const [dateISO, blocks] of Object.entries(extras.timeBlocksByDate)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateISO) && Array.isArray(blocks)) {
          storage.setItem(getTimeBlocksStorageKey(dateISO), JSON.stringify(blocks));
        }
      }
    }
  } catch {
    // Abaikan error penyimpanan
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("snaapy:extras-restored"));
    window.dispatchEvent(new Event(STUDY_REWARD_MODE_EVENT));
    window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
    window.dispatchEvent(new Event(SUBJECT_META_UPDATED_EVENT));
  }
}

export function clampTargetSessions(value: unknown, fallback = 2): number {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;
  if (!Number.isFinite(num) || num <= 0) {
    return Math.max(1, Math.min(20, Math.round(fallback) || 2));
  }
  return Math.max(1, Math.min(20, Math.round(num)));
}

export function loadSubjectMetaMap(
  storage: StorageLike | null = getDefaultStorage()
): Record<string, SubjectMeta> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(SUBJECT_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SubjectMeta>;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Abaikan error parsing
  }
  return {};
}

export function saveSubjectMetaMap(
  map: Record<string, SubjectMeta>,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (storage) {
    try {
      storage.setItem(SUBJECT_META_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Abaikan jika storage penuh
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SUBJECT_META_UPDATED_EVENT));
  }
}

export function resolveSubjectMeta(
  map: Record<string, SubjectMeta>,
  subject: { id: string; name: string }
): SubjectMeta {
  const byId = map[subject.id];
  const byName = map[subject.name.trim().toLowerCase()];
  if (byId && byName) {
    return {
      priority: byId.priority ?? byName.priority ?? "medium",
      deadline: byId.deadline || byName.deadline || "",
      targetSessions: byId.targetSessions ?? byName.targetSessions,
      topicSessions: {
        ...(byName.topicSessions ?? {}),
        ...(byId.topicSessions ?? {}),
      },
    };
  }
  const found = byId ?? byName;
  return {
    priority: found?.priority ?? "medium",
    deadline: found?.deadline ?? "",
    targetSessions: found?.targetSessions,
    topicSessions: found?.topicSessions,
  };
}

export function getSubjectTargetSessions(
  map: Record<string, SubjectMeta>,
  subject: { id: string; name: string }
): number {
  const meta = resolveSubjectMeta(map, subject);
  return clampTargetSessions(meta.targetSessions, 2);
}

export function getTopicTargetSessions(
  map: Record<string, SubjectMeta>,
  subject: { id: string; name: string },
  topic: { id: string; title: string }
): number {
  const meta = resolveSubjectMeta(map, subject);
  const normalizedTitle = topic.title.trim().toLowerCase();
  const raw =
    meta.topicSessions?.[topic.id] ?? meta.topicSessions?.[normalizedTitle];
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 1) {
    return clampTargetSessions(raw, 2);
  }
  return clampTargetSessions(meta.targetSessions, 2);
}

export function isValidBackupBundle(
  incoming: unknown
): incoming is Partial<LifeOSDataBundle> {
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    return false;
  }
  const obj = incoming as Partial<LifeOSDataBundle>;
  return (
    Array.isArray(obj.transactions) ||
    Array.isArray(obj.wallets) ||
    Array.isArray(obj.studySubjects) ||
    Array.isArray(obj.tasks) ||
    Array.isArray(obj.routines) ||
    Boolean(obj.extras && typeof obj.extras === "object")
  );
}
