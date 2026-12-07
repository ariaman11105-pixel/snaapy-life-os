import type { FinanceCategory, Transaction, Wallet } from "@/types/database";
import { getTodayISO } from "./format";

export type EnvelopeKey = "wajib" | "kuliah" | "nongkrong" | "darurat";

export const SAVINGS_CATEGORY_NAME = "Tabungan Bulan Ini";

export interface BudgetEnvelopeSpec {
  key: EnvelopeKey;
  name: string;
  shortName: string;
  percent: number;
  icon: string;
  color: string;
  description: string;
  examples: string;
}

export const BUDGET_ENVELOPES: BudgetEnvelopeSpec[] = [
  {
    key: "wajib",
    name: "Kebutuhan Wajib",
    shortName: "Wajib",
    percent: 50,
    icon: "home",
    color: "#C27803",
    description: "Pengeluaran pokok bulanan",
    examples: "Kost, makan harian, listrik, transport, paket data",
  },
  {
    key: "kuliah",
    name: "Kebutuhan Kuliah",
    shortName: "Kuliah",
    percent: 15,
    icon: "graduation-cap",
    color: "#9D78C9",
    description: "Akademik, tugas & pengembangan diri",
    examples: "Print, buku, alat tulis, proyek, iuran kelas",
  },
  {
    key: "nongkrong",
    name: "Nongkrong & Jajan",
    shortName: "Nongkrong",
    percent: 20,
    icon: "coffee",
    color: "#DF6B3B",
    description: "Hiburan, sosial & self-reward",
    examples: "Ngopi, makan bareng teman, camilan, nonton",
  },
  {
    key: "darurat",
    name: "Dana Darurat",
    shortName: "Darurat",
    percent: 15,
    icon: "shield-check",
    color: "#10B981",
    description: "Jaring pengaman & kebutuhan mendadak",
    examples: "Kesehatan, perbaikan mendesak, cadangan darurat",
  },
];

export interface BillingCycle {
  startDay: number;
  startISO: string; // YYYY-MM-DD (inclusive)
  endISO: string; // YYYY-MM-DD (inclusive)
  label: string; // mis. "25 Nov – 24 Des 2026"
  isCurrent: boolean;
}

export interface EnvelopeBreakdown {
  spec: BudgetEnvelopeSpec;
  categoryId: string | null;
  allocated: number;
  spent: number;
  remaining: number;
  usedPercent: number;
  status: "safe" | "warning" | "over";
  transactions: Transaction[];
}

export interface CycleFinanceReport {
  cycle: BillingCycle;
  grossBase: number; // Total dana sebelum dikurangi Tabungan Bulan Ini
  budgetBase: number; // Saldo "Dasar" bersih setelah dikurangi Tabungan Bulan Ini
  usingWalletFallback: boolean;
  totalIncome: number;
  totalExpense: number; // Pengeluaran 4 pos + unassigned (di luar Tabungan Bulan Ini terpisah)
  totalMonthlySavings: number; // Komponen ke-5 terpisah: Tabungan Bulan Ini
  allTimeSavingsTotal: number;
  savingsCategoryId: string | null;
  savingsTransactions: Transaction[];
  remainingBalance: number;
  incomeTransactions: Transaction[];
  expenseTransactions: Transaction[];
  transferTransactions: Transaction[];
  envelopes: EnvelopeBreakdown[];
  unassignedExpenses: Transaction[];
}

export interface DailySpendBar {
  dateISO: string;
  label: string;
  amount: number;
  isToday: boolean;
}

export interface StudentDailyInsights {
  daysRemainingInCycle: number;
  totalCycleDays: number;
  daysElapsedInCycle: number;
  spentToday: number;
  dailySafeLimit: number;
  remainingTodayAllowance: number;
  emergencyAllocated: number;
  emergencySaved: number;
  emergencyGap: number;
  last7Days: DailySpendBar[];
}

export interface WalletWithBalance extends Wallet {
  current_balance: number;
}

export interface BudgetProgress {
  category: FinanceCategory;
  spent: number;
  budget: number;
  percent: number;
  status: "safe" | "warning" | "over";
}

export interface MonthlyFinanceSummary {
  monthKey: string;
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  totalBudget: number;
  budgetUsedPercent: number;
}

function clampCycleDay(day: number): number {
  if (!Number.isFinite(day)) return 1;
  return Math.max(1, Math.min(28, Math.round(day)));
}

function formatShortDayMonth(date: Date, includeYear = false): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(date);
}

/**
 * Menghitung rentang siklus tanggal bulanan.
 * Contoh: startDay = 25, hari ini = 3 Des 2026 -> 25 Nov 2026 s.d. 24 Des 2026.
 */
export function getBillingCycle(
  cycleStartDay: number,
  offsetCycles = 0,
  referenceDate: Date = new Date()
): BillingCycle {
  const startDay = clampCycleDay(cycleStartDay);
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();
  const refDay = referenceDate.getDate();

  let baseMonthOffset = refDay >= startDay ? 0 : -1;
  baseMonthOffset += offsetCycles;

  const startDate = new Date(refYear, refMonth + baseMonthOffset, startDay);
  const nextStartDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth() + 1,
    startDay
  );
  const endDate = new Date(
    nextStartDate.getFullYear(),
    nextStartDate.getMonth(),
    nextStartDate.getDate() - 1
  );

  const sameYear = startDate.getFullYear() === endDate.getFullYear();
  const label = `${formatShortDayMonth(startDate, !sameYear)} – ${formatShortDayMonth(endDate, true)}`;

  return {
    startDay,
    startISO: getTodayISO(startDate),
    endISO: getTodayISO(endDate),
    label,
    isCurrent: offsetCycles === 0,
  };
}

export function isMonthlySavingsCategory(categoryName: string): boolean {
  const norm = categoryName.trim().toLowerCase();
  if (norm === SAVINGS_CATEGORY_NAME.toLowerCase() || norm === "tabungan bulan ini") return true;
  return (norm.includes("tabungan") || norm.includes("savings")) && !norm.includes("darurat") && !norm.includes("emergency");
}

export function matchEnvelopeKey(categoryName: string): EnvelopeKey | null {
  if (isMonthlySavingsCategory(categoryName)) return null;
  const norm = categoryName.trim().toLowerCase();
  if (
    norm.includes("wajib") ||
    norm.includes("essential") ||
    norm.includes("makan") ||
    norm.includes("transport") ||
    norm.includes("tagihan")
  ) {
    return "wajib";
  }
  if (
    norm.includes("kuliah") ||
    norm.includes("college") ||
    norm.includes("edukasi") ||
    norm.includes("buku") ||
    norm.includes("kampus")
  ) {
    return "kuliah";
  }
  if (
    norm.includes("nongkrong") ||
    norm.includes("hangout") ||
    norm.includes("snack") ||
    norm.includes("jajan") ||
    norm.includes("kopi") ||
    norm.includes("belanja")
  ) {
    return "nongkrong";
  }
  if (norm.includes("darurat") || norm.includes("emergency") || norm.includes("invest")) {
    return "darurat";
  }
  return null;
}

export function computeCycleFinanceReport(
  transactions: Transaction[],
  categories: FinanceCategory[],
  cycle: BillingCycle,
  fallbackWalletBalance = 0
): CycleFinanceReport {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const envelopeCategoryId = new Map<EnvelopeKey, string>();
  for (const spec of BUDGET_ENVELOPES) {
    const exact =
      categories.find(
        (c) => c.type === "expense" && c.name.trim().toLowerCase() === spec.name.toLowerCase()
      ) ??
      categories.find(
        (c) => c.type === "expense" && matchEnvelopeKey(c.name) === spec.key
      );
    if (exact) {
      envelopeCategoryId.set(spec.key, exact.id);
    }
  }

  const savingsCategory = categories.find(
    (c) => c.type === "expense" && isMonthlySavingsCategory(c.name)
  );

  const allTimeSavingsTotal = transactions
    .filter((tx) => {
      if (tx.type !== "expense" || !tx.category_id) return false;
      const cat = categoryMap.get(tx.category_id);
      return cat ? isMonthlySavingsCategory(cat.name) : false;
    })
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

  const cycleTx = transactions
    .filter((tx) => {
      const d = tx.transaction_date.slice(0, 10);
      return d >= cycle.startISO && d <= cycle.endISO;
    })
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));

  const incomeTransactions = cycleTx.filter((tx) => tx.type === "income");
  const transferTransactions = cycleTx.filter((tx) => tx.type === "transfer");
  const allCycleExpenses = cycleTx.filter((tx) => tx.type === "expense");

  const savingsTransactions: Transaction[] = [];
  const expenseTransactions: Transaction[] = [];

  for (const tx of allCycleExpenses) {
    const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
    if (cat && isMonthlySavingsCategory(cat.name)) {
      savingsTransactions.push(tx);
    } else {
      expenseTransactions.push(tx);
    }
  }

  const totalIncome = incomeTransactions.reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0
  );
  const totalExpense = expenseTransactions.reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0
  );
  const totalMonthlySavings = savingsTransactions.reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0
  );

  const txByEnvelope: Record<EnvelopeKey, Transaction[]> = {
    wajib: [],
    kuliah: [],
    nongkrong: [],
    darurat: [],
  };
  const unassignedExpenses: Transaction[] = [];

  for (const tx of expenseTransactions) {
    const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
    const key = cat ? matchEnvelopeKey(cat.name) : null;
    if (key) {
      txByEnvelope[key].push(tx);
    } else {
      unassignedExpenses.push(tx);
    }
  }

  // Tabungan Bulan Ini terhubung sebagai PENGURANG saldo "Dasar" sebelum dibagi 50/15/20/15!
  const usingWalletFallback = totalIncome === 0 && fallbackWalletBalance > 0;
  const grossBase =
    totalIncome > 0
      ? totalIncome
      : usingWalletFallback
        ? Math.max(0, fallbackWalletBalance) + totalExpense + totalMonthlySavings
        : 0;

  const budgetBase = Math.max(0, grossBase - totalMonthlySavings);

  const envelopes: EnvelopeBreakdown[] = BUDGET_ENVELOPES.map((spec) => {
    const allocated = Math.round((budgetBase * spec.percent) / 100);
    const list = txByEnvelope[spec.key];
    const spent = list.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
    const remaining = allocated - spent;
    const usedPercent =
      allocated > 0 ? Math.round((spent / allocated) * 100) : spent > 0 ? 100 : 0;

    let status: EnvelopeBreakdown["status"] = "safe";
    if (allocated === 0 && spent > 0) {
      status = "over";
    } else if (usedPercent >= 100) {
      status = "over";
    } else if (usedPercent >= 80) {
      status = "warning";
    }

    return {
      spec,
      categoryId: envelopeCategoryId.get(spec.key) ?? null,
      allocated,
      spent,
      remaining,
      usedPercent,
      status,
      transactions: list,
    };
  });

  return {
    cycle,
    grossBase,
    budgetBase,
    usingWalletFallback,
    totalIncome,
    totalExpense,
    totalMonthlySavings,
    allTimeSavingsTotal,
    savingsCategoryId: savingsCategory?.id ?? null,
    savingsTransactions,
    remainingBalance: budgetBase - totalExpense,
    incomeTransactions,
    expenseTransactions,
    transferTransactions,
    envelopes,
    unassignedExpenses,
  };
}

function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function diffDaysInclusive(startISO: string, endISO: string): number {
  const a = parseISODateLocal(startISO);
  const b = parseISODateLocal(endISO);
  const ms = b.getTime() - a.getTime();
  return Math.max(1, Math.round(ms / 86400000) + 1);
}

/**
 * Menghitung insight harian mahasiswa:
 * - Batas aman pengeluaran per hari (berdasarkan sisa 3 pos hidup: Wajib 50% + Kuliah 15% + Nongkrong 20%)
 * - Status Dana Darurat 15%
 * - Tren pengeluaran 7 hari terakhir (di luar Dana Darurat & Tabungan terpisah)
 */
export function computeStudentDailyInsights(
  report: CycleFinanceReport,
  allTransactions: Transaction[],
  categories: FinanceCategory[],
  todayISO: string = getTodayISO()
): StudentDailyInsights {
  const totalCycleDays = diffDaysInclusive(report.cycle.startISO, report.cycle.endISO);

  let daysRemainingInCycle = totalCycleDays;
  let daysElapsedInCycle = 1;

  if (todayISO < report.cycle.startISO) {
    daysRemainingInCycle = totalCycleDays;
    daysElapsedInCycle = 0;
  } else if (todayISO > report.cycle.endISO) {
    daysRemainingInCycle = 1;
    daysElapsedInCycle = totalCycleDays;
  } else {
    daysRemainingInCycle = diffDaysInclusive(todayISO, report.cycle.endISO);
    daysElapsedInCycle = diffDaysInclusive(report.cycle.startISO, todayISO);
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const livingEnvelopes = report.envelopes.filter((e) => e.spec.key !== "darurat");
  const livingAllocated = livingEnvelopes.reduce((s, e) => s + e.allocated, 0);
  const livingSpent = livingEnvelopes.reduce((s, e) => s + e.spent, 0);
  const livingRemaining = Math.max(0, livingAllocated - livingSpent);

  const isNonConsumption = (catId: string | null) => {
    if (!catId) return false;
    const cat = categoryMap.get(catId);
    if (!cat) return false;
    return isMonthlySavingsCategory(cat.name) || matchEnvelopeKey(cat.name) === "darurat";
  };

  const spentToday = allTransactions
    .filter((tx) => {
      if (tx.type !== "expense") return false;
      if (tx.transaction_date.slice(0, 10) !== todayISO) return false;
      return !isNonConsumption(tx.category_id);
    })
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

  const livingBeforeToday = livingRemaining + spentToday;
  const dailySafeLimit =
    livingBeforeToday > 0 ? Math.floor(livingBeforeToday / daysRemainingInCycle) : 0;
  const remainingTodayAllowance = dailySafeLimit - spentToday;

  const daruratEnv = report.envelopes.find((e) => e.spec.key === "darurat");
  const emergencyAllocated = daruratEnv?.allocated ?? 0;
  const emergencySaved = daruratEnv?.spent ?? 0;
  const emergencyGap = Math.max(0, emergencyAllocated - emergencySaved);

  const todayDate = parseISODateLocal(todayISO);
  const spendByDate = new Map<string, number>();
  for (const tx of allTransactions) {
    if (tx.type !== "expense") continue;
    if (isNonConsumption(tx.category_id)) continue;
    const d = tx.transaction_date.slice(0, 10);
    spendByDate.set(d, (spendByDate.get(d) ?? 0) + (Number(tx.amount) || 0));
  }

  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const last7Days: DailySpendBar[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - i);
    const iso = getTodayISO(dt);
    last7Days.push({
      dateISO: iso,
      label: dayNames[dt.getDay()],
      amount: spendByDate.get(iso) ?? 0,
      isToday: iso === todayISO,
    });
  }

  return {
    daysRemainingInCycle,
    totalCycleDays,
    daysElapsedInCycle,
    spentToday,
    dailySafeLimit,
    remainingTodayAllowance,
    emergencyAllocated,
    emergencySaved,
    emergencyGap,
    last7Days,
  };
}

export function computeWalletBalances(
  wallets: Wallet[],
  transactions: Transaction[]
): WalletWithBalance[] {
  const map = new Map<string, number>();
  for (const w of wallets) {
    map.set(w.id, Number(w.initial_balance) || 0);
  }

  for (const tx of transactions) {
    const amount = Number(tx.amount) || 0;
    if (tx.type === "income") {
      map.set(tx.wallet_id, (map.get(tx.wallet_id) ?? 0) + amount);
    } else if (tx.type === "expense") {
      map.set(tx.wallet_id, (map.get(tx.wallet_id) ?? 0) - amount);
    } else if (tx.type === "transfer") {
      map.set(tx.wallet_id, (map.get(tx.wallet_id) ?? 0) - amount);
      if (tx.transfer_to_wallet_id) {
        map.set(
          tx.transfer_to_wallet_id,
          (map.get(tx.transfer_to_wallet_id) ?? 0) + amount
        );
      }
    }
  }

  return wallets.map((w) => ({
    ...w,
    current_balance: map.get(w.id) ?? Number(w.initial_balance) ?? 0,
  }));
}

export function computeMonthlyFinanceSummary(
  transactions: Transaction[],
  categories: FinanceCategory[],
  monthKey: string
): MonthlyFinanceSummary {
  const monthlyTx = transactions.filter(
    (tx) => tx.transaction_date.slice(0, 7) === monthKey
  );

  let totalIncome = 0;
  let totalExpense = 0;

  for (const tx of monthlyTx) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === "income") totalIncome += amt;
    if (tx.type === "expense") totalExpense += amt;
  }

  const totalBudget = categories
    .filter((c) => c.type === "expense")
    .reduce((sum, c) => sum + (Number(c.monthly_budget) || 0), 0);

  const budgetUsedPercent =
    totalBudget > 0 ? Math.round((totalExpense / totalBudget) * 100) : 0;

  return {
    monthKey,
    totalIncome,
    totalExpense,
    netCashFlow: totalIncome - totalExpense,
    totalBudget,
    budgetUsedPercent,
  };
}

export function computeBudgetProgress(
  categories: FinanceCategory[],
  transactions: Transaction[],
  monthKey: string
): BudgetProgress[] {
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (
      tx.type === "expense" &&
      tx.category_id &&
      tx.transaction_date.slice(0, 7) === monthKey
    ) {
      spentByCategory.set(
        tx.category_id,
        (spentByCategory.get(tx.category_id) ?? 0) + (Number(tx.amount) || 0)
      );
    }
  }

  return categories
    .filter((c) => c.type === "expense" && c.monthly_budget > 0)
    .map((category) => {
      const spent = spentByCategory.get(category.id) ?? 0;
      const budget = Number(category.monthly_budget) || 0;
      const percent = budget > 0 ? Math.round((spent / budget) * 100) : 0;
      const status: BudgetProgress["status"] =
        percent >= 100 ? "over" : percent >= 80 ? "warning" : "safe";

      return { category, spent, budget, percent, status };
    })
    .sort((a, b) => b.percent - a.percent);
}
