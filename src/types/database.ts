export type StudyCategory = "course" | "skill";
export type StudyStatus = "active" | "completed" | "archived";

export interface StudySubject {
  id: string;
  user_id: string;
  name: string;
  category: StudyCategory;
  color: string;
  target_minutes_weekly: number;
  status: StudyStatus;
  created_at: string;
  updated_at?: string;
}

export interface StudyTopic {
  id: string;
  subject_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
}

export interface StudySession {
  id: string;
  subject_id: string;
  user_id: string;
  duration_minutes: number;
  session_date: string; // YYYY-MM-DD
  notes: string | null;
  mood_rating: number | null;
  created_at: string;
}

export interface WeeklyReview {
  id: string;
  user_id: string;
  week_start_date: string;
  wins: string | null;
  blockers: string | null;
  next_focus: string | null;
  rating: number | null;
  created_at: string;
}

export type WalletType = "cash" | "bank" | "ewallet" | "savings";
export type FinanceType = "income" | "expense";
export type TransactionType = "income" | "expense" | "transfer";

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  type: WalletType;
  initial_balance: number;
  icon: string;
  color: string;
  is_default: boolean;
  created_at: string;
}

export interface FinanceCategory {
  id: string;
  user_id: string;
  name: string;
  type: FinanceType;
  icon: string;
  color: string;
  monthly_budget: number;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  wallet_id: string;
  category_id: string | null;
  type: TransactionType;
  transfer_to_wallet_id: string | null;
  amount: number;
  note: string | null;
  transaction_date: string; // ISO string
  created_at: string;
}

export type TaskPriority = "high" | "medium" | "low";
export type TaskStatus = "todo" | "done";

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null; // YYYY-MM-DD
  is_weekly_goal: boolean;
  week_start_date: string | null; // YYYY-MM-DD
  completed_at: string | null;
  created_at: string;
}

export interface Routine {
  id: string;
  user_id: string;
  title: string;
  time_slot: string;
  days_of_week: number[];
  is_active: boolean;
  created_at: string;
}

export interface RoutineLog {
  id: string;
  routine_id: string;
  user_id: string;
  log_date: string; // YYYY-MM-DD
  completed: boolean;
  created_at: string;
}

export interface SubjectMeta {
  priority: TaskPriority;
  deadline: string; // YYYY-MM-DD or ""
  targetSessions?: number; // target sesi Pomodoro default untuk materi (1..20)
  topicSessions?: Record<string, number>; // target sesi per bab (key: topic.id / normalized title)
}

export interface MotivationQuoteConfig {
  quote: string;
  subtitle: string;
}

export interface QuickNoteItem {
  id: string;
  content: string;
  pinned: boolean;
  createdAt: string;
}

export interface LifeOSLocalExtras {
  cycleStartDay?: number;
  monthlySavingsTarget?: number;
  dailyGoalHours?: number;
  rewardMode?: "missions" | "hours";
  selfRewardTitle?: string;
  cityScene?: "auto" | "night" | "avenue" | "sunset" | "krakow";
  chimeMuted?: boolean;
  displayName?: string;
  avatarDataUrl?: string;
  motivationQuote?: MotivationQuoteConfig;
  quickNotes?: QuickNoteItem[];
  customPomodoro?: {
    studyMins: number;
    breakMins: number;
  };
  missions?: {
    id: string;
    title: string;
    targetSessions: number;
    completedSessions: number;
    subjectId?: string;
    topicId?: string;
  }[];
  subjectMetaMap?: Record<string, SubjectMeta>;
  timeBlocksByDate?: Record<
    string,
    {
      id: string;
      hour: number;
      title: string;
      category: "study" | "personal";
      completed: boolean;
    }[]
  >;
}

export interface LifeOSDataBundle {
  version: string;
  exportedAt: string;
  mode: "supabase" | "local-preview";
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
  extras?: LifeOSLocalExtras;
}
