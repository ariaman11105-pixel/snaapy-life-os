"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCog,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Eye,
  EyeOff,
  Plus,
  ReceiptText,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  BUDGET_ENVELOPES,
  computeCycleFinanceReport,
  computeStudentDailyInsights,
  computeWalletBalances,
  getBillingCycle,
  type EnvelopeKey,
} from "@/lib/finance";
import {
  formatDateID,
  formatIDR,
  formatMoney,
  getTodayISO,
  parseRupiahInput,
} from "@/lib/format";
import { WalletsSection } from "@/components/finance/WalletsSection";
import { MonthlySavingsSection } from "@/components/finance/MonthlySavingsSection";
import {
  HistoryChartSection,
  type HistoryFilterKey,
} from "@/components/finance/HistoryChartSection";
import { SetAsideModal } from "@/components/finance/SetAsideModal";
import { hapticSuccess } from "@/lib/haptics";

const QUICK_INCOME_PRESETS = [500000, 1000000, 1500000, 2000000];
const QUICK_EXPENSE_PRESETS = [15000, 25000, 50000, 100000];

export function FinanceView() {
  const {
    wallets,
    financeCategories,
    transactions,
    cycleStartDay,
    hideBalances,
    toggleHideBalances,
    setCycleStartDay,
    addTransaction,
    deleteTransaction,
  } = useLifeOS();
  const { toast } = useToast();

  const [cycleOffset, setCycleOffset] = useState(0);
  const [showCycleSettings, setShowCycleSettings] = useState(false);
  const [cycleDayDraft, setCycleDayDraft] = useState(String(cycleStartDay));

  // Quick Expense Drawer (right on Finance page!)
  const [showExpensePanel, setShowExpensePanel] = useState(false);
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expAmountRaw, setExpAmountRaw] = useState("");
  const [expEnvelopeKey, setExpEnvelopeKey] = useState<EnvelopeKey>("wajib");
  const [expWalletId, setExpWalletId] = useState("");
  const [expNote, setExpNote] = useState("");
  const [savingExpense, setSavingExpense] = useState(false);

  // Quick Income Drawer
  const [showIncomePanel, setShowIncomePanel] = useState(false);
  const [incomeDate, setIncomeDate] = useState(getTodayISO());
  const [incomeAmountRaw, setIncomeAmountRaw] = useState("");
  const [incomeWalletId, setIncomeWalletId] = useState("");
  const [incomeNote, setIncomeNote] = useState("");
  const [savingIncome, setSavingIncome] = useState(false);

  const [selectedPosKey, setSelectedPosKey] = useState<EnvelopeKey | null>(
    null
  );
  const [setAsideTarget, setSetAsideTarget] = useState<{
    key: EnvelopeKey;
    suggestedAmount?: number;
  } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterKey>("all");

  function scrollToFinanceSection(id: string) {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const defaultWalletId = useMemo(
    () => (wallets.find((w) => w.is_default) ?? wallets[0])?.id ?? "",
    [wallets]
  );

  useEffect(() => {
    if (!incomeWalletId && defaultWalletId) setIncomeWalletId(defaultWalletId);
    if (!expWalletId && defaultWalletId) setExpWalletId(defaultWalletId);
  }, [defaultWalletId, incomeWalletId, expWalletId]);

  const walletBalances = useMemo(
    () => computeWalletBalances(wallets, transactions),
    [wallets, transactions]
  );

  const totalWalletBalance = useMemo(
    () => walletBalances.reduce((sum, w) => sum + w.current_balance, 0),
    [walletBalances]
  );

  const activeCycle = useMemo(
    () => getBillingCycle(cycleStartDay, cycleOffset),
    [cycleStartDay, cycleOffset]
  );

  const report = useMemo(
    () =>
      computeCycleFinanceReport(
        transactions,
        financeCategories,
        activeCycle,
        totalWalletBalance
      ),
    [transactions, financeCategories, activeCycle, totalWalletBalance]
  );

  const studentInsights = useMemo(
    () => computeStudentDailyInsights(report, transactions, financeCategories),
    [report, transactions, financeCategories]
  );

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const incomeCategoryId = useMemo(
    () => financeCategories.find((c) => c.type === "income")?.id ?? null,
    [financeCategories]
  );

  const categoryMap = useMemo(
    () => new Map(financeCategories.map((c) => [c.id, c])),
    [financeCategories]
  );

  const filteredHistory = useMemo(() => {
    if (historyFilter === "income") return report.incomeTransactions;
    if (historyFilter === "transfer") return report.transferTransactions;
    if (historyFilter === "savings") return report.savingsTransactions;
    if (historyFilter === "all") {
      return [
        ...report.incomeTransactions,
        ...report.expenseTransactions,
        ...report.savingsTransactions,
        ...report.transferTransactions,
      ].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
    }
    const env = report.envelopes.find((e) => e.spec.key === historyFilter);
    return env?.transactions ?? [];
  }, [report, historyFilter]);

  const incomeAmountValue = parseRupiahInput(incomeAmountRaw);
  const expAmountValue = parseRupiahInput(expAmountRaw);

  async function handleSaveCycleDay(e: React.FormEvent) {
    e.preventDefault();
    const num = Number.parseInt(cycleDayDraft, 10);
    if (!Number.isFinite(num) || num < 1 || num > 28) {
      toast("Pilih tanggal mulai siklus antara 1 sampai 28.", "error");
      return;
    }
    await setCycleStartDay(num);
    setCycleOffset(0);
    setShowCycleSettings(false);
    toast(`Siklus bulanan diatur mulai tanggal ${num}.`, "success");
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    if (expAmountValue <= 0) {
      toast("Masukkan nominal pengeluaran terlebih dahulu.", "error");
      return;
    }
    const targetWallet = expWalletId || defaultWalletId;
    if (!targetWallet) {
      toast("Tambahkan minimal 1 dompet terlebih dahulu.", "error");
      return;
    }
    const targetEnv = report.envelopes.find(
      (ev) => ev.spec.key === expEnvelopeKey
    );
    const catId =
      targetEnv?.categoryId ??
      financeCategories.find(
        (c) =>
          c.type === "expense" &&
          c.name.trim().toLowerCase() === targetEnv?.spec.name.toLowerCase()
      )?.id ??
      null;

    setSavingExpense(true);
    const ok = await addTransaction({
      type: "expense",
      amount: expAmountValue,
      wallet_id: targetWallet,
      category_id: catId,
      note: expNote.trim(),
      transaction_date: expDate,
    });
    setSavingExpense(false);

    if (ok) {
      hapticSuccess();
      toast(
        `Tercatat -${formatIDR(expAmountValue)} di ${targetEnv?.spec.shortName ?? "Pengeluaran"}.`,
        "success"
      );
      setExpAmountRaw("");
      setExpNote("");
      setShowExpensePanel(false);
    }
  }

  async function handleSaveIncome(e: React.FormEvent) {
    e.preventDefault();
    if (incomeAmountValue <= 0) {
      toast("Masukkan nominal pemasukan terlebih dahulu.", "error");
      return;
    }
    const targetWallet = incomeWalletId || defaultWalletId;
    if (!targetWallet) {
      toast("Tambahkan minimal 1 dompet terlebih dahulu.", "error");
      return;
    }
    setSavingIncome(true);
    const ok = await addTransaction({
      type: "income",
      amount: incomeAmountValue,
      wallet_id: targetWallet,
      category_id: incomeCategoryId,
      note: incomeNote.trim() || "Uang Bulanan",
      transaction_date: incomeDate,
    });
    setSavingIncome(false);

    if (ok) {
      hapticSuccess();
      toast(
        `Pemasukan +${formatIDR(incomeAmountValue)} tercatat & dibagi ke 4 pos anggaran.`,
        "success"
      );
      setIncomeAmountRaw("");
      setIncomeNote("");
      setShowIncomePanel(false);
    }
  }

  function handleSelectPercentageSegment(key: EnvelopeKey) {
    setSelectedPosKey(key);
    setHistoryFilter(key);
    document
      .getElementById(`pos-card-${key}`)
      ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  const usedTotalPercent =
    report.budgetBase > 0
      ? Math.min(100, Math.round((report.totalExpense / report.budgetBase) * 100))
      : 0;

  const cycleTimePercent = Math.min(
    100,
    Math.round(
      (studentInsights.daysElapsedInCycle /
        Math.max(1, studentInsights.totalCycleDays)) *
        100
    )
  );

  const livingRemainingTotal = report.envelopes
    .filter((e) => e.spec.key !== "darurat")
    .reduce((sum, e) => sum + Math.max(0, e.remaining), 0);

  const safeArcLength = Math.PI * 84;
  const todaySpendRatio =
    studentInsights.dailySafeLimit > 0
      ? Math.min(1, studentInsights.spentToday / studentInsights.dailySafeLimit)
      : studentInsights.spentToday > 0
        ? 1
        : 0;
  const todaySpendPct =
    studentInsights.dailySafeLimit > 0
      ? Math.round(
          (studentInsights.spentToday / studentInsights.dailySafeLimit) * 100
        )
      : 0;
  const safeArcOffset = safeArcLength * (1 - todaySpendRatio);
  const isOverDailySafe =
    studentInsights.dailySafeLimit > 0 &&
    studentInsights.spentToday > studentInsights.dailySafeLimit;

  const activeSetAsideEnv = setAsideTarget
    ? report.envelopes.find((ev) => ev.spec.key === setAsideTarget.key) ?? null
    : null;

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Open Editorial Masthead — Mobile-First Luxury Wealth Header */}
      <header className="space-y-4 pb-4 border-b border-amber-200/15">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h1 className="font-display text-2xl sm:text-[30px] font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] leading-tight">
              Keuangan Bulanan
            </h1>
            <p className="text-xs sm:text-[14.5px] italic text-amber-100/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
              Kelola Keuanganmu Lebih Bijak
            </p>
          </div>

          {/* Utility Orbs: Privacy Eye + Cycle Day */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleHideBalances}
              title={
                hideBalances
                  ? "Tampilkan nominal saldo"
                  : "Sembunyikan nominal saldo (Mode Privasi)"
              }
              aria-label={hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"}
              className={`h-9 w-9 rounded-full border flex items-center justify-center transition-all active:scale-[0.94] ${
                hideBalances
                  ? "bg-amber-500/20 border-amber-300/50 text-amber-200"
                  : "bg-black/45 hover:bg-black/60 border-white/15 text-stone-200"
              }`}
            >
              {hideBalances ? (
                <EyeOff className="h-4 w-4 text-[#F59E0B]" />
              ) : (
                <Eye className="h-4 w-4 text-[#F59E0B]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCycleDayDraft(String(cycleStartDay));
                setShowCycleSettings((prev) => !prev);
                setShowExpensePanel(false);
                setShowIncomePanel(false);
              }}
              className={`h-9 rounded-full border px-3 text-[12.5px] font-semibold flex items-center gap-1.5 tabular-nums transition-all active:scale-[0.96] ${
                showCycleSettings
                  ? "bg-amber-500/20 border-amber-300/50 text-amber-100"
                  : "bg-black/45 hover:bg-black/60 border-white/15 text-amber-50"
              }`}
            >
              <CalendarCog className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Tgl {cycleStartDay}</span>
            </button>
          </div>
        </div>

        {/* Thumb-Friendly Primary Action Pills (Side-by-Side on Mobile!) */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setExpDate(getTodayISO());
              setShowExpensePanel((prev) => !prev);
              setShowIncomePanel(false);
              setShowCycleSettings(false);
            }}
            className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 px-4 py-2.5 text-xs font-bold text-stone-950 flex items-center justify-center gap-1.5 shadow-[0_6px_22px_-6px_rgba(245,158,11,0.65)] transition-all active:scale-[0.96]"
          >
            {showExpensePanel ? (
              <X className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
            )}
            <span>Pengeluaran</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIncomeDate(getTodayISO());
              setShowIncomePanel((prev) => !prev);
              setShowExpensePanel(false);
              setShowCycleSettings(false);
            }}
            className={`rounded-full border px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.96] ${
              showIncomePanel
                ? "bg-emerald-500/25 border-emerald-400/55 text-emerald-100"
                : "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/35 text-emerald-200"
            }`}
          >
            {showIncomePanel ? (
              <X className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ArrowDownLeft className="h-4 w-4 stroke-[2.5]" />
            )}
            <span>Pemasukan</span>
          </button>

          {/* Compact Jump Pills on Desktop / Horizontal Scroll Below on Mobile */}
          <div className="col-span-2 sm:ml-auto flex items-center gap-1.5 overflow-x-auto pt-0.5 sm:pt-0">
            {(
              [
                { id: "fin-cycle", label: "Batas Aman" },
                { id: "fin-wallets", label: "Dompet" },
                { id: "fin-envelopes", label: "Pos 50/15/20/15" },
                { id: "fin-savings", label: "Tabungan" },
                { id: "fin-history", label: "Riwayat" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToFinanceSection(item.id)}
                className="rounded-full bg-black/40 hover:bg-amber-500/15 border border-white/12 hover:border-amber-300/40 px-3 py-1.5 text-[12px] font-medium text-stone-300 hover:text-amber-100 whitespace-nowrap transition-colors shrink-0"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Expandable Cycle Day Pill Drawer */}
      {showCycleSettings && (
        <form
          onSubmit={handleSaveCycleDay}
          className="rounded-[28px] bg-black/48 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-tab-enter"
        >
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-white">
              Tanggal Mulai Siklus Bulanan (1 – 28)
            </p>
            <p className="text-[12.5px] text-stone-300/85">
              Jika uang bulanan masuk tgl <strong className="text-amber-200">25</strong>, siklus dihitung dari 25 bulan lalu ke 24 bulan ini.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="number"
              min={1}
              max={28}
              value={cycleDayDraft}
              onChange={(e) => setCycleDayDraft(e.target.value)}
              aria-label="Tanggal mulai siklus"
              className="w-20 rounded-full bg-black/50 border border-[#F59E0B]/50 px-3 py-2 text-sm font-bold text-center text-white tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 px-4 py-2 text-xs font-bold transition-all active:scale-[0.97]"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={() => setShowCycleSettings(false)}
              className="h-9 w-9 rounded-full bg-white/[0.08] border border-white/15 flex items-center justify-center text-stone-200"
              aria-label="Tutup pengaturan siklus"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* Expandable Quick Expense Zen Wallet Drawer */}
      {showExpensePanel && (
        <form
          id="fin-expense-drawer"
          onSubmit={handleSaveExpense}
          className="relative overflow-hidden rounded-[26px] bg-black/40 border border-amber-200/35 shadow-[0_18px_46px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-3 animate-tab-enter scroll-mt-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[6px] rounded-[24px] border border-dashed border-amber-200/14"
          />
          <div className="relative flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Catat Pengeluaran Cepat
              </h2>
              <p className="text-[12.5px] text-stone-300/85">
                Langsung memotong dompet &amp; amplop anggaran pilihanmu
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExpensePanel(false)}
              className="h-8 w-8 rounded-full bg-white/[0.08] flex items-center justify-center text-stone-200"
              aria-label="Tutup form pengeluaran"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Preset Nominal Pills */}
          <div className="relative grid grid-cols-4 gap-1.5">
            {QUICK_EXPENSE_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setExpAmountRaw(String(amt))}
                className="rounded-full bg-black/45 hover:bg-amber-500/20 border border-white/12 hover:border-amber-300/45 py-1.5 text-[12.5px] font-semibold text-stone-100 hover:text-amber-200 tabular-nums transition-all active:scale-[0.95]"
              >
                {amt / 1000}k
              </button>
            ))}
          </div>

          {/* Envelope Selector Pills */}
          <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {BUDGET_ENVELOPES.map((env) => {
              const active = expEnvelopeKey === env.key;
              return (
                <button
                  key={env.key}
                  type="button"
                  onClick={() => setExpEnvelopeKey(env.key)}
                  className={`rounded-full px-3 py-1.5 text-[12px] font-semibold border transition-all active:scale-[0.96] ${
                    active
                      ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 border-amber-300 text-stone-950 font-bold"
                      : "bg-black/40 border-white/12 text-stone-200 hover:border-amber-300/40"
                  }`}
                >
                  {env.shortName} ({env.percent}%)
                </button>
              );
            })}
          </div>

          <div className="relative grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-center">
            <div className="col-span-2 sm:col-span-4 rounded-full bg-black/50 border border-white/15 focus-within:border-[#F59E0B] px-4 py-2 flex items-center gap-2">
              <span className="text-xs font-semibold text-amber-300">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  expAmountValue > 0
                    ? new Intl.NumberFormat("id-ID").format(expAmountValue)
                    : ""
                }
                onChange={(e) => setExpAmountRaw(e.target.value)}
                placeholder="25.000"
                className="w-full bg-transparent text-base font-bold text-white tabular-nums placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <select
              value={expWalletId}
              onChange={(e) => setExpWalletId(e.target.value)}
              aria-label="Dompet sumber pengeluaran"
              className="col-span-1 sm:col-span-3 rounded-full bg-black/50 border border-white/15 px-3.5 py-2 text-xs text-white [color-scheme:dark]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#1C1410]">
                  {w.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              aria-label="Tanggal pengeluaran"
              className="col-span-1 sm:col-span-2 rounded-full bg-black/50 border border-white/15 px-3 py-2 text-xs text-white tabular-nums [color-scheme:dark]"
            />

            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Catatan (cth. Kopi)..."
              className="col-span-2 sm:col-span-3 rounded-full bg-black/50 border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B]"
            />
          </div>

          <button
            type="submit"
            disabled={savingExpense || expAmountValue <= 0}
            className="relative w-full sm:w-auto rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 disabled:opacity-45 px-6 py-2.5 text-xs font-bold text-stone-950 flex items-center justify-center gap-1.5 transition-all active:scale-[0.97]"
          >
            <Check className="h-4 w-4 stroke-[2.5]" />
            <span>{savingExpense ? "Menyimpan..." : "Simpan Pengeluaran"}</span>
          </button>
        </form>
      )}

      {/* Expandable Income Zen Drawer */}
      {showIncomePanel && (
        <form
          onSubmit={handleSaveIncome}
          className="relative overflow-hidden rounded-[30px] bg-black/50 border border-emerald-300/35 shadow-[0_22px_52px_-20px_rgba(0,0,0,0.88)] p-4 sm:p-5 space-y-3.5 animate-tab-enter"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Catat Pemasukan
              </h2>
              <p className="text-[12.5px] text-stone-300/85">
                Otomatis dibagi ke 4 amplop anggaran (50 / 15 / 20 / 15)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowIncomePanel(false)}
              className="h-8 w-8 rounded-full bg-white/[0.08] flex items-center justify-center text-stone-200"
              aria-label="Tutup form pemasukan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {QUICK_INCOME_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setIncomeAmountRaw(String(amt))}
                className="rounded-full bg-black/45 hover:bg-emerald-500/20 border border-white/12 hover:border-emerald-300/45 py-1.5 text-[12.5px] font-semibold text-stone-100 hover:text-emerald-200 tabular-nums transition-all active:scale-[0.95]"
              >
                {amt >= 1000000 ? `${amt / 1000000}Jt` : `${amt / 1000}k`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-center">
            <div className="col-span-2 sm:col-span-4 rounded-full bg-black/50 border border-white/15 focus-within:border-emerald-400 px-4 py-2 flex items-center gap-2">
              <span className="text-xs font-semibold text-emerald-300">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  incomeAmountValue > 0
                    ? new Intl.NumberFormat("id-ID").format(incomeAmountValue)
                    : ""
                }
                onChange={(e) => setIncomeAmountRaw(e.target.value)}
                placeholder="2.000.000"
                className="w-full bg-transparent text-base font-bold text-emerald-200 tabular-nums placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <select
              value={incomeWalletId}
              onChange={(e) => setIncomeWalletId(e.target.value)}
              aria-label="Masuk ke dompet"
              className="col-span-1 sm:col-span-3 rounded-full bg-black/50 border border-white/15 px-3.5 py-2 text-xs text-white [color-scheme:dark]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#1C1410]">
                  {w.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={incomeDate}
              onChange={(e) => setIncomeDate(e.target.value)}
              aria-label="Tanggal pemasukan"
              className="col-span-1 sm:col-span-2 rounded-full bg-black/50 border border-white/15 px-3 py-2 text-xs text-white tabular-nums [color-scheme:dark]"
            />

            <input
              type="text"
              value={incomeNote}
              onChange={(e) => setIncomeNote(e.target.value)}
              placeholder="Uang bulanan"
              className="col-span-2 sm:col-span-3 rounded-full bg-black/50 border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-emerald-400"
            />
          </div>

          {incomeAmountValue > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-[22px] bg-emerald-500/12 border border-emerald-300/30 p-3">
              {BUDGET_ENVELOPES.map((env) => (
                <div key={env.key} className="space-y-0.5">
                  <p className="text-[11.5px] text-stone-300 tabular-nums">
                    {env.shortName} ({env.percent}%)
                  </p>
                  <p className="text-xs font-bold text-emerald-200 tabular-nums">
                    +
                    {formatIDR(
                      Math.round((incomeAmountValue * env.percent) / 100)
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={savingIncome || incomeAmountValue <= 0}
            className="w-full sm:w-auto rounded-full bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 px-6 py-2.5 text-xs font-bold text-stone-950 flex items-center justify-center gap-1.5 transition-all active:scale-[0.97]"
          >
            <Check className="h-4 w-4 stroke-[2.5]" />
            <span>
              {savingIncome ? "Menyimpan..." : "Simpan & Bagi ke 4 Amplop"}
            </span>
          </button>
        </form>
      )}

      {/* 1. Ultra-Slim Zen Daily Guard + Minimalist Budget Passbook (Batas Aman FIRST on Mobile!) */}
      <div
        id="fin-cycle"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 scroll-mt-20 items-stretch"
      >
        {/* Left on Desktop / Second on Mobile: Ultra-Minimalist Zen Budget Passbook */}
        <section className="order-2 lg:order-1 lg:col-span-7 relative overflow-hidden rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
          {/* Compact Top Header: Budget Coins Emblem + Minimal Cycle Switcher */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                <Coins className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">
                  Anggaran Siklus
                </p>
                <p className="text-xs font-semibold text-stone-200/90 truncate tabular-nums">
                  {activeCycle.isCurrent ? (
                    <>
                      Hari ke-{studentInsights.daysElapsedInCycle} dari{" "}
                      {studentInsights.totalCycleDays}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCycleOffset(0)}
                      className="text-[#F59E0B] underline font-medium"
                    >
                      Kembali ke siklus aktif
                    </button>
                  )}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1 rounded-full bg-black/35 border border-white/12 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setCycleOffset((o) => o - 1)}
                className="h-7 w-7 rounded-full hover:bg-amber-500/20 flex items-center justify-center text-stone-200 transition-colors active:scale-[0.93]"
                aria-label="Siklus sebelumnya"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-[11.5px] font-semibold text-white px-1.5 tabular-nums max-w-[130px] truncate">
                {activeCycle.label}
              </span>
              <button
                type="button"
                onClick={() => setCycleOffset((o) => o + 1)}
                className="h-7 w-7 rounded-full hover:bg-amber-500/20 flex items-center justify-center text-stone-200 transition-colors active:scale-[0.93]"
                aria-label="Siklus berikutnya"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Minimalist Balance Hero */}
          <div className="py-1 space-y-1">
            <p className="text-[11px] font-medium text-stone-300/85">
              Sisa Anggaran
            </p>
            <p
              className={`font-display text-[26px] sm:text-[34px] font-extrabold tabular-nums tracking-tight leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
                report.remainingBalance >= 0
                  ? "bg-gradient-to-b from-white via-amber-50 to-amber-200/90 bg-clip-text text-transparent"
                  : "text-rose-400"
              }`}
            >
              {formatMoney(report.remainingBalance, hideBalances)}
            </p>
            {report.totalMonthlySavings > 0 && (
              <p className="text-[11.5px] text-teal-300/95 tabular-nums">
                Brankas Tabungan:{" "}
                {formatMoney(report.totalMonthlySavings, hideBalances)}
              </p>
            )}
          </div>

          {/* Slim Hairline Metrics + Pace Bar */}
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <span className="text-stone-300/85">
                Dasar{" "}
                <strong className="text-amber-200 font-bold">
                  {formatMoney(report.budgetBase, hideBalances)}
                </strong>
              </span>
              <span className="text-stone-300/85">
                Terpakai{" "}
                <strong className="text-rose-300 font-bold">
                  {formatMoney(report.totalExpense, hideBalances)}
                </strong>
              </span>
            </div>

            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    usedTotalPercent >= 95
                      ? "bg-rose-500"
                      : usedTotalPercent >= 80
                        ? "bg-orange-400"
                        : "bg-gradient-to-r from-amber-200 via-[#F59E0B] to-amber-500"
                  }`}
                  style={{ width: `${usedTotalPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-300/80 tabular-nums">
                <span>Waktu siklus {cycleTimePercent}%</span>
                <span className="font-semibold text-amber-200">
                  {usedTotalPercent}% terpakai
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right on Desktop / FIRST on Mobile: Ultra-Slim Zen Daily Shield + Direct Expense Link */}
        <section className="order-1 lg:order-2 relative overflow-hidden lg:col-span-5 rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`h-9 w-9 rounded-full border flex items-center justify-center shrink-0 ${
                    isOverDailySafe
                      ? "bg-rose-500/20 border-rose-400/45 text-rose-300"
                      : "bg-amber-500/18 border-amber-300/35 text-amber-200"
                  }`}
                >
                  <ShieldCheck className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">
                    Penjaga Harian
                  </p>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate">
                    Batas Aman Hari Ini
                  </h2>
                </div>
              </div>
              <span className="rounded-full bg-black/40 border border-amber-300/30 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
                {studentInsights.daysRemainingInCycle}h lagi
              </span>
            </div>

            {/* Slimmer Semi-Circular Zen Arc Gauge */}
            <div className="relative flex flex-col items-center">
              <svg
                className="w-full max-w-[208px] h-[104px] overflow-visible"
                viewBox="0 0 220 116"
              >
                <defs>
                  <linearGradient
                    id="safeGaugeGold"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#FEF3C7" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                  <linearGradient
                    id="safeGaugeRose"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#FB7185" />
                    <stop offset="100%" stopColor="#F43F5E" />
                  </linearGradient>
                </defs>
                <path
                  d="M 16 102 A 94 94 0 0 1 204 102"
                  fill="none"
                  stroke="rgba(253,230,138,0.16)"
                  strokeWidth="1.2"
                  strokeDasharray="2 7"
                />
                <path
                  d="M 26 102 A 84 84 0 0 1 194 102"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d="M 26 102 A 84 84 0 0 1 194 102"
                  fill="none"
                  stroke={
                    isOverDailySafe
                      ? "url(#safeGaugeRose)"
                      : "url(#safeGaugeGold)"
                  }
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={safeArcLength}
                  strokeDashoffset={safeArcOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>

              <div className="-mt-12 text-center space-y-0.5">
                <p className="font-display text-xl sm:text-2xl font-extrabold tabular-nums flex items-baseline justify-center gap-1 leading-none">
                  <span className="bg-gradient-to-b from-white via-amber-50 to-amber-200/90 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                    {formatMoney(studentInsights.dailySafeLimit, hideBalances)}
                  </span>
                  <span className="font-sans text-[11.5px] font-medium text-stone-300/80">
                    /hari
                  </span>
                </p>
                <p
                  className={`text-[11.5px] font-semibold tabular-nums ${
                    isOverDailySafe ? "text-rose-400" : "text-amber-200/90"
                  }`}
                >
                  {todaySpendPct}% jatah terpakai hari ini
                </p>
              </div>
            </div>

            {/* Direct Relation Strip: Pengeluaran Hari Ini -> Sisa Aman + Quick Log Button */}
            <div className="rounded-[18px] bg-black/32 border border-white/12 px-3 py-2 flex items-center justify-between gap-2 text-xs tabular-nums">
              <div className="min-w-0">
                <span className="text-[10.5px] text-stone-300/80 block">
                  Keluar Hari Ini
                </span>
                <span className="font-bold text-white truncate block">
                  {formatMoney(studentInsights.spentToday, hideBalances)}
                </span>
              </div>

              <div className="min-w-0 text-center">
                <span className="text-[10.5px] text-stone-300/80 block">
                  Sisa Aman
                </span>
                <span
                  className={`font-bold truncate block ${
                    studentInsights.remainingTodayAllowance >= 0
                      ? "text-emerald-300"
                      : "text-rose-400"
                  }`}
                >
                  {formatMoney(
                    studentInsights.remainingTodayAllowance,
                    hideBalances
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setExpDate(getTodayISO());
                  setShowExpensePanel(true);
                  setShowIncomePanel(false);
                  setShowCycleSettings(false);
                  setTimeout(() => {
                    document
                      .getElementById("fin-expense-drawer")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }, 60);
                }}
                className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 px-2.5 py-1.5 text-[11px] font-bold text-stone-950 inline-flex items-center gap-1 shrink-0 transition-all active:scale-[0.95]"
                title="Catat pengeluaran dari jatah hari ini"
              >
                <Plus className="h-3 w-3 stroke-[2.75]" />
                <span>Catat</span>
              </button>
            </div>
          </div>

          {studentInsights.emergencyGap > 0 && activeCycle.isCurrent ? (
            <div className="rounded-full bg-emerald-500/15 border border-emerald-300/30 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-bold text-emerald-200 truncate tabular-nums">
                Darurat 15%: kurang{" "}
                {formatMoney(studentInsights.emergencyGap, hideBalances)}
              </p>
              <button
                type="button"
                onClick={() =>
                  setSetAsideTarget({
                    key: "darurat",
                    suggestedAmount: studentInsights.emergencyGap,
                  })
                }
                className="rounded-full bg-emerald-400 hover:bg-emerald-300 px-3 py-1 text-[11px] font-bold text-stone-950 shrink-0 transition-all active:scale-[0.95]"
              >
                Sisihkan
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-stone-300/80 text-center tabular-nums">
              85% pos hidup ({formatMoney(livingRemainingTotal + studentInsights.spentToday, hideBalances)}) ÷ {studentInsights.daysRemainingInCycle} hari
            </p>
          )}
        </section>
      </div>

      {/* 2. Wallets & Accounts (Apple-Wallet Metallic Carousel) */}
      <div id="fin-wallets" className="scroll-mt-20">
        <WalletsSection
          walletBalances={walletBalances}
          totalWalletBalance={totalWalletBalance}
          walletMap={walletMap}
        />
      </div>

      {/* 3. Compact Horizontal-Scroll Pos Anggaran 50 / 15 / 20 / 15 — 4 Zen Cash Envelopes! */}
      <section id="fin-envelopes" className="space-y-3 scroll-mt-20">
        {/* Open Zen Header */}
        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
              Amplop Anggaran<span className="lg:hidden"> • Geser</span>
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
              Pos Anggaran 50 / 15 / 20 / 15
            </h2>
          </div>

          <span className="rounded-full bg-black/45 border border-amber-300/30 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums">
            Dasar: {formatMoney(report.budgetBase, hideBalances)}
          </span>
        </div>

        {/* Interactive 4-Segment Proportion Ribbon (Tap to glide to envelope!) */}
        <div className="h-2 rounded-full overflow-hidden flex gap-1 bg-black/45 p-0.5 border border-white/14">
          {report.envelopes.map((env) => (
            <button
              key={env.spec.key}
              type="button"
              onClick={() => handleSelectPercentageSegment(env.spec.key)}
              style={{
                width: `${env.spec.percent}%`,
                backgroundColor: env.spec.color,
              }}
              className="h-full rounded-full hover:brightness-115 transition"
              title={`${env.spec.name}: ${env.spec.percent}% (${formatIDR(env.allocated)})`}
            />
          ))}
        </div>

        {/* Mobile: Compact Horizontal Snap Carousel | Laptop: 4-Column Side-by-Side Envelopes Grid */}
        <div className="flex items-start gap-3 overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1 lg:grid lg:grid-cols-4 lg:gap-3.5 lg:overflow-visible lg:pb-0 lg:mx-0 lg:px-0">
          {report.envelopes.map((env) => {
            const isExpanded = selectedPosKey === env.spec.key;
            const isEmergency = env.spec.key === "darurat";
            const clampedPct = Math.min(100, Math.max(0, env.usedPercent));

            const r = 14;
            const circ = 2 * Math.PI * r;
            const dashOffset = circ * (1 - clampedPct / 100);

            const ringColor = isEmergency
              ? "#34D399"
              : env.status === "over"
                ? "#F43F5E"
                : env.spec.color;

            const statusBadge = isEmergency
              ? env.spent >= env.allocated && env.allocated > 0
                ? {
                    text: "Tercapai",
                    cls: "bg-emerald-500/18 text-emerald-200 border-emerald-300/40",
                  }
                : {
                    text: `${env.usedPercent}%`,
                    cls: "bg-emerald-500/18 text-emerald-200 border-emerald-300/40",
                  }
              : env.status === "over"
                ? {
                    text: "Lewat",
                    cls: "bg-rose-500/18 text-rose-200 border-rose-400/40",
                  }
                : env.status === "warning"
                  ? {
                      text: "Hampir",
                      cls: "bg-orange-500/18 text-orange-200 border-orange-400/40",
                    }
                  : {
                      text: "Aman",
                      cls: "bg-amber-500/18 text-amber-100 border-amber-300/40",
                    };

            return (
              <article
                id={`pos-card-${env.spec.key}`}
                key={env.spec.key}
                className={`relative overflow-hidden w-[252px] sm:w-[268px] lg:w-auto shrink-0 lg:shrink snap-start rounded-[22px] bg-black/28 border shadow-[0_14px_34px_-18px_rgba(0,0,0,0.8)] pt-4 pb-3 px-3.5 space-y-2.5 transition-all duration-200 ${
                  isExpanded
                    ? "border-amber-300/55 bg-black/38"
                    : "border-white/14 border-t-amber-200/25 hover:border-amber-200/35"
                }`}
              >
                {/* Delicate Miniature Cash Envelope Triangular Flap Seam */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 w-full h-6"
                  viewBox="0 0 400 24"
                  preserveAspectRatio="none"
                >
                  <polygon
                    points="0,0 400,0 200,19"
                    fill={env.spec.color}
                    fillOpacity="0.10"
                  />
                  <polyline
                    points="0,1 200,19 400,1"
                    fill="none"
                    stroke={env.spec.color}
                    strokeOpacity="0.48"
                    strokeWidth="1.2"
                  />
                </svg>

                {/* Tiny Metallic Envelope Wax Seal Dot at Flap Tip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[15px] left-1/2 -translate-x-1/2 h-2 w-2 rounded-full border border-white/40"
                  style={{
                    backgroundColor: env.spec.color,
                    boxShadow: `0 0 8px ${env.spec.color}`,
                  }}
                />

                {/* Top: Compact Ring + Title + Sisihkan Pill */}
                <div className="relative flex items-center justify-between gap-2 pt-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative h-9 w-9 shrink-0 flex items-center justify-center">
                      <svg
                        className="h-9 w-9 -rotate-90"
                        viewBox="0 0 36 36"
                      >
                        <circle
                          cx="18"
                          cy="18"
                          r={r}
                          fill="rgba(12,8,6,0.5)"
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="2.6"
                        />
                        <circle
                          cx="18"
                          cy="18"
                          r={r}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={dashOffset}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <span className="absolute text-[9.5px] font-bold text-white tabular-nums">
                        {env.spec.percent}%
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-display text-[14px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.55)] truncate leading-tight">
                        {env.spec.name}
                      </h3>
                      <span
                        className={`inline-block mt-0.5 rounded-full border px-1.5 py-[1px] text-[10px] font-semibold tabular-nums ${statusBadge.cls}`}
                      >
                        {statusBadge.text}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSetAsideTarget({
                        key: env.spec.key,
                        suggestedAmount:
                          isEmergency && studentInsights.emergencyGap > 0
                            ? studentInsights.emergencyGap
                            : undefined,
                      })
                    }
                    className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 px-2.5 py-1 text-[10.5px] font-bold text-stone-950 shrink-0 transition-all active:scale-[0.95]"
                  >
                    Sisihkan
                  </button>
                </div>

                {/* Compact 3-Column Metrics Strip */}
                <div className="grid grid-cols-3 divide-x divide-white/10 rounded-[14px] bg-black/32 border border-white/10 py-1.5 px-0.5 text-center">
                  <div className="px-1 min-w-0">
                    <p className="text-[10px] text-stone-300/80">
                      {isEmergency ? "Target" : "Alokasi"}
                    </p>
                    <p className="text-[11px] font-bold text-white tabular-nums mt-0.5 truncate">
                      {formatMoney(env.allocated, hideBalances)}
                    </p>
                  </div>
                  <div className="px-1 min-w-0">
                    <p className="text-[10px] text-stone-300/80">
                      {isEmergency ? "Sisih" : "Pakai"}
                    </p>
                    <p className="text-[11px] font-bold text-stone-100 tabular-nums mt-0.5 truncate">
                      {formatMoney(env.spent, hideBalances)}
                    </p>
                  </div>
                  <div className="px-1 min-w-0">
                    <p className="text-[10px] text-stone-300/80">Sisa</p>
                    <p
                      className={`text-[11px] font-bold tabular-nums mt-0.5 truncate ${
                        isEmergency
                          ? "text-emerald-300"
                          : env.remaining < 0
                            ? "text-rose-400"
                            : "text-amber-300"
                      }`}
                    >
                      {formatMoney(
                        isEmergency ? Math.max(0, env.remaining) : env.remaining,
                        hideBalances
                      )}
                    </p>
                  </div>
                </div>

                {/* Compact Expandable Envelope Entries */}
                <div className="pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPosKey(isExpanded ? null : env.spec.key)
                    }
                    className="w-full flex items-center justify-between text-[11px] text-stone-200/90 hover:text-amber-200 py-0.5 transition-colors"
                  >
                    <span className="tabular-nums font-medium">
                      Rincian ({env.transactions.length})
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2 space-y-1.5 max-h-[168px] overflow-y-auto pr-0.5">
                      {env.transactions.length === 0 ? (
                        <div className="rounded-[14px] border border-dashed border-white/15 bg-black/30 px-2.5 py-3 flex flex-col items-center justify-center text-center gap-1">
                          <ReceiptText
                            className="h-3.5 w-3.5 text-stone-400"
                            strokeWidth={1.5}
                          />
                          <p className="text-[11px] text-stone-300/80">
                            Belum ada transaksi.
                          </p>
                        </div>
                      ) : (
                        env.transactions.map((tx) => {
                          const wName =
                            walletMap.get(tx.wallet_id)?.name ?? "Dompet";
                          return (
                            <div
                              key={tx.id}
                              className="rounded-full bg-black/35 border border-white/12 px-2.5 py-1.5 flex items-center justify-between gap-1.5"
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium text-white truncate">
                                  {tx.note || env.spec.name}
                                </p>
                                <p className="text-[10px] text-stone-300/80 tabular-nums truncate">
                                  {wName} • {formatDateID(tx.transaction_date)}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[11px] font-bold text-rose-400 tabular-nums">
                                  -{formatMoney(tx.amount, hideBalances)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteTransaction(tx.id);
                                    toast("Entri dihapus.", "info");
                                  }}
                                  className="h-6 w-6 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 transition-colors"
                                  aria-label="Hapus entri"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Monthly Savings Vault Medallion */}
      <div id="fin-savings" className="scroll-mt-20">
        <MonthlySavingsSection
          report={report}
          defaultWalletId={defaultWalletId}
          walletMap={walletMap}
        />
      </div>

      {/* 5. 7-Day Capsule Chart & Ledger */}
      <div id="fin-history" className="scroll-mt-20">
        <HistoryChartSection
          activeCycle={activeCycle}
          studentInsights={studentInsights}
          filteredHistory={filteredHistory}
          historyFilter={historyFilter}
          onFilterChange={setHistoryFilter}
          walletMap={walletMap}
          categoryMap={categoryMap}
        />
      </div>

      {/* Modal Sisihkan Dana */}
      <SetAsideModal
        targetEnv={activeSetAsideEnv}
        suggestedAmount={setAsideTarget?.suggestedAmount}
        defaultWalletId={defaultWalletId}
        onClose={() => setSetAsideTarget(null)}
      />
    </div>
  );
}
