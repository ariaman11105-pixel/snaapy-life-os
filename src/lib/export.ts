import type {
  FinanceCategory,
  LifeOSDataBundle,
  StudySession,
  StudySubject,
  Task,
  Transaction,
  Wallet,
} from "@/types/database";

const UTF8_BOM = "\uFEFF";

export function escapeCSVCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCSV(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const lines = [
    headers.map(escapeCSVCell).join(","),
    ...rows.map((row) => row.map(escapeCSVCell).join(",")),
  ];
  return UTF8_BOM + lines.join("\r\n");
}

export function buildFullJSONBackup(bundle: LifeOSDataBundle): string {
  return JSON.stringify(bundle, null, 2);
}

export function buildTransactionsCSV(
  transactions: Transaction[],
  wallets: Wallet[],
  categories: FinanceCategory[]
): string {
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const headers = ["Tanggal", "Tipe", "Nominal (IDR)", "Kategori", "Dompet", "Catatan"];
  const rows = transactions.map((tx) => [
    tx.transaction_date,
    tx.type,
    tx.amount,
    tx.category_id ? categoryMap.get(tx.category_id) ?? "-" : "-",
    walletMap.get(tx.wallet_id) ?? "-",
    tx.note ?? "",
  ]);

  return toCSV(headers, rows);
}

export function buildStudySessionsCSV(
  sessions: StudySession[],
  subjects: StudySubject[]
): string {
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const headers = ["Tanggal", "Mata Kuliah / Skill", "Durasi (Menit)", "Mood (1-5)", "Catatan"];
  const rows = sessions.map((s) => [
    s.session_date,
    subjectMap.get(s.subject_id) ?? "-",
    s.duration_minutes,
    s.mood_rating ?? "",
    s.notes ?? "",
  ]);
  return toCSV(headers, rows);
}

export function buildTasksCSV(tasks: Task[]): string {
  const headers = ["Judul Tugas", "Prioritas", "Status", "Target Tanggal", "Target Mingguan", "Selesai Pada"];
  const rows = tasks.map((t) => [
    t.title,
    t.priority,
    t.status,
    t.due_date ?? "",
    t.is_weekly_goal ? "Ya" : "Tidak",
    t.completed_at ?? "",
  ]);
  return toCSV(headers, rows);
}
