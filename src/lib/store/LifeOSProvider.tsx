"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getTodayISO, getWeekStartISO } from "@/lib/format";
import {
  DAILY_GOAL_STORAGE_KEY,
  DAILY_GOAL_UPDATED_EVENT,
  DEFAULT_MOTIVATION_QUOTE,
  MOTIVATION_QUOTE_STORAGE_KEY,
  PRIVACY_HIDE_BALANCES_KEY,
  PROFILE_AVATAR_STORAGE_KEY,
  PROFILE_NAME_STORAGE_KEY,
  QUICK_NOTES_STORAGE_KEY,
  SELF_REWARD_STORAGE_KEY,
  SUBJECT_META_STORAGE_KEY,
  TIME_BLOCK_PREFIX,
  collectLocalExtras,
  isValidBackupBundle,
  restoreLocalExtras,
} from "@/lib/localExtras";
import { isValidAvatarSrc } from "@/lib/avatar";
import { getTimeBlocksStorageKey, type TimeBlockItem } from "@/lib/planner";
import {
  MISSIONS_STORAGE_KEY,
  STUDY_REWARD_MODE_EVENT,
  STUDY_REWARD_MODE_KEY,
  type MissionItem,
  type StudyRewardMode,
} from "@/lib/pomodoro";
import {
  CITY_SCENE_CHANGED_EVENT,
  CITY_SCENE_STORAGE_KEY,
  type CitySceneId,
} from "@/lib/cityScene";
import {
  isValidTelegramChatId,
  normalizeTimezone,
  type SupportedTimezone,
} from "@/lib/telegram";
import { useToast } from "@/components/ui/ToastProvider";
import {
  createLocalPreviewSeed,
  DEFAULT_STARTER_CATEGORIES,
  DEFAULT_STARTER_WALLETS,
} from "./seed";
import type {
  FinanceCategory,
  FinanceType,
  LifeOSDataBundle,
  MotivationQuoteConfig,
  QuickNoteItem,
  Routine,
  RoutineLog,
  StudyCategory,
  StudySession,
  StudySubject,
  StudyTopic,
  SubjectMeta,
  Task,
  TaskPriority,
  Transaction,
  Wallet,
  WalletType,
  WeeklyReview,
} from "@/types/database";

const LOCAL_STORAGE_KEY = "personal-life-os-preview-v1";
const CYCLE_DAY_STORAGE_KEY = "personal-life-os-cycle-day";
const SAVINGS_TARGET_STORAGE_KEY = "personal-life-os-savings-target";
const TELEGRAM_SETTINGS_STORAGE_KEY = "snaapy-telegram-settings-v1";

export type DashboardTab = "home" | "study" | "finance" | "planner" | "settings";

export const TAB_TO_PATH: Record<DashboardTab, string> = {
  home: "/",
  study: "/study",
  finance: "/finance",
  planner: "/planner",
  settings: "/settings",
};

export function pathToTab(pathname: string): DashboardTab {
  if (pathname.startsWith("/study")) return "study";
  if (pathname.startsWith("/finance")) return "finance";
  if (pathname.startsWith("/planner")) return "planner";
  if (pathname.startsWith("/settings")) return "settings";
  return "home";
}

function clampCycleDay(day: number): number {
  if (!Number.isFinite(day)) return 1;
  return Math.max(1, Math.min(28, Math.round(day)));
}

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface LifeOSContextValue {
  mode: "supabase" | "local-preview";
  loading: boolean;
  userEmail: string | null;
  userDisplayName: string | null;
  userAvatar: string | null;
  motivationQuote: MotivationQuoteConfig;
  activeTab: DashboardTab;
  navigateTab: (tab: DashboardTab) => void;
  quickExpenseOpen: boolean;
  setQuickExpenseOpen: (open: boolean) => void;
  hideBalances: boolean;
  toggleHideBalances: () => void;
  cycleStartDay: number;
  setCycleStartDay: (day: number) => Promise<void>;
  monthlySavingsTarget: number;
  setMonthlySavingsTarget: (target: number) => Promise<void>;
  telegramChatId: string;
  telegramEnabled: boolean;
  userTimezone: SupportedTimezone;
  saveTelegramSettings: (input: {
    chatId: string;
    enabled: boolean;
    timezone: SupportedTimezone;
  }) => Promise<{ ok: boolean; error?: string }>;

  studySubjects: StudySubject[];
  studyTopics: StudyTopic[];
  studySessions: StudySession[];
  weeklyReviews: WeeklyReview[];
  wallets: Wallet[];
  financeCategories: FinanceCategory[];
  transactions: Transaction[];
  tasks: Task[];
  routines: Routine[];
  routineLogs: RoutineLog[];

  // Finance Actions
  addTransaction: (input: {
    type: FinanceType;
    amount: number;
    wallet_id: string;
    category_id: string | null;
    note: string;
    transaction_date?: string;
  }) => Promise<boolean>;
  deleteTransaction: (id: string) => Promise<void>;
  addTransfer: (input: {
    from_wallet_id: string;
    to_wallet_id: string;
    amount: number;
    note?: string;
    transaction_date?: string;
  }) => Promise<boolean>;
  addWallet: (input: {
    name: string;
    type: WalletType;
    initial_balance: number;
    color: string;
  }) => Promise<boolean>;
  updateWalletBalance: (walletId: string, initialBalance: number) => Promise<void>;
  updateCategoryBudget: (categoryId: string, monthlyBudget: number) => Promise<void>;

  // Study Actions
  addStudySubject: (input: {
    name: string;
    category: StudyCategory;
    target_minutes_weekly: number;
    color: string;
  }) => Promise<boolean>;
  deleteStudySubject: (id: string) => Promise<void>;
  addStudyTopic: (subjectId: string, title: string) => Promise<boolean>;
  toggleStudyTopic: (topicId: string) => Promise<void>;
  deleteStudyTopic: (topicId: string) => Promise<void>;
  addStudySession: (input: {
    subject_id: string;
    duration_minutes: number;
    session_date?: string;
    notes?: string;
    mood_rating?: number;
  }) => Promise<boolean>;

  // Planner Actions
  addTask: (input: {
    title: string;
    priority: TaskPriority;
    due_date?: string | null;
    is_weekly_goal?: boolean;
  }) => Promise<boolean>;
  toggleTask: (taskId: string) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  addRoutine: (input: { title: string; time_slot: string }) => Promise<boolean>;
  deleteRoutine: (routineId: string) => Promise<void>;
  toggleRoutineToday: (routineId: string, dateISO?: string) => Promise<void>;
  saveWeeklyReview: (input: {
    week_start_date: string;
    wins: string;
    blockers: string;
    next_focus: string;
    rating: number;
  }) => Promise<boolean>;
  deleteWeeklyReview: (reviewId: string) => Promise<void>;

  // Profile & System Actions
  updateUserProfile: (input: {
    displayName?: string;
    motivationQuote?: MotivationQuoteConfig;
  }) => Promise<boolean>;
  updateUserAvatar: (avatarDataUrl: string | null) => void;
  syncCloudPreferences: (patch: {
    avatar_data_url?: string | null;
    quick_notes?: QuickNoteItem[];
    time_blocks_date?: { dateISO: string; items: TimeBlockItem[] };
    study_missions?: MissionItem[];
    daily_goal_hours?: number;
    study_reward_mode?: StudyRewardMode;
    study_self_reward?: string;
    city_scene?: CitySceneId;
    subject_meta_map?: Record<string, SubjectMeta>;
  }) => Promise<void>;
  forceCloudSync: () => Promise<{ ok: boolean; message: string }>;
  updateUserPassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  getExportBundle: () => LifeOSDataBundle;
  restoreLocalPreviewBundle: (bundle: Partial<LifeOSDataBundle>) => boolean;
  resetLocalPreviewData: () => void;
  signOut: () => Promise<void>;
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null);

export function LifeOSProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const initialPathname = usePathname();
  const { toast } = useToast();
  const configured = isSupabaseConfigured();
  const mode: "supabase" | "local-preview" = configured ? "supabase" : "local-preview";

  const [activeTab, setActiveTab] = useState<DashboardTab>(() =>
    pathToTab(initialPathname || "/")
  );
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string>("local-preview-user");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userDisplayName, setUserDisplayName] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [motivationQuote, setMotivationQuote] = useState<MotivationQuoteConfig>(
    DEFAULT_MOTIVATION_QUOTE
  );
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [hideBalances, setHideBalances] = useState(false);
  const [cycleStartDay, setCycleStartDayState] = useState<number>(1);
  const [monthlySavingsTarget, setMonthlySavingsTargetState] = useState<number>(500000);
  const [telegramChatId, setTelegramChatId] = useState<string>("");
  const [telegramEnabled, setTelegramEnabled] = useState<boolean>(false);
  const [userTimezone, setUserTimezone] = useState<SupportedTimezone>("Asia/Jakarta");

  // Navigasi tab 0ms (tanpa server compile ulang / tanpa loading antar menu!)
  const navigateTab = useCallback((tab: DashboardTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const nextPath = TAB_TO_PATH[tab];
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ tab }, "", nextPath);
      }
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, []);

  useEffect(() => {
    function handlePopState() {
      setActiveTab(pathToTab(window.location.pathname));
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const resolveActiveUserId = useCallback(
    async (
      supabase: NonNullable<ReturnType<typeof createSupabaseBrowserClient>>
    ): Promise<string | null> => {
      if (userId && userId !== "local-preview-user") return userId;
      const { data } = await supabase.auth.getUser();
      if (data.user?.id) {
        setUserId(data.user.id);
        setUserEmail(data.user.email ?? null);
        return data.user.id;
      }
      return null;
    },
    [userId]
  );

  useEffect(() => {
    const loadProfileExtras = () => {
      try {
        const saved = localStorage.getItem(CYCLE_DAY_STORAGE_KEY);
        if (saved) {
          setCycleStartDayState(clampCycleDay(Number(saved)));
        }
        const savedTarget = localStorage.getItem(SAVINGS_TARGET_STORAGE_KEY);
        if (savedTarget) {
          setMonthlySavingsTargetState(Math.max(0, Number(savedTarget) || 0));
        }
        const savedName = localStorage.getItem(PROFILE_NAME_STORAGE_KEY);
        if (savedName && savedName.trim()) {
          setUserDisplayName(savedName.trim());
        }
        const savedAvatar = localStorage.getItem(PROFILE_AVATAR_STORAGE_KEY);
        if (isValidAvatarSrc(savedAvatar)) {
          setUserAvatar(savedAvatar.trim());
        }
        const savedPrivacy = localStorage.getItem(PRIVACY_HIDE_BALANCES_KEY);
        if (savedPrivacy === "true" || savedPrivacy === "false") {
          setHideBalances(savedPrivacy === "true");
        }
        const savedQuote = localStorage.getItem(MOTIVATION_QUOTE_STORAGE_KEY);
        if (savedQuote) {
          const parsed = JSON.parse(savedQuote) as Partial<MotivationQuoteConfig>;
          if (parsed?.quote?.trim()) {
            setMotivationQuote({
              quote: parsed.quote.trim(),
              subtitle:
                parsed.subtitle?.trim() || DEFAULT_MOTIVATION_QUOTE.subtitle,
            });
          }
        }
        const savedTelegram = localStorage.getItem(TELEGRAM_SETTINGS_STORAGE_KEY);
        if (savedTelegram) {
          const parsed = JSON.parse(savedTelegram) as {
            chatId?: string;
            enabled?: boolean;
            timezone?: string;
          };
          if (typeof parsed.chatId === "string") {
            setTelegramChatId(parsed.chatId.trim());
          }
          if (typeof parsed.enabled === "boolean") {
            setTelegramEnabled(parsed.enabled);
          }
          if (parsed.timezone) {
            setUserTimezone(normalizeTimezone(parsed.timezone));
          }
        }
      } catch {
        // Abaikan jika storage tidak tersedia
      }
    };

    loadProfileExtras();
    window.addEventListener("snaapy:extras-restored", loadProfileExtras);
    return () =>
      window.removeEventListener("snaapy:extras-restored", loadProfileExtras);
  }, []);

  const [studySubjects, setStudySubjects] = useState<StudySubject[]>([]);
  const [studyTopics, setStudyTopics] = useState<StudyTopic[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [weeklyReviews, setWeeklyReviews] = useState<WeeklyReview[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [financeCategories, setFinanceCategories] = useState<FinanceCategory[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [routineLogs, setRoutineLogs] = useState<RoutineLog[]>([]);

  const applyBundle = useCallback((bundle: LifeOSDataBundle) => {
    setStudySubjects(bundle.studySubjects ?? []);
    setStudyTopics(bundle.studyTopics ?? []);
    setStudySessions(bundle.studySessions ?? []);
    setWeeklyReviews(bundle.weeklyReviews ?? []);
    setWallets(bundle.wallets ?? []);
    setFinanceCategories(bundle.financeCategories ?? []);
    setTransactions(bundle.transactions ?? []);
    setTasks(bundle.tasks ?? []);
    setRoutines(bundle.routines ?? []);
    setRoutineLogs(bundle.routineLogs ?? []);
  }, []);

  // Simpan otomatis ke localStorage saat mode preview lokal
  useEffect(() => {
    if (mode !== "local-preview" || loading) return;
    const bundle: LifeOSDataBundle = {
      version: "1.0.0",
      exportedAt: new Date().toISOString(),
      mode: "local-preview",
      studySubjects,
      studyTopics,
      studySessions,
      weeklyReviews,
      wallets,
      financeCategories,
      transactions,
      tasks,
      routines,
      routineLogs,
    };
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      // Abaikan jika storage penuh
    }
  }, [
    mode,
    loading,
    studySubjects,
    studyTopics,
    studySessions,
    weeklyReviews,
    wallets,
    financeCategories,
    transactions,
    tasks,
    routines,
    routineLogs,
  ]);

  // Muat data awal (Supabase atau Local Preview)
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (mode === "local-preview") {
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as LifeOSDataBundle;
            if (active) applyBundle(parsed);
          } else {
            const seed = createLocalPreviewSeed();
            if (active) applyBundle(seed);
          }
        } catch {
          if (active) applyBundle(createLocalPreviewSeed());
        } finally {
          if (active) setLoading(false);
        }
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        if (active) setLoading(false);
        return;
      }

      // Verifikasi server penuh (getUser + Single-User Lock ALLOWED_USER_EMAIL) 1x saat aplikasi dibuka
      const verifyRes = await fetch("/api/auth/verify", { cache: "no-store" });
      if (!verifyRes.ok) {
        await supabase.auth.signOut();
        if (active) {
          setLoading(false);
          const payload = await verifyRes.json().catch(() => ({}));
          router.replace(
            payload?.reason === "unauthorized_email"
              ? "/login?error=unauthorized_email"
              : "/login"
          );
        }
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        if (active) {
          setLoading(false);
          router.replace("/login");
        }
        return;
      }

      if (active) {
        setUserId(user.id);
        setUserEmail(user.email ?? null);
        const rawName = user.user_metadata?.full_name;
        if (typeof rawName === "string" && rawName.trim()) {
          setUserDisplayName(rawName.trim());
          try {
            localStorage.setItem(PROFILE_NAME_STORAGE_KEY, rawName.trim());
          } catch {
            // Abaikan
          }
        }
        const remoteAvatar = user.user_metadata?.avatar_url;
        if (
          typeof remoteAvatar === "string" &&
          /^https?:\/\//i.test(remoteAvatar) &&
          isValidAvatarSrc(remoteAvatar)
        ) {
          setUserAvatar((prev) => prev ?? remoteAvatar.trim());
        }
        const rawQuote = user.user_metadata?.motivation_quote;
        const rawSubtitle = user.user_metadata?.motivation_subtitle;
        if (typeof rawQuote === "string" && rawQuote.trim()) {
          const nextQuote: MotivationQuoteConfig = {
            quote: rawQuote.trim(),
            subtitle:
              typeof rawSubtitle === "string" && rawSubtitle.trim()
                ? rawSubtitle.trim()
                : DEFAULT_MOTIVATION_QUOTE.subtitle,
          };
          setMotivationQuote(nextQuote);
          try {
            localStorage.setItem(
              MOTIVATION_QUOTE_STORAGE_KEY,
              JSON.stringify(nextQuote)
            );
          } catch {
            // Abaikan
          }
        }
        const remoteCycleDay = Number(user.user_metadata?.finance_cycle_day);
        if (Number.isFinite(remoteCycleDay) && remoteCycleDay >= 1 && remoteCycleDay <= 28) {
          const safeDay = clampCycleDay(remoteCycleDay);
          setCycleStartDayState(safeDay);
          try {
            localStorage.setItem(CYCLE_DAY_STORAGE_KEY, String(safeDay));
          } catch {
            // Abaikan
          }
        }
        const remoteSavingsTarget = Number(user.user_metadata?.monthly_savings_target);
        if (Number.isFinite(remoteSavingsTarget) && remoteSavingsTarget >= 0) {
          setMonthlySavingsTargetState(Math.round(remoteSavingsTarget));
          try {
            localStorage.setItem(
              SAVINGS_TARGET_STORAGE_KEY,
              String(Math.round(remoteSavingsTarget))
            );
          } catch {
            // Abaikan
          }
        }
        try {
          const remoteRewardMode = user.user_metadata?.study_reward_mode;
          if (remoteRewardMode === "missions" || remoteRewardMode === "hours") {
            localStorage.setItem(STUDY_REWARD_MODE_KEY, remoteRewardMode);
          }
          const remoteSelfReward = user.user_metadata?.study_self_reward;
          if (typeof remoteSelfReward === "string" && remoteSelfReward.trim()) {
            localStorage.setItem(SELF_REWARD_STORAGE_KEY, remoteSelfReward.trim());
          }
          const remoteCityScene = user.user_metadata?.city_scene;
          if (
            remoteCityScene === "auto" ||
            remoteCityScene === "night" ||
            remoteCityScene === "avenue" ||
            remoteCityScene === "sunset" ||
            remoteCityScene === "krakow"
          ) {
            localStorage.setItem(CITY_SCENE_STORAGE_KEY, remoteCityScene);
          }
          const remoteSubMeta = user.user_metadata?.subject_meta_map;
          if (
            remoteSubMeta &&
            typeof remoteSubMeta === "object" &&
            !Array.isArray(remoteSubMeta)
          ) {
            localStorage.setItem(
              SUBJECT_META_STORAGE_KEY,
              JSON.stringify(remoteSubMeta)
            );
          }
        } catch {
          // Abaikan
        }
      }

      const [
        subjectsRes,
        topicsRes,
        sessionsRes,
        reviewsRes,
        walletsRes,
        categoriesRes,
        transactionsRes,
        tasksRes,
        routinesRes,
        routineLogsRes,
        prefsRes,
      ] = await Promise.all([
        supabase.from("study_subjects").select("*").order("created_at", { ascending: false }),
        supabase.from("study_topics").select("*").order("sort_order", { ascending: true }),
        supabase.from("study_sessions").select("*").order("session_date", { ascending: false }),
        supabase.from("weekly_reviews").select("*").order("week_start_date", { ascending: false }),
        supabase.from("wallets").select("*").order("created_at", { ascending: true }),
        supabase.from("finance_categories").select("*").order("created_at", { ascending: true }),
        supabase.from("transactions").select("*").order("transaction_date", { ascending: false }),
        supabase.from("tasks").select("*").order("created_at", { ascending: false }),
        supabase.from("routines").select("*").order("created_at", { ascending: true }),
        supabase.from("routine_logs").select("*").order("log_date", { ascending: false }),
        supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
      ]);

      // Hydrate or auto-seed cloud preferences (Foto Profil, Catatan Cepat, Time-Block, Misi, Target Harian, Notifikasi Telegram)
      if (active && !prefsRes.error) {
        const localExtras = collectLocalExtras();
        const prefs = (prefsRes.data ?? null) as {
          avatar_data_url?: string | null;
          quick_notes?: QuickNoteItem[];
          time_blocks?: Record<string, TimeBlockItem[]>;
          study_missions?: MissionItem[];
          daily_goal_hours?: number;
          telegram_chat_id?: string | null;
          telegram_notifications_enabled?: boolean | null;
          timezone?: string | null;
        } | null;

        const uploadBack: Record<string, unknown> = {};

        try {
          // 1. Avatar
          if (prefs && isValidAvatarSrc(prefs.avatar_data_url)) {
            const cleanAvatar = prefs.avatar_data_url.trim();
            setUserAvatar(cleanAvatar);
            localStorage.setItem(PROFILE_AVATAR_STORAGE_KEY, cleanAvatar);
          } else if (isValidAvatarSrc(localExtras.avatarDataUrl)) {
            uploadBack.avatar_data_url = localExtras.avatarDataUrl.trim();
          }

          // 2. Quick Notes (hargai array kosong [] jika baris cloud sudah ada!)
          if (prefs && Array.isArray(prefs.quick_notes)) {
            localStorage.setItem(
              QUICK_NOTES_STORAGE_KEY,
              JSON.stringify(prefs.quick_notes)
            );
          } else if (localExtras.quickNotes && localExtras.quickNotes.length > 0) {
            uploadBack.quick_notes = localExtras.quickNotes;
          }

          // 3. Time Blocks (hargai data kosong dari cloud agar jadwal yg dihapus tidak hidup lagi)
          const hasRemoteBlocksField =
            prefs !== null &&
            prefs.time_blocks !== null &&
            prefs.time_blocks !== undefined &&
            typeof prefs.time_blocks === "object" &&
            !Array.isArray(prefs.time_blocks);
          if (hasRemoteBlocksField) {
            const remoteBlocks = prefs.time_blocks as Record<
              string,
              TimeBlockItem[]
            >;
            const keysToClear: string[] = [];
            for (let i = 0; i < localStorage.length; i += 1) {
              const k = localStorage.key(i);
              if (k && k.startsWith(TIME_BLOCK_PREFIX)) {
                const dateISO = k.slice(TIME_BLOCK_PREFIX.length);
                if (!(dateISO in remoteBlocks)) {
                  keysToClear.push(k);
                }
              }
            }
            for (const k of keysToClear) {
              localStorage.removeItem(k);
            }
            for (const [dateISO, blocks] of Object.entries(remoteBlocks)) {
              if (/^\d{4}-\d{2}-\d{2}$/.test(dateISO) && Array.isArray(blocks)) {
                localStorage.setItem(
                  getTimeBlocksStorageKey(dateISO),
                  JSON.stringify(blocks)
                );
              }
            }
          } else if (
            localExtras.timeBlocksByDate &&
            Object.keys(localExtras.timeBlocksByDate).length > 0
          ) {
            uploadBack.time_blocks = localExtras.timeBlocksByDate;
          }

          // 4. Study Missions (hargai array kosong [] jika baris cloud sudah ada!)
          if (prefs && Array.isArray(prefs.study_missions)) {
            localStorage.setItem(
              MISSIONS_STORAGE_KEY,
              JSON.stringify(prefs.study_missions)
            );
          } else if (localExtras.missions && localExtras.missions.length > 0) {
            uploadBack.study_missions = localExtras.missions;
          }

          // 5. Daily Goal Hours
          const remoteGoal = Number(prefs?.daily_goal_hours);
          if (prefs && Number.isFinite(remoteGoal) && remoteGoal >= 0.5) {
            localStorage.setItem(DAILY_GOAL_STORAGE_KEY, String(remoteGoal));
          } else if (
            typeof localExtras.dailyGoalHours === "number" &&
            localExtras.dailyGoalHours >= 0.5
          ) {
            uploadBack.daily_goal_hours = localExtras.dailyGoalHours;
          }

          // 6. Telegram Notification Settings
          if (prefs && ("telegram_chat_id" in prefs || "telegram_notifications_enabled" in prefs)) {
            const nextChatId =
              typeof prefs.telegram_chat_id === "string"
                ? prefs.telegram_chat_id.trim()
                : "";
            const nextEnabled = Boolean(prefs.telegram_notifications_enabled);
            const nextTz = normalizeTimezone(prefs.timezone);
            setTelegramChatId(nextChatId);
            setTelegramEnabled(nextEnabled);
            setUserTimezone(nextTz);
            localStorage.setItem(
              TELEGRAM_SETTINGS_STORAGE_KEY,
              JSON.stringify({
                chatId: nextChatId,
                enabled: nextEnabled,
                timezone: nextTz,
              })
            );
          }
        } catch {
          // Abaikan error penyimpanan lokal
        }

        if (Object.keys(uploadBack).length > 0) {
          void supabase
            .from("user_preferences")
            .upsert({ user_id: user.id, ...uploadBack }, { onConflict: "user_id" });
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("snaapy:extras-restored"));
          window.dispatchEvent(new Event(DAILY_GOAL_UPDATED_EVENT));
          window.dispatchEvent(new Event(STUDY_REWARD_MODE_EVENT));
          window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
        }
      }

      let loadedWallets = (walletsRes.data ?? []) as Wallet[];
      let loadedCategories = (categoriesRes.data ?? []) as FinanceCategory[];

      // Auto-seed dompet & kategori default pada login pertama akun baru
      if (loadedWallets.length === 0) {
        const { data: seededWallets } = await supabase
          .from("wallets")
          .insert(DEFAULT_STARTER_WALLETS.map((w) => ({ ...w, user_id: user.id })))
          .select("*");
        if (seededWallets) loadedWallets = seededWallets as Wallet[];
      }

      // Auto-ensure 4 Pos Alokasi (50/15/20/15) & kategori Uang Masuk selalu tersedia
      const existingNames = new Set(
        loadedCategories.map((c) => c.name.trim().toLowerCase())
      );
      const missingCategories = DEFAULT_STARTER_CATEGORIES.filter(
        (c) => !existingNames.has(c.name.trim().toLowerCase())
      );

      if (missingCategories.length > 0) {
        const { data: seededCats } = await supabase
          .from("finance_categories")
          .insert(missingCategories.map((c) => ({ ...c, user_id: user.id })))
          .select("*");
        if (seededCats) {
          loadedCategories = [...loadedCategories, ...(seededCats as FinanceCategory[])];
        }
      }

      if (active) {
        applyBundle({
          version: "1.0.0",
          exportedAt: new Date().toISOString(),
          mode: "supabase",
          studySubjects: (subjectsRes.data ?? []) as StudySubject[],
          studyTopics: (topicsRes.data ?? []) as StudyTopic[],
          studySessions: (sessionsRes.data ?? []) as StudySession[],
          weeklyReviews: (reviewsRes.data ?? []) as WeeklyReview[],
          wallets: loadedWallets,
          financeCategories: loadedCategories,
          transactions: (transactionsRes.data ?? []) as Transaction[],
          tasks: (tasksRes.data ?? []) as Task[],
          routines: (routinesRes.data ?? []) as Routine[],
          routineLogs: (routineLogsRes.data ?? []) as RoutineLog[],
        });
        setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [mode, applyBundle, router]);

  // ========================== FINANCE ACTIONS ==========================

  const addTransaction = useCallback(
    async (input: {
      type: FinanceType;
      amount: number;
      wallet_id: string;
      category_id: string | null;
      note: string;
      transaction_date?: string;
    }) => {
      if (input.amount <= 0 || !input.wallet_id) return false;
      const rawDate = input.transaction_date;
      const txDate = rawDate
        ? rawDate.length === 10
          ? `${rawDate}T12:00:00.000Z`
          : rawDate
        : `${getTodayISO()}T12:00:00.000Z`;

      if (mode === "local-preview") {
        const created: Transaction = {
          id: newId("tx"),
          user_id: userId,
          wallet_id: input.wallet_id,
          category_id: input.category_id,
          type: input.type,
          transfer_to_wallet_id: null,
          amount: Math.round(input.amount),
          note: input.note.trim() || null,
          transaction_date: txDate,
          created_at: new Date().toISOString(),
        };
        setTransactions((prev) => [created, ...prev]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const activeUid = await resolveActiveUserId(supabase);
      if (!activeUid) {
        toast("Sesi login belum siap. Coba muat ulang halaman.", "error");
        return false;
      }
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: activeUid,
          wallet_id: input.wallet_id,
          category_id: input.category_id,
          type: input.type,
          amount: Math.round(input.amount),
          note: input.note.trim() || null,
          transaction_date: txDate,
        })
        .select("*")
        .single();

      if (error || !data) {
        console.warn("[addTransaction]", error?.code, error?.message, error?.details);
        toast(
          `Gagal menyimpan transaksi [${error?.code ?? "ERR"}]: ${error?.message ?? "Unknown error"}`,
          "error"
        );
        return false;
      }
      setTransactions((prev) => [data as Transaction, ...prev]);
      return true;
    },
    [mode, userId, resolveActiveUserId, toast]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.from("transactions").delete().eq("id", id);
      }
    },
    [mode]
  );

  const addTransfer = useCallback(
    async (input: {
      from_wallet_id: string;
      to_wallet_id: string;
      amount: number;
      note?: string;
      transaction_date?: string;
    }) => {
      if (
        input.amount <= 0 ||
        !input.from_wallet_id ||
        !input.to_wallet_id ||
        input.from_wallet_id === input.to_wallet_id
      ) {
        return false;
      }

      const rawDate = input.transaction_date;
      const txDate = rawDate
        ? rawDate.length === 10
          ? `${rawDate}T12:00:00.000Z`
          : rawDate
        : `${getTodayISO()}T12:00:00.000Z`;

      if (mode === "local-preview") {
        const created: Transaction = {
          id: newId("trf"),
          user_id: userId,
          wallet_id: input.from_wallet_id,
          category_id: null,
          type: "transfer",
          transfer_to_wallet_id: input.to_wallet_id,
          amount: Math.round(input.amount),
          note: input.note?.trim() || "Pindah saldo antar dompet",
          transaction_date: txDate,
          created_at: new Date().toISOString(),
        };
        setTransactions((prev) => [created, ...prev]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const activeUid = await resolveActiveUserId(supabase);
      if (!activeUid) {
        toast("Sesi login belum siap. Coba muat ulang halaman.", "error");
        return false;
      }
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: activeUid,
          wallet_id: input.from_wallet_id,
          transfer_to_wallet_id: input.to_wallet_id,
          category_id: null,
          type: "transfer",
          amount: Math.round(input.amount),
          note: input.note?.trim() || "Pindah saldo antar dompet",
          transaction_date: txDate,
        })
        .select("*")
        .single();

      if (error || !data) {
        console.warn("[addTransfer]", error?.code, error?.message, error?.details);
        toast(
          `Gagal transfer [${error?.code ?? "ERR"}]: ${error?.message ?? "Unknown error"}`,
          "error"
        );
        return false;
      }
      setTransactions((prev) => [data as Transaction, ...prev]);
      return true;
    },
    [mode, userId, resolveActiveUserId, toast]
  );

  const updateWalletBalance = useCallback(
    async (walletId: string, initialBalance: number) => {
      const safeBal = Math.round(initialBalance);
      setWallets((prev) =>
        prev.map((w) =>
          w.id === walletId ? { ...w, initial_balance: safeBal } : w
        )
      );
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase
          ?.from("wallets")
          .update({ initial_balance: safeBal })
          .eq("id", walletId);
      }
    },
    [mode]
  );

  const addWallet = useCallback(
    async (input: {
      name: string;
      type: WalletType;
      initial_balance: number;
      color: string;
    }) => {
      const name = input.name.trim();
      if (!name) return false;
      const iconMap: Record<WalletType, string> = {
        bank: "landmark",
        ewallet: "smartphone",
        cash: "banknote",
        savings: "piggy-bank",
      };

      if (mode === "local-preview") {
        const created: Wallet = {
          id: newId("w"),
          user_id: userId,
          name,
          type: input.type,
          initial_balance: Math.round(input.initial_balance),
          icon: iconMap[input.type],
          color: input.color,
          is_default: wallets.length === 0,
          created_at: new Date().toISOString(),
        };
        setWallets((prev) => [...prev, created]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const activeUid = await resolveActiveUserId(supabase);
      if (!activeUid) {
        toast("Sesi login belum siap. Coba muat ulang halaman.", "error");
        return false;
      }
      const { data, error } = await supabase
        .from("wallets")
        .insert({
          user_id: activeUid,
          name,
          type: input.type,
          initial_balance: Math.round(input.initial_balance),
          icon: iconMap[input.type],
          color: input.color,
          is_default: wallets.length === 0,
        })
        .select("*")
        .single();

      if (error || !data) {
        console.warn("[addWallet]", error?.code, error?.message, error?.details);
        toast(
          `Gagal menambah dompet [${error?.code ?? "ERR"}]: ${error?.message ?? "Unknown error"}`,
          "error"
        );
        return false;
      }
      setWallets((prev) => [...prev, data as Wallet]);
      return true;
    },
    [mode, userId, wallets.length, resolveActiveUserId, toast]
  );

  const updateCategoryBudget = useCallback(
    async (categoryId: string, monthlyBudget: number) => {
      const safeBudget = Math.max(0, Math.round(monthlyBudget));
      setFinanceCategories((prev) =>
        prev.map((c) =>
          c.id === categoryId ? { ...c, monthly_budget: safeBudget } : c
        )
      );
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase
          ?.from("finance_categories")
          .update({ monthly_budget: safeBudget })
          .eq("id", categoryId);
      }
    },
    [mode]
  );

  // ========================== STUDY ACTIONS ==========================

  const addStudySubject = useCallback(
    async (input: {
      name: string;
      category: StudyCategory;
      target_minutes_weekly: number;
      color: string;
    }) => {
      const name = input.name.trim();
      if (!name) return false;

      if (mode === "local-preview") {
        const created: StudySubject = {
          id: newId("sub"),
          user_id: userId,
          name,
          category: input.category,
          color: input.color,
          target_minutes_weekly: Math.max(30, Math.round(input.target_minutes_weekly)),
          status: "active",
          created_at: new Date().toISOString(),
        };
        setStudySubjects((prev) => [created, ...prev]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const { data, error } = await supabase
        .from("study_subjects")
        .insert({
          user_id: userId,
          name,
          category: input.category,
          color: input.color,
          target_minutes_weekly: Math.max(30, Math.round(input.target_minutes_weekly)),
        })
        .select("*")
        .single();

      if (error || !data) return false;
      setStudySubjects((prev) => [data as StudySubject, ...prev]);
      return true;
    },
    [mode, userId]
  );

  const deleteStudySubject = useCallback(
    async (id: string) => {
      setStudySubjects((prev) => prev.filter((s) => s.id !== id));
      setStudyTopics((prev) => prev.filter((t) => t.subject_id !== id));
      setStudySessions((prev) => prev.filter((s) => s.subject_id !== id));
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("snaapy:subject-deleted", {
            detail: { subjectId: id },
          })
        );
      }
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.from("study_subjects").delete().eq("id", id);
      }
    },
    [mode]
  );

  const addStudyTopic = useCallback(
    async (subjectId: string, title: string) => {
      const clean = title.trim();
      if (!clean) return false;
      const nextOrder = studyTopics.filter((t) => t.subject_id === subjectId).length + 1;

      if (mode === "local-preview") {
        const created: StudyTopic = {
          id: newId("top"),
          subject_id: subjectId,
          user_id: userId,
          title: clean,
          is_completed: false,
          sort_order: nextOrder,
          completed_at: null,
          created_at: new Date().toISOString(),
        };
        setStudyTopics((prev) => [...prev, created]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const { data, error } = await supabase
        .from("study_topics")
        .insert({
          subject_id: subjectId,
          user_id: userId,
          title: clean,
          sort_order: nextOrder,
        })
        .select("*")
        .single();

      if (error || !data) return false;
      setStudyTopics((prev) => [...prev, data as StudyTopic]);
      return true;
    },
    [mode, userId, studyTopics]
  );

  const toggleStudyTopic = useCallback(
    async (topicId: string) => {
      const existing = studyTopics.find((t) => t.id === topicId);
      if (!existing) return;
      const nextDone = !existing.is_completed;
      const completedAt = nextDone ? new Date().toISOString() : null;

      setStudyTopics((prev) =>
        prev.map((t) =>
          t.id === topicId
            ? { ...t, is_completed: nextDone, completed_at: completedAt }
            : t
        )
      );

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("snaapy:topic-toggled", {
            detail: { topicId, isCompleted: nextDone },
          })
        );
      }

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase
          ?.from("study_topics")
          .update({ is_completed: nextDone, completed_at: completedAt })
          .eq("id", topicId);
      }
    },
    [mode, studyTopics]
  );

  const deleteStudyTopic = useCallback(
    async (topicId: string) => {
      setStudyTopics((prev) => prev.filter((t) => t.id !== topicId));
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("snaapy:topic-deleted", {
            detail: { topicId },
          })
        );
      }
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.from("study_topics").delete().eq("id", topicId);
      }
    },
    [mode]
  );

  const addStudySession = useCallback(
    async (input: {
      subject_id: string;
      duration_minutes: number;
      session_date?: string;
      notes?: string;
      mood_rating?: number;
    }) => {
      if (!input.subject_id || input.duration_minutes <= 0) return false;
      const sessionDate = input.session_date ?? getTodayISO();

      if (mode === "local-preview") {
        const created: StudySession = {
          id: newId("ses"),
          subject_id: input.subject_id,
          user_id: userId,
          duration_minutes: Math.round(input.duration_minutes),
          session_date: sessionDate,
          notes: input.notes?.trim() || null,
          mood_rating: input.mood_rating ?? 4,
          created_at: new Date().toISOString(),
        };
        setStudySessions((prev) => [created, ...prev]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const { data, error } = await supabase
        .from("study_sessions")
        .insert({
          subject_id: input.subject_id,
          user_id: userId,
          duration_minutes: Math.round(input.duration_minutes),
          session_date: sessionDate,
          notes: input.notes?.trim() || null,
          mood_rating: input.mood_rating ?? 4,
        })
        .select("*")
        .single();

      if (error || !data) return false;
      setStudySessions((prev) => [data as StudySession, ...prev]);
      return true;
    },
    [mode, userId]
  );

  // ========================== PLANNER ACTIONS ==========================

  const addTask = useCallback(
    async (input: {
      title: string;
      priority: TaskPriority;
      due_date?: string | null;
      is_weekly_goal?: boolean;
    }) => {
      const title = input.title.trim();
      if (!title) return false;
      const isWeekly = Boolean(input.is_weekly_goal);
      const dueDate = isWeekly ? null : input.due_date ?? getTodayISO();
      const weekStart = isWeekly ? getWeekStartISO() : null;

      if (mode === "local-preview") {
        const created: Task = {
          id: newId("tsk"),
          user_id: userId,
          title,
          description: null,
          priority: input.priority,
          status: "todo",
          due_date: dueDate,
          is_weekly_goal: isWeekly,
          week_start_date: weekStart,
          completed_at: null,
          created_at: new Date().toISOString(),
        };
        setTasks((prev) => [created, ...prev]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const { data, error } = await supabase
        .from("tasks")
        .insert({
          user_id: userId,
          title,
          priority: input.priority,
          due_date: dueDate,
          is_weekly_goal: isWeekly,
          week_start_date: weekStart,
        })
        .select("*")
        .single();

      if (error || !data) return false;
      setTasks((prev) => [data as Task, ...prev]);
      return true;
    },
    [mode, userId]
  );

  const toggleTask = useCallback(
    async (taskId: string) => {
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;
      const nextStatus = existing.status === "done" ? "todo" : "done";
      const completedAt = nextStatus === "done" ? new Date().toISOString() : null;

      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, status: nextStatus, completed_at: completedAt }
            : t
        )
      );

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase
          ?.from("tasks")
          .update({ status: nextStatus, completed_at: completedAt })
          .eq("id", taskId);
      }
    },
    [mode, tasks]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.from("tasks").delete().eq("id", taskId);
      }
    },
    [mode]
  );

  const addRoutine = useCallback(
    async (input: { title: string; time_slot: string }) => {
      const title = input.title.trim();
      if (!title) return false;

      if (mode === "local-preview") {
        const created: Routine = {
          id: newId("rt"),
          user_id: userId,
          title,
          time_slot: input.time_slot || "Pagi",
          days_of_week: [1, 2, 3, 4, 5, 6, 7],
          is_active: true,
          created_at: new Date().toISOString(),
        };
        setRoutines((prev) => [...prev, created]);
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const { data, error } = await supabase
        .from("routines")
        .insert({
          user_id: userId,
          title,
          time_slot: input.time_slot || "Pagi",
        })
        .select("*")
        .single();

      if (error || !data) return false;
      setRoutines((prev) => [...prev, data as Routine]);
      return true;
    },
    [mode, userId]
  );

  const deleteRoutine = useCallback(
    async (routineId: string) => {
      setRoutines((prev) => prev.filter((r) => r.id !== routineId));
      setRoutineLogs((prev) => prev.filter((l) => l.routine_id !== routineId));
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.from("routines").delete().eq("id", routineId);
      }
    },
    [mode]
  );

  const toggleRoutineToday = useCallback(
    async (routineId: string, dateISO: string = getTodayISO()) => {
      const existing = routineLogs.find(
        (l) => l.routine_id === routineId && l.log_date.slice(0, 10) === dateISO
      );

      if (existing) {
        setRoutineLogs((prev) => prev.filter((l) => l.id !== existing.id));
        if (mode === "supabase") {
          const supabase = createSupabaseBrowserClient();
          await supabase?.from("routine_logs").delete().eq("id", existing.id);
        }
        return;
      }

      if (mode === "local-preview") {
        const created: RoutineLog = {
          id: newId("rl"),
          routine_id: routineId,
          user_id: userId,
          log_date: dateISO,
          completed: true,
          created_at: new Date().toISOString(),
        };
        setRoutineLogs((prev) => [created, ...prev]);
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const { data } = await supabase
        .from("routine_logs")
        .insert({
          routine_id: routineId,
          user_id: userId,
          log_date: dateISO,
          completed: true,
        })
        .select("*")
        .single();

      if (data) {
        setRoutineLogs((prev) => [data as RoutineLog, ...prev]);
      }
    },
    [mode, userId, routineLogs]
  );

  const saveWeeklyReview = useCallback(
    async (input: {
      week_start_date: string;
      wins: string;
      blockers: string;
      next_focus: string;
      rating: number;
    }): Promise<boolean> => {
      const safeRating = Math.max(1, Math.min(5, Math.round(input.rating) || 4));
      const cleanWins = input.wins.trim() || null;
      const cleanBlockers = input.blockers.trim() || null;
      const cleanNextFocus = input.next_focus.trim() || null;

      if (mode === "local-preview") {
        setWeeklyReviews((prev) => {
          const existing = prev.find(
            (r) => r.week_start_date.slice(0, 10) === input.week_start_date.slice(0, 10)
          );
          if (existing) {
            return prev.map((r) =>
              r.id === existing.id
                ? {
                    ...r,
                    wins: cleanWins,
                    blockers: cleanBlockers,
                    next_focus: cleanNextFocus,
                    rating: safeRating,
                  }
                : r
            );
          }
          const created: WeeklyReview = {
            id: newId("wr"),
            user_id: userId,
            week_start_date: input.week_start_date.slice(0, 10),
            wins: cleanWins,
            blockers: cleanBlockers,
            next_focus: cleanNextFocus,
            rating: safeRating,
            created_at: new Date().toISOString(),
          };
          return [created, ...prev].sort((a, b) =>
            b.week_start_date.localeCompare(a.week_start_date)
          );
        });
        return true;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return false;
      const activeUserId = await resolveActiveUserId(supabase);
      if (!activeUserId) return false;

      const { data, error } = await supabase
        .from("weekly_reviews")
        .upsert(
          {
            user_id: activeUserId,
            week_start_date: input.week_start_date.slice(0, 10),
            wins: cleanWins,
            blockers: cleanBlockers,
            next_focus: cleanNextFocus,
            rating: safeRating,
          },
          { onConflict: "user_id,week_start_date" }
        )
        .select("*")
        .single();

      if (error || !data) {
        toast("Gagal menyimpan evaluasi mingguan ke Supabase.", "error");
        return false;
      }

      const saved = data as WeeklyReview;
      setWeeklyReviews((prev) => {
        const without = prev.filter((r) => r.id !== saved.id);
        return [saved, ...without].sort((a, b) =>
          b.week_start_date.localeCompare(a.week_start_date)
        );
      });
      return true;
    },
    [mode, userId, resolveActiveUserId, toast]
  );

  const deleteWeeklyReview = useCallback(
    async (reviewId: string) => {
      setWeeklyReviews((prev) => prev.filter((r) => r.id !== reviewId));
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.from("weekly_reviews").delete().eq("id", reviewId);
      }
    },
    [mode]
  );

  // ========================== PROFILE & SYSTEM ACTIONS ==========================

  const updateUserProfile = useCallback(
    async (input: {
      displayName?: string;
      motivationQuote?: MotivationQuoteConfig;
    }): Promise<boolean> => {
      const metadataPatch: Record<string, string> = {};

      if (typeof input.displayName === "string") {
        const cleanName = input.displayName.trim();
        setUserDisplayName(cleanName || null);
        metadataPatch.full_name = cleanName;
        try {
          if (cleanName) {
            localStorage.setItem(PROFILE_NAME_STORAGE_KEY, cleanName);
          } else {
            localStorage.removeItem(PROFILE_NAME_STORAGE_KEY);
          }
        } catch {
          // Abaikan
        }
      }

      if (input.motivationQuote) {
        const nextQuote: MotivationQuoteConfig = {
          quote:
            input.motivationQuote.quote.trim() || DEFAULT_MOTIVATION_QUOTE.quote,
          subtitle:
            input.motivationQuote.subtitle.trim() ||
            DEFAULT_MOTIVATION_QUOTE.subtitle,
        };
        setMotivationQuote(nextQuote);
        metadataPatch.motivation_quote = nextQuote.quote;
        metadataPatch.motivation_subtitle = nextQuote.subtitle;
        try {
          localStorage.setItem(
            MOTIVATION_QUOTE_STORAGE_KEY,
            JSON.stringify(nextQuote)
          );
        } catch {
          // Abaikan
        }
      }

      if (mode === "supabase" && Object.keys(metadataPatch).length > 0) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const { error } = await supabase.auth.updateUser({
            data: metadataPatch,
          });
          if (error) {
            toast("Profil disimpan lokal, namun gagal sinkron ke cloud.", "error");
            return false;
          }
        }
      }

      return true;
    },
    [mode, toast]
  );

  const syncCloudPreferences = useCallback(
    async (patch: {
      avatar_data_url?: string | null;
      quick_notes?: QuickNoteItem[];
      time_blocks_date?: { dateISO: string; items: TimeBlockItem[] };
      study_missions?: MissionItem[];
      daily_goal_hours?: number;
      study_reward_mode?: StudyRewardMode;
      study_self_reward?: string;
      city_scene?: CitySceneId;
      subject_meta_map?: Record<string, SubjectMeta>;
    }) => {
      if (mode !== "supabase") return;
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const activeUserId = await resolveActiveUserId(supabase);
      if (!activeUserId) return;

      const payload: Record<string, unknown> = { user_id: activeUserId };

      if ("avatar_data_url" in patch) {
        payload.avatar_data_url =
          patch.avatar_data_url && isValidAvatarSrc(patch.avatar_data_url)
            ? patch.avatar_data_url.trim()
            : null;
      }
      if (Array.isArray(patch.quick_notes)) {
        payload.quick_notes = patch.quick_notes;
      }
      if (patch.time_blocks_date) {
        const existingMap = collectLocalExtras().timeBlocksByDate ?? {};
        const nextMap: Record<string, TimeBlockItem[]> = {
          ...existingMap,
          [patch.time_blocks_date.dateISO]: patch.time_blocks_date.items,
        };
        payload.time_blocks = nextMap;
      }
      if (Array.isArray(patch.study_missions)) {
        payload.study_missions = patch.study_missions;
      }
      if (
        typeof patch.daily_goal_hours === "number" &&
        Number.isFinite(patch.daily_goal_hours) &&
        patch.daily_goal_hours >= 0.5
      ) {
        payload.daily_goal_hours = patch.daily_goal_hours;
      }

      const metadataPatch: Record<string, unknown> = {};
      if (
        patch.study_reward_mode === "missions" ||
        patch.study_reward_mode === "hours"
      ) {
        metadataPatch.study_reward_mode = patch.study_reward_mode;
      }
      if (
        typeof patch.study_self_reward === "string" &&
        patch.study_self_reward.trim()
      ) {
        metadataPatch.study_self_reward = patch.study_self_reward.trim();
      }
      if (
        patch.city_scene === "auto" ||
        patch.city_scene === "night" ||
        patch.city_scene === "avenue" ||
        patch.city_scene === "sunset" ||
        patch.city_scene === "krakow"
      ) {
        metadataPatch.city_scene = patch.city_scene;
      }
      if (
        patch.subject_meta_map &&
        typeof patch.subject_meta_map === "object" &&
        !Array.isArray(patch.subject_meta_map)
      ) {
        metadataPatch.subject_meta_map = patch.subject_meta_map;
      }

      if (Object.keys(payload).length > 1) {
        try {
          await supabase
            .from("user_preferences")
            .upsert(payload, { onConflict: "user_id" });
        } catch {
          // Tetap aman jika tabel belum dimigrasi di Supabase
        }
      }

      if (Object.keys(metadataPatch).length > 0) {
        try {
          await supabase.auth.updateUser({ data: metadataPatch });
        } catch {
          // Abaikan jika gagal update metadata
        }
      }
    },
    [mode, resolveActiveUserId]
  );

  const updateUserAvatar = useCallback(
    (avatarDataUrl: string | null) => {
      if (!avatarDataUrl) {
        setUserAvatar(null);
        try {
          localStorage.removeItem(PROFILE_AVATAR_STORAGE_KEY);
        } catch {
          // Abaikan
        }
        void syncCloudPreferences({ avatar_data_url: null });
        return;
      }
      if (!isValidAvatarSrc(avatarDataUrl)) return;
      const clean = avatarDataUrl.trim();
      setUserAvatar(clean);
      try {
        localStorage.setItem(PROFILE_AVATAR_STORAGE_KEY, clean);
      } catch {
        // Abaikan jika storage penuh
      }
      void syncCloudPreferences({ avatar_data_url: clean });
    },
    [syncCloudPreferences]
  );

  const forceCloudSync = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    if (mode !== "supabase") {
      return {
        ok: false,
        message: "Sinkronisasi Cloud hanya tersedia saat terhubung ke Supabase.",
      };
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return { ok: false, message: "Koneksi Supabase tidak tersedia." };
    }
    const activeUserId = await resolveActiveUserId(supabase);
    if (!activeUserId) {
      return { ok: false, message: "Sesi login tidak ditemukan. Coba masuk ulang." };
    }

    const [
      userRes,
      subjectsRes,
      topicsRes,
      sessionsRes,
      reviewsRes,
      walletsRes,
      categoriesRes,
      transactionsRes,
      tasksRes,
      routinesRes,
      routineLogsRes,
      prefsRes,
    ] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("study_subjects").select("*").order("created_at", { ascending: false }),
      supabase.from("study_topics").select("*").order("sort_order", { ascending: true }),
      supabase.from("study_sessions").select("*").order("session_date", { ascending: false }),
      supabase.from("weekly_reviews").select("*").order("week_start_date", { ascending: false }),
      supabase.from("wallets").select("*").order("created_at", { ascending: true }),
      supabase.from("finance_categories").select("*").order("created_at", { ascending: true }),
      supabase.from("transactions").select("*").order("transaction_date", { ascending: false }),
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("routines").select("*").order("created_at", { ascending: true }),
      supabase.from("routine_logs").select("*").order("log_date", { ascending: false }),
      supabase.from("user_preferences").select("*").eq("user_id", activeUserId).maybeSingle(),
    ]);

    const user = userRes.data?.user;
    if (user) {
      const rawName = user.user_metadata?.full_name;
      if (typeof rawName === "string" && rawName.trim()) {
        setUserDisplayName(rawName.trim());
        try {
          localStorage.setItem(PROFILE_NAME_STORAGE_KEY, rawName.trim());
        } catch {
          // Abaikan
        }
      }
      const rawQuote = user.user_metadata?.motivation_quote;
      const rawSubtitle = user.user_metadata?.motivation_subtitle;
      if (typeof rawQuote === "string" && rawQuote.trim()) {
        const nextQuote: MotivationQuoteConfig = {
          quote: rawQuote.trim(),
          subtitle:
            typeof rawSubtitle === "string" && rawSubtitle.trim()
              ? rawSubtitle.trim()
              : DEFAULT_MOTIVATION_QUOTE.subtitle,
        };
        setMotivationQuote(nextQuote);
        try {
          localStorage.setItem(
            MOTIVATION_QUOTE_STORAGE_KEY,
            JSON.stringify(nextQuote)
          );
        } catch {
          // Abaikan
        }
      }
      try {
        const remoteRewardMode = user.user_metadata?.study_reward_mode;
        if (remoteRewardMode === "missions" || remoteRewardMode === "hours") {
          localStorage.setItem(STUDY_REWARD_MODE_KEY, remoteRewardMode);
        }
        const remoteSelfReward = user.user_metadata?.study_self_reward;
        if (typeof remoteSelfReward === "string" && remoteSelfReward.trim()) {
          localStorage.setItem(SELF_REWARD_STORAGE_KEY, remoteSelfReward.trim());
        }
        const remoteCityScene = user.user_metadata?.city_scene;
        if (
          remoteCityScene === "auto" ||
          remoteCityScene === "night" ||
          remoteCityScene === "avenue" ||
          remoteCityScene === "sunset" ||
          remoteCityScene === "krakow"
        ) {
          localStorage.setItem(CITY_SCENE_STORAGE_KEY, remoteCityScene);
        }
        const remoteSubMeta = user.user_metadata?.subject_meta_map;
        if (
          remoteSubMeta &&
          typeof remoteSubMeta === "object" &&
          !Array.isArray(remoteSubMeta)
        ) {
          localStorage.setItem(
            SUBJECT_META_STORAGE_KEY,
            JSON.stringify(remoteSubMeta)
          );
        }
      } catch {
        // Abaikan
      }
    }

    applyBundle({
      version: "1.1.0",
      exportedAt: new Date().toISOString(),
      mode: "supabase",
      studySubjects: (subjectsRes.data ?? []) as StudySubject[],
      studyTopics: (topicsRes.data ?? []) as StudyTopic[],
      studySessions: (sessionsRes.data ?? []) as StudySession[],
      weeklyReviews: (reviewsRes.data ?? []) as WeeklyReview[],
      wallets: (walletsRes.data ?? []) as Wallet[],
      financeCategories: (categoriesRes.data ?? []) as FinanceCategory[],
      transactions: (transactionsRes.data ?? []) as Transaction[],
      tasks: (tasksRes.data ?? []) as Task[],
      routines: (routinesRes.data ?? []) as Routine[],
      routineLogs: (routineLogsRes.data ?? []) as RoutineLog[],
    });

    if (prefsRes.error) {
      return {
        ok: false,
        message:
          "Data utama tersinkron, tapi tabel user_preferences belum dibuat di Supabase SQL Editor (foto profil & catatan belum bisa sinkron).",
      };
    }

    const localExtras = collectLocalExtras({ avatarDataUrl: userAvatar });
    const prefs = (prefsRes.data ?? null) as {
      avatar_data_url?: string | null;
      quick_notes?: QuickNoteItem[];
      time_blocks?: Record<string, TimeBlockItem[]>;
      study_missions?: MissionItem[];
      daily_goal_hours?: number;
      telegram_chat_id?: string | null;
      telegram_notifications_enabled?: boolean | null;
      timezone?: string | null;
    } | null;

    const uploadBack: Record<string, unknown> = {};

    try {
      if (prefs && isValidAvatarSrc(prefs.avatar_data_url)) {
        const cleanAvatar = prefs.avatar_data_url.trim();
        setUserAvatar(cleanAvatar);
        localStorage.setItem(PROFILE_AVATAR_STORAGE_KEY, cleanAvatar);
      } else if (isValidAvatarSrc(localExtras.avatarDataUrl)) {
        uploadBack.avatar_data_url = localExtras.avatarDataUrl.trim();
      }

      if (prefs && Array.isArray(prefs.quick_notes)) {
        localStorage.setItem(
          QUICK_NOTES_STORAGE_KEY,
          JSON.stringify(prefs.quick_notes)
        );
      } else if (localExtras.quickNotes && localExtras.quickNotes.length > 0) {
        uploadBack.quick_notes = localExtras.quickNotes;
      }

      const hasRemoteBlocksField =
        prefs !== null &&
        prefs.time_blocks !== null &&
        prefs.time_blocks !== undefined &&
        typeof prefs.time_blocks === "object" &&
        !Array.isArray(prefs.time_blocks);
      if (hasRemoteBlocksField) {
        const remoteBlocks = prefs.time_blocks as Record<
          string,
          TimeBlockItem[]
        >;
        const keysToClear: string[] = [];
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (k && k.startsWith(TIME_BLOCK_PREFIX)) {
            const dateISO = k.slice(TIME_BLOCK_PREFIX.length);
            if (!(dateISO in remoteBlocks)) {
              keysToClear.push(k);
            }
          }
        }
        for (const k of keysToClear) {
          localStorage.removeItem(k);
        }
        for (const [dateISO, blocks] of Object.entries(remoteBlocks)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateISO) && Array.isArray(blocks)) {
            localStorage.setItem(
              getTimeBlocksStorageKey(dateISO),
              JSON.stringify(blocks)
            );
          }
        }
      } else if (
        localExtras.timeBlocksByDate &&
        Object.keys(localExtras.timeBlocksByDate).length > 0
      ) {
        uploadBack.time_blocks = localExtras.timeBlocksByDate;
      }

      if (prefs && Array.isArray(prefs.study_missions)) {
        localStorage.setItem(
          MISSIONS_STORAGE_KEY,
          JSON.stringify(prefs.study_missions)
        );
      } else if (localExtras.missions && localExtras.missions.length > 0) {
        uploadBack.study_missions = localExtras.missions;
      }

      const remoteGoal = Number(prefs?.daily_goal_hours);
      if (prefs && Number.isFinite(remoteGoal) && remoteGoal >= 0.5) {
        localStorage.setItem(DAILY_GOAL_STORAGE_KEY, String(remoteGoal));
      } else if (
        typeof localExtras.dailyGoalHours === "number" &&
        localExtras.dailyGoalHours >= 0.5
      ) {
        uploadBack.daily_goal_hours = localExtras.dailyGoalHours;
      }

      if (prefs && ("telegram_chat_id" in prefs || "telegram_notifications_enabled" in prefs)) {
        const nextChatId =
          typeof prefs.telegram_chat_id === "string"
            ? prefs.telegram_chat_id.trim()
            : "";
        const nextEnabled = Boolean(prefs.telegram_notifications_enabled);
        const nextTz = normalizeTimezone(prefs.timezone);
        setTelegramChatId(nextChatId);
        setTelegramEnabled(nextEnabled);
        setUserTimezone(nextTz);
        localStorage.setItem(
          TELEGRAM_SETTINGS_STORAGE_KEY,
          JSON.stringify({
            chatId: nextChatId,
            enabled: nextEnabled,
            timezone: nextTz,
          })
        );
      }
    } catch {
      // Abaikan error storage lokal
    }

    if (Object.keys(uploadBack).length > 0) {
      const { error: upsertErr } = await supabase
        .from("user_preferences")
        .upsert(
          { user_id: activeUserId, ...uploadBack },
          { onConflict: "user_id" }
        );
      if (upsertErr) {
        return {
          ok: false,
          message: "Gagal mengunggah data lokal ke Cloud Supabase. Coba lagi.",
        };
      }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("snaapy:extras-restored"));
      window.dispatchEvent(new Event(DAILY_GOAL_UPDATED_EVENT));
      window.dispatchEvent(new Event(STUDY_REWARD_MODE_EVENT));
      window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
    }

    return {
      ok: true,
      message: "Sinkronisasi Cloud selesai! Foto profil & seluruh data terbaru.",
    };
  }, [mode, resolveActiveUserId, applyBundle, userAvatar]);

  const updateUserPassword = useCallback(
    async (newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (mode !== "supabase") {
        return {
          ok: false,
          error: "Ubah kata sandi hanya tersedia saat terhubung ke akun Supabase.",
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: "Kata sandi baru minimal 6 karakter." };
      }
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        return { ok: false, error: "Koneksi Supabase tidak tersedia." };
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: "Gagal memperbarui kata sandi. Coba lagi." };
      }
      return { ok: true };
    },
    [mode]
  );

  const saveTelegramSettings = useCallback(
    async (input: {
      chatId: string;
      enabled: boolean;
      timezone: SupportedTimezone;
    }): Promise<{ ok: boolean; error?: string }> => {
      const cleanChatId = input.chatId.trim();
      const safeTz = normalizeTimezone(input.timezone);

      if (input.enabled && !isValidTelegramChatId(cleanChatId)) {
        return {
          ok: false,
          error: "Masukkan Telegram Chat ID berupa angka yang valid dulu ya.",
        };
      }
      if (cleanChatId.length > 0 && !isValidTelegramChatId(cleanChatId)) {
        return {
          ok: false,
          error: "Format Chat ID harus berupa angka (contoh: 123456789).",
        };
      }

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) {
          return { ok: false, error: "Koneksi Supabase tidak tersedia." };
        }
        const activeUserId = await resolveActiveUserId(supabase);
        if (!activeUserId) {
          return {
            ok: false,
            error: "Sesi login belum siap. Muat ulang halaman lalu coba lagi.",
          };
        }

        const { error } = await supabase
          .from("user_preferences")
          .upsert(
            {
              user_id: activeUserId,
              telegram_chat_id: cleanChatId || null,
              telegram_notifications_enabled: input.enabled && cleanChatId.length > 0,
              timezone: safeTz,
            },
            { onConflict: "user_id" }
          );

        if (error) {
          console.warn("[saveTelegramSettings]", error.code, error.message);
          return {
            ok: false,
            error:
              "Kolom notifikasi Telegram belum dibuat di Supabase. Jalankan file migration_telegram_notifications.sql di Supabase SQL Editor dulu ya.",
          };
        }
      }

      const finalEnabled = input.enabled && cleanChatId.length > 0;
      setTelegramChatId(cleanChatId);
      setTelegramEnabled(finalEnabled);
      setUserTimezone(safeTz);
      try {
        localStorage.setItem(
          TELEGRAM_SETTINGS_STORAGE_KEY,
          JSON.stringify({
            chatId: cleanChatId,
            enabled: finalEnabled,
            timezone: safeTz,
          })
        );
      } catch {
        // Abaikan
      }

      return { ok: true };
    },
    [mode, resolveActiveUserId]
  );

  // ========================== SYSTEM ACTIONS ==========================

  const setCycleStartDay = useCallback(
    async (day: number) => {
      const safeDay = clampCycleDay(day);
      setCycleStartDayState(safeDay);
      try {
        localStorage.setItem(CYCLE_DAY_STORAGE_KEY, String(safeDay));
      } catch {
        // Abaikan
      }
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.auth.updateUser({
          data: { finance_cycle_day: safeDay },
        });
      }
    },
    [mode]
  );

  const setMonthlySavingsTarget = useCallback(
    async (target: number) => {
      const safeTarget = Math.max(0, Math.round(target));
      setMonthlySavingsTargetState(safeTarget);
      try {
        localStorage.setItem(SAVINGS_TARGET_STORAGE_KEY, String(safeTarget));
      } catch {
        // Abaikan
      }
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase?.auth.updateUser({
          data: { monthly_savings_target: safeTarget },
        });
      }
    },
    [mode]
  );

  const getExportBundle = useCallback((): LifeOSDataBundle => {
    return {
      version: "1.1.0",
      exportedAt: new Date().toISOString(),
      mode,
      studySubjects,
      studyTopics,
      studySessions,
      weeklyReviews,
      wallets,
      financeCategories,
      transactions,
      tasks,
      routines,
      routineLogs,
      extras: collectLocalExtras({
        cycleStartDay,
        monthlySavingsTarget,
        displayName: userDisplayName,
        avatarDataUrl: userAvatar,
        motivationQuote,
      }),
    };
  }, [
    mode,
    studySubjects,
    studyTopics,
    studySessions,
    weeklyReviews,
    wallets,
    financeCategories,
    transactions,
    tasks,
    routines,
    routineLogs,
    cycleStartDay,
    monthlySavingsTarget,
    userDisplayName,
    userAvatar,
    motivationQuote,
  ]);

  const restoreLocalPreviewBundle = useCallback(
    (incoming: Partial<LifeOSDataBundle>): boolean => {
      if (mode !== "local-preview") return false;
      if (!isValidBackupBundle(incoming)) return false;

      const base = getExportBundle();
      const restored: LifeOSDataBundle = {
        ...base,
        version: incoming.version ?? base.version,
        exportedAt: incoming.exportedAt ?? new Date().toISOString(),
        mode: "local-preview",
        studySubjects: Array.isArray(incoming.studySubjects) ? incoming.studySubjects : base.studySubjects,
        studyTopics: Array.isArray(incoming.studyTopics) ? incoming.studyTopics : base.studyTopics,
        studySessions: Array.isArray(incoming.studySessions) ? incoming.studySessions : base.studySessions,
        weeklyReviews: Array.isArray(incoming.weeklyReviews) ? incoming.weeklyReviews : base.weeklyReviews,
        wallets: Array.isArray(incoming.wallets) ? incoming.wallets : base.wallets,
        financeCategories: Array.isArray(incoming.financeCategories) ? incoming.financeCategories : base.financeCategories,
        transactions: Array.isArray(incoming.transactions) ? incoming.transactions : base.transactions,
        tasks: Array.isArray(incoming.tasks) ? incoming.tasks : base.tasks,
        routines: Array.isArray(incoming.routines) ? incoming.routines : base.routines,
        routineLogs: Array.isArray(incoming.routineLogs) ? incoming.routineLogs : base.routineLogs,
      };
      applyBundle(restored);
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(restored));
      } catch {
        // Abaikan
      }

      if (incoming.extras) {
        if (typeof incoming.extras.cycleStartDay === "number") {
          const safeDay = clampCycleDay(incoming.extras.cycleStartDay);
          setCycleStartDayState(safeDay);
          try {
            localStorage.setItem(CYCLE_DAY_STORAGE_KEY, String(safeDay));
          } catch {
            // Abaikan
          }
        }
        if (typeof incoming.extras.monthlySavingsTarget === "number") {
          const safeTarget = Math.max(0, Math.round(incoming.extras.monthlySavingsTarget));
          setMonthlySavingsTargetState(safeTarget);
          try {
            localStorage.setItem(SAVINGS_TARGET_STORAGE_KEY, String(safeTarget));
          } catch {
            // Abaikan
          }
        }
        restoreLocalExtras(incoming.extras);
      }

      return true;
    },
    [mode, getExportBundle, applyBundle]
  );

  const resetLocalPreviewData = useCallback(() => {
    if (mode !== "local-preview") return;
    const fresh = createLocalPreviewSeed();
    applyBundle(fresh);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Abaikan
    }
  }, [mode, applyBundle]);

  const toggleHideBalances = useCallback(() => {
    setHideBalances((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_HIDE_BALANCES_KEY, String(next));
      } catch {
        // Abaikan
      }
      return next;
    });
  }, []);

  const signOut = useCallback(async () => {
    if (mode === "supabase") {
      const supabase = createSupabaseBrowserClient();
      await supabase?.auth.signOut();
      router.replace("/login");
      router.refresh();
    } else {
      router.push("/login");
    }
  }, [mode, router]);

  const value = useMemo<LifeOSContextValue>(
    () => ({
      mode,
      loading,
      userEmail,
      userDisplayName,
      userAvatar,
      motivationQuote,
      activeTab,
      navigateTab,
      quickExpenseOpen,
      setQuickExpenseOpen,
      hideBalances,
      toggleHideBalances,
      cycleStartDay,
      setCycleStartDay,
      monthlySavingsTarget,
      setMonthlySavingsTarget,
      telegramChatId,
      telegramEnabled,
      userTimezone,
      saveTelegramSettings,
      studySubjects,
      studyTopics,
      studySessions,
      weeklyReviews,
      wallets,
      financeCategories,
      transactions,
      tasks,
      routines,
      routineLogs,
      addTransaction,
      deleteTransaction,
      addTransfer,
      addWallet,
      updateWalletBalance,
      updateCategoryBudget,
      addStudySubject,
      deleteStudySubject,
      addStudyTopic,
      toggleStudyTopic,
      deleteStudyTopic,
      addStudySession,
      addTask,
      toggleTask,
      deleteTask,
      addRoutine,
      deleteRoutine,
      toggleRoutineToday,
      saveWeeklyReview,
      deleteWeeklyReview,
      updateUserProfile,
      updateUserAvatar,
      syncCloudPreferences,
      forceCloudSync,
      updateUserPassword,
      getExportBundle,
      restoreLocalPreviewBundle,
      resetLocalPreviewData,
      signOut,
    }),
    [
      mode,
      loading,
      userEmail,
      userDisplayName,
      userAvatar,
      motivationQuote,
      activeTab,
      navigateTab,
      quickExpenseOpen,
      hideBalances,
      toggleHideBalances,
      cycleStartDay,
      setCycleStartDay,
      monthlySavingsTarget,
      setMonthlySavingsTarget,
      telegramChatId,
      telegramEnabled,
      userTimezone,
      saveTelegramSettings,
      studySubjects,
      studyTopics,
      studySessions,
      weeklyReviews,
      wallets,
      financeCategories,
      transactions,
      tasks,
      routines,
      routineLogs,
      addTransaction,
      deleteTransaction,
      addTransfer,
      addWallet,
      updateWalletBalance,
      updateCategoryBudget,
      addStudySubject,
      deleteStudySubject,
      addStudyTopic,
      toggleStudyTopic,
      deleteStudyTopic,
      addStudySession,
      addTask,
      toggleTask,
      deleteTask,
      addRoutine,
      deleteRoutine,
      toggleRoutineToday,
      saveWeeklyReview,
      deleteWeeklyReview,
      updateUserProfile,
      updateUserAvatar,
      syncCloudPreferences,
      forceCloudSync,
      updateUserPassword,
      getExportBundle,
      restoreLocalPreviewBundle,
      resetLocalPreviewData,
      signOut,
    ]
  );

  return <LifeOSContext.Provider value={value}>{children}</LifeOSContext.Provider>;
}

export function useLifeOS() {
  const ctx = useContext(LifeOSContext);
  if (!ctx) {
    throw new Error("useLifeOS harus dipanggil di dalam LifeOSProvider");
  }
  return ctx;
}
