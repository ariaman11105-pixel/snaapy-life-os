import type { LifeOSDataBundle } from "@/types/database";
import { getTodayISO, getWeekStartISO } from "@/lib/format";
import { BUDGET_ENVELOPES, SAVINGS_CATEGORY_NAME } from "@/lib/finance";

export const DEFAULT_STARTER_WALLETS = [
  { name: "Rekening Utama", type: "bank" as const, initial_balance: 0, icon: "landmark", color: "#2563EB", is_default: true },
  { name: "E-Wallet / QRIS", type: "ewallet" as const, initial_balance: 0, icon: "smartphone", color: "#10B981", is_default: false },
  { name: "Tunai", type: "cash" as const, initial_balance: 0, icon: "banknote", color: "#F59E0B", is_default: false },
];

export const DEFAULT_STARTER_CATEGORIES = [
  ...BUDGET_ENVELOPES.map((env) => ({
    name: env.name,
    type: "expense" as const,
    icon: env.icon,
    color: env.color,
    monthly_budget: env.percent,
  })),
  { name: SAVINGS_CATEGORY_NAME, type: "expense" as const, icon: "piggy-bank", color: "#0D9488", monthly_budget: 0 },
  { name: "Uang Masuk Bulanan", type: "income" as const, icon: "briefcase", color: "#10B981", monthly_budget: 0 },
  { name: "Pemasukan Tambahan", type: "income" as const, icon: "sparkles", color: "#22C55E", monthly_budget: 0 },
];

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return getTodayISO(d);
}

/** Data sampel awal hanya untuk Mode Preview Lokal (sebelum Supabase dihubungkan) */
export function createLocalPreviewSeed(): LifeOSDataBundle {
  const today = getTodayISO();
  const weekStart = getWeekStartISO();
  const nowISO = new Date().toISOString();
  const uid = "local-preview-user";

  return {
    version: "1.0.0",
    exportedAt: nowISO,
    mode: "local-preview",
    wallets: [
      {
        id: "w-bca",
        user_id: uid,
        name: "Rekening Utama",
        type: "bank",
        initial_balance: 0,
        icon: "landmark",
        color: "#2563EB",
        is_default: true,
        created_at: nowISO,
      },
      {
        id: "w-qris",
        user_id: uid,
        name: "E-Wallet / QRIS",
        type: "ewallet",
        initial_balance: 0,
        icon: "smartphone",
        color: "#10B981",
        is_default: false,
        created_at: nowISO,
      },
      {
        id: "w-cash",
        user_id: uid,
        name: "Tunai",
        type: "cash",
        initial_balance: 0,
        icon: "banknote",
        color: "#F59E0B",
        is_default: false,
        created_at: nowISO,
      },
    ],
    financeCategories: [
      { id: "cat-wajib", user_id: uid, name: "Kebutuhan Wajib", type: "expense", icon: "home", color: "#2563EB", monthly_budget: 50, created_at: nowISO },
      { id: "cat-kuliah", user_id: uid, name: "Kebutuhan Kuliah", type: "expense", icon: "graduation-cap", color: "#7C3AED", monthly_budget: 15, created_at: nowISO },
      { id: "cat-nongkrong", user_id: uid, name: "Nongkrong & Jajan", type: "expense", icon: "coffee", color: "#D97706", monthly_budget: 20, created_at: nowISO },
      { id: "cat-darurat", user_id: uid, name: "Dana Darurat", type: "expense", icon: "shield-check", color: "#059669", monthly_budget: 15, created_at: nowISO },
      { id: "cat-tabungan-bulanan", user_id: uid, name: SAVINGS_CATEGORY_NAME, type: "expense", icon: "piggy-bank", color: "#0D9488", monthly_budget: 0, created_at: nowISO },
      { id: "cat-gaji", user_id: uid, name: "Uang Masuk Bulanan", type: "income", icon: "briefcase", color: "#10B981", monthly_budget: 0, created_at: nowISO },
      { id: "cat-bonus", user_id: uid, name: "Pemasukan Tambahan", type: "income", icon: "sparkles", color: "#22C55E", monthly_budget: 0, created_at: nowISO },
    ],
    transactions: [
      {
        id: "tx-1",
        user_id: uid,
        wallet_id: "w-bca",
        category_id: "cat-gaji",
        type: "income",
        transfer_to_wallet_id: null,
        amount: 2000000,
        note: "Uang bulanan siklus ini",
        transaction_date: `${daysAgoISO(2)}T09:00:00.000Z`,
        created_at: nowISO,
      },
      {
        id: "tx-2",
        user_id: uid,
        wallet_id: "w-qris",
        category_id: "cat-wajib",
        type: "expense",
        transfer_to_wallet_id: null,
        amount: 25000,
        note: "Makan siang nasi padang",
        transaction_date: `${today}T05:30:00.000Z`,
        created_at: nowISO,
      },
      {
        id: "tx-3",
        user_id: uid,
        wallet_id: "w-qris",
        category_id: "cat-nongkrong",
        type: "expense",
        transfer_to_wallet_id: null,
        amount: 28000,
        note: "Ngopi bareng teman",
        transaction_date: `${daysAgoISO(1)}T08:15:00.000Z`,
        created_at: nowISO,
      },
      {
        id: "tx-4",
        user_id: uid,
        wallet_id: "w-cash",
        category_id: "cat-kuliah",
        type: "expense",
        transfer_to_wallet_id: null,
        amount: 18000,
        note: "Print & jilid tugas makalah",
        transaction_date: `${daysAgoISO(1)}T11:00:00.000Z`,
        created_at: nowISO,
      },
      {
        id: "tx-5",
        user_id: uid,
        wallet_id: "w-bca",
        category_id: "cat-darurat",
        type: "expense",
        transfer_to_wallet_id: null,
        amount: 200000,
        note: "Sisihkan dana darurat awal bulan",
        transaction_date: `${daysAgoISO(2)}T10:00:00.000Z`,
        created_at: nowISO,
      },
    ],
    studySubjects: [
      {
        id: "sub-1",
        user_id: uid,
        name: "Fullstack Web (Next.js & SQL)",
        category: "skill",
        color: "#2563EB",
        target_minutes_weekly: 300,
        status: "active",
        created_at: nowISO,
      },
      {
        id: "sub-2",
        user_id: uid,
        name: "Bahasa Inggris & Komunikasi",
        category: "course",
        color: "#10B981",
        target_minutes_weekly: 180,
        status: "active",
        created_at: nowISO,
      },
    ],
    studyTopics: [
      { id: "top-1", subject_id: "sub-1", user_id: uid, title: "App Router & Server Components", is_completed: true, sort_order: 1, completed_at: nowISO, created_at: nowISO },
      { id: "top-2", subject_id: "sub-1", user_id: uid, title: "Desain Skema PostgreSQL + RLS", is_completed: true, sort_order: 2, completed_at: nowISO, created_at: nowISO },
      { id: "top-3", subject_id: "sub-1", user_id: uid, title: "Deploy Otomatis di Vercel", is_completed: false, sort_order: 3, completed_at: null, created_at: nowISO },
      { id: "top-4", subject_id: "sub-2", user_id: uid, title: "Latihan Speaking 15 Menit", is_completed: true, sort_order: 1, completed_at: nowISO, created_at: nowISO },
      { id: "top-5", subject_id: "sub-2", user_id: uid, title: "Rangkum 20 Kosakata Baru", is_completed: false, sort_order: 2, completed_at: null, created_at: nowISO },
    ],
    studySessions: [
      { id: "ses-1", subject_id: "sub-1", user_id: uid, duration_minutes: 50, session_date: daysAgoISO(2), notes: "Pahami konsep RLS Supabase", mood_rating: 5, created_at: nowISO },
      { id: "ses-2", subject_id: "sub-2", user_id: uid, duration_minutes: 35, session_date: daysAgoISO(1), notes: "Listening & shadowing podcast", mood_rating: 4, created_at: nowISO },
      { id: "ses-3", subject_id: "sub-1", user_id: uid, duration_minutes: 45, session_date: today, notes: "Bangun Personal Life OS", mood_rating: 5, created_at: nowISO },
    ],
    weeklyReviews: [],
    tasks: [
      {
        id: "tsk-1",
        user_id: uid,
        title: "Catat semua pengeluaran hari ini sebelum tidur",
        description: null,
        priority: "high",
        status: "todo",
        due_date: today,
        is_weekly_goal: false,
        week_start_date: null,
        completed_at: null,
        created_at: nowISO,
      },
      {
        id: "tsk-2",
        user_id: uid,
        title: "Selesaikan 1 sesi belajar fokus (45 menit)",
        description: null,
        priority: "medium",
        status: "done",
        due_date: today,
        is_weekly_goal: false,
        week_start_date: null,
        completed_at: nowISO,
        created_at: nowISO,
      },
      {
        id: "tsk-3",
        user_id: uid,
        title: "Jaga pengeluaran nongkrong di bawah jatah 20%",
        description: null,
        priority: "medium",
        status: "todo",
        due_date: null,
        is_weekly_goal: true,
        week_start_date: weekStart,
        completed_at: null,
        created_at: nowISO,
      },
    ],
    routines: [
      { id: "rt-1", user_id: uid, title: "Minum air putih & review jadwal hari ini", time_slot: "Pagi", days_of_week: [1, 2, 3, 4, 5, 6, 7], is_active: true, created_at: nowISO },
      { id: "rt-2", user_id: uid, title: "Sesi belajar minimal 30 menit", time_slot: "Sore", days_of_week: [1, 2, 3, 4, 5, 6, 7], is_active: true, created_at: nowISO },
      { id: "rt-3", user_id: uid, title: "Rekap pengeluaran & cek sisa pos harian", time_slot: "Malam", days_of_week: [1, 2, 3, 4, 5, 6, 7], is_active: true, created_at: nowISO },
    ],
    routineLogs: [
      { id: "rl-1", routine_id: "rt-1", user_id: uid, log_date: today, completed: true, created_at: nowISO },
    ],
  };
}
