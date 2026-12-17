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
import { hapticSuccess, hapticTap } from "@/lib/haptics";

const QUICK_INCOME_PRESETS = [500000, 1000000, 1500000, 2000000];
const QUICK_EXPENSE_PRESETS = [15000, 25000, 50000, 100000];

const FINANCE_JUMP_PILLS: {
  id: string;
  label: string;
  dot: string;
  pillCls: string;
}[] = [
  {
    id: "fin-cycle",
    label: "Batas Aman",
    dot: "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.85)]",
    pillCls:
      "border-amber-200/25 text-amber-100/90 hover:border-amber-300/55 hover:bg-amber-400/15",
  },
  {
    id: "fin-wallets",
    label: "Dompet",
    dot: "bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.85)]",
    pillCls:
      "border-sky-200/25 text-sky-100/90 hover:border-sky-300/55 hover:bg-sky-400/15",
  },
  {
    id: "fin-envelopes",
    label: "Pos 50/15/20/15",
    dot: "bg-violet-300 shadow-[0_0_8px_rgba(196,181,253,0.85)]",
    pillCls:
      "border-violet-200/25 text-violet-100/90 hover:border-violet-300/55 hover:bg-violet-400/15",
  },
  {
    id: "fin-savings",
    label: "Tabungan",
    dot: "bg-teal-300 shadow-[0_0_8px_rgba(94,234,212,0.85)]",
    pillCls:
      "border-teal-200/25 text-teal-100/90 hover:border-teal-300/55 hover:bg-teal-400/15",
  },
  {
    id: "fin-history",
    label: "Riwayat",
    dot: "bg-rose-300 shadow-[0_0_8px_rgba(253,164,175,0.85)]",
    pillCls:
      "border-rose-200/25 text-rose-100/90 hover:border-rose-300/55 hover:bg-rose-400/15",
  },
];

// 11 sunburst horology rays fanning gently above the semi-circular daily safe speedometer
const SPEEDO_SUN_RAYS = Array.from({ length: 11 }, (_, i) => {
  const angleDeg = 180 + i * 18; // 180° (left) → 360° (right)
  const rad = (angleDeg * Math.PI) / 180;
  const cx = 110;
  const cy = 102;
  const isMajor = i % 2 === 0;
  const rInner = 98;
  const rOuter = isMajor ? 109 : 104;
  return {
    x1: cx + rInner * Math.cos(rad),
    y1: cy + rInner * Math.sin(rad),
    x2: cx + rOuter * Math.cos(rad),
    y2: cy + rOuter * Math.sin(rad),
    isMajor,
  };
});

const ENVELOPE_GEM_STYLES: Record<
  EnvelopeKey,
  {
    accentHex: string;
    ringHex: string;
    ribbonGradient: string;
    cardGradient: string;
    border: string;
    activeBorder: string;
    cornerColor: string;
    titleGradient: string;
    allocatedText: string;
    spentText: string;
    remainingText: string;
    actionBtn: string;
  }
> = {
  wajib: {
    accentHex: "#7DD3FC",
    ringHex: "#38BDF8",
    ribbonGradient: "linear-gradient(90deg, #38BDF8, #BAE6FD)",
    cardGradient:
      "linear-gradient(155deg, rgba(14,165,233,0.16) 0%, rgba(10,14,22,0.52) 55%, rgba(6,8,14,0.68) 100%)",
    border: "border-sky-300/25 border-t-sky-200/45 hover:border-sky-300/50",
    activeBorder: "border-sky-300/65 shadow-[0_14px_34px_-14px_rgba(56,189,248,0.4)]",
    cornerColor: "border-sky-300/60",
    titleGradient: "from-sky-100 via-cyan-100 to-amber-100",
    allocatedText: "text-sky-100",
    spentText: "text-cyan-200",
    remainingText: "text-amber-200",
    actionBtn:
      "bg-gradient-to-b from-sky-200 via-sky-300 to-cyan-400 text-slate-950 shadow-[0_4px_14px_-4px_rgba(56,189,248,0.55)]",
  },
  kuliah: {
    accentHex: "#C4B5FD",
    ringHex: "#A78BFA",
    ribbonGradient: "linear-gradient(90deg, #A78BFA, #E9D5FF)",
    cardGradient:
      "linear-gradient(155deg, rgba(167,139,250,0.17) 0%, rgba(16,12,24,0.52) 55%, rgba(9,7,16,0.68) 100%)",
    border:
      "border-violet-300/25 border-t-violet-200/45 hover:border-violet-300/50",
    activeBorder:
      "border-violet-300/65 shadow-[0_14px_34px_-14px_rgba(167,139,250,0.4)]",
    cornerColor: "border-violet-300/60",
    titleGradient: "from-violet-100 via-fuchsia-100 to-amber-100",
    allocatedText: "text-violet-100",
    spentText: "text-fuchsia-200",
    remainingText: "text-amber-200",
    actionBtn:
      "bg-gradient-to-b from-violet-200 via-violet-300 to-purple-400 text-slate-950 shadow-[0_4px_14px_-4px_rgba(167,139,250,0.55)]",
  },
  nongkrong: {
    accentHex: "#FDBA74",
    ringHex: "#FB923C",
    ribbonGradient: "linear-gradient(90deg, #FB7185, #FDBA74)",
    cardGradient:
      "linear-gradient(155deg, rgba(251,146,60,0.16) 0%, rgba(22,12,12,0.52) 55%, rgba(12,7,8,0.68) 100%)",
    border:
      "border-orange-300/25 border-t-orange-200/45 hover:border-orange-300/50",
    activeBorder:
      "border-orange-300/65 shadow-[0_14px_34px_-14px_rgba(251,146,60,0.4)]",
    cornerColor: "border-orange-300/60",
    titleGradient: "from-orange-100 via-rose-100 to-amber-200",
    allocatedText: "text-orange-100",
    spentText: "text-rose-200",
    remainingText: "text-amber-200",
    actionBtn:
      "bg-gradient-to-b from-amber-200 via-orange-300 to-rose-400 text-stone-950 shadow-[0_4px_14px_-4px_rgba(251,146,60,0.55)]",
  },
  darurat: {
    accentHex: "#6EE7B7",
    ringHex: "#34D399",
    ribbonGradient: "linear-gradient(90deg, #34D399, #99F6E4)",
    cardGradient:
      "linear-gradient(155deg, rgba(52,211,153,0.16) 0%, rgba(8,20,17,0.52) 55%, rgba(5,12,10,0.68) 100%)",
    border:
      "border-emerald-300/25 border-t-emerald-200/45 hover:border-emerald-300/50",
    activeBorder:
      "border-emerald-300/65 shadow-[0_14px_34px_-14px_rgba(52,211,153,0.4)]",
    cornerColor: "border-emerald-300/60",
    titleGradient: "from-emerald-100 via-teal-100 to-amber-100",
    allocatedText: "text-emerald-100",
    spentText: "text-teal-200",
    remainingText: "text-emerald-300",
    actionBtn:
      "bg-gradient-to-b from-emerald-200 via-emerald-300 to-teal-400 text-stone-950 shadow-[0_4px_14px_-4px_rgba(52,211,153,0.55)]",
  },
};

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
    <div className="space-y-6 sm:space-y-7 stagger-children">
      {/* Open Editorial Masthead — Clean Luxury Wealth Header (Tanpa Subjudul Berulang) */}
      <header className="space-y-4 pb-4 border-b border-amber-200/18">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl sm:text-[31px] font-bold bg-gradient-to-r from-amber-100 via-yellow-100 to-emerald-200 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)] leading-tight truncate">
            Keuangan Bulanan
          </h1>

          {/* Utility Orbs: Privacy Eye + Cycle Day */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                toggleHideBalances();
              }}
              title={
                hideBalances
                  ? "Tampilkan nominal saldo"
                  : "Sembunyikan nominal saldo (Mode Privasi)"
              }
              aria-label={hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"}
              className={`h-9 w-9 rounded-full border flex items-center justify-center transition-all active:scale-[0.94] ${
                hideBalances
                  ? "bg-gradient-to-b from-amber-400/25 to-amber-500/15 border-amber-300/60 text-amber-200 shadow-[0_0_16px_-4px_rgba(251,191,36,0.6)]"
                  : "bg-black/48 hover:bg-amber-500/15 border-amber-200/25 text-amber-200"
              }`}
            >
              {hideBalances ? (
                <EyeOff className="h-4 w-4 text-amber-300" />
              ) : (
                <Eye className="h-4 w-4 text-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                hapticTap();
                setCycleDayDraft(String(cycleStartDay));
                setShowCycleSettings((prev) => !prev);
                setShowExpensePanel(false);
                setShowIncomePanel(false);
              }}
              className={`h-9 rounded-full border px-3 text-[12.5px] font-semibold flex items-center gap-1.5 tabular-nums transition-all active:scale-[0.96] ${
                showCycleSettings
                  ? "bg-gradient-to-b from-sky-400/25 to-cyan-500/15 border-sky-300/55 text-sky-100 shadow-[0_0_16px_-4px_rgba(56,189,248,0.5)]"
                  : "bg-black/48 hover:bg-sky-500/15 border-sky-200/25 text-sky-100"
              }`}
            >
              <CalendarCog className="h-3.5 w-3.5 text-sky-300" />
              <span>Tgl {cycleStartDay}</span>
            </button>
          </div>
        </div>

        {/* Thumb-Friendly Jewel Action Pills + Gemstone Jump Pills */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setExpDate(getTodayISO());
              setShowExpensePanel((prev) => !prev);
              setShowIncomePanel(false);
              setShowCycleSettings(false);
            }}
            className="rounded-full bg-gradient-to-b from-amber-200 via-[#F59E0B] to-orange-500 hover:brightness-110 px-4 py-2.5 text-xs font-bold text-stone-950 flex items-center justify-center gap-1.5 shadow-[0_8px_24px_-6px_rgba(245,158,11,0.7),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all active:scale-[0.96]"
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
              hapticTap();
              setIncomeDate(getTodayISO());
              setShowIncomePanel((prev) => !prev);
              setShowExpensePanel(false);
              setShowCycleSettings(false);
            }}
            className={`rounded-full border px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.96] ${
              showIncomePanel
                ? "bg-gradient-to-b from-emerald-300/35 to-teal-500/25 border-emerald-300/70 text-emerald-50 shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]"
                : "bg-gradient-to-b from-emerald-400/20 to-teal-600/15 hover:from-emerald-400/30 border-emerald-300/45 text-emerald-100 shadow-[inset_0_1px_0_rgba(167,243,208,0.25)]"
            }`}
          >
            {showIncomePanel ? (
              <X className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <ArrowDownLeft className="h-4 w-4 stroke-[2.5]" />
            )}
            <span>Pemasukan</span>
          </button>

          {/* Jewel-Glass Section Jump Pills */}
          <div className="col-span-2 sm:ml-auto flex items-center gap-1.5 overflow-x-auto pt-0.5 sm:pt-0 pb-0.5">
            {FINANCE_JUMP_PILLS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  hapticTap();
                  scrollToFinanceSection(item.id);
                }}
                className={`rounded-full bg-black/50 border px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all active:scale-[0.95] shrink-0 ${item.pillCls}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Expandable Cycle Day Pill Drawer */}
      {showCycleSettings && (
        <form
          onSubmit={handleSaveCycleDay}
          className="rounded-[28px] bg-black/48 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-drawer-unfold"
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
          className="relative overflow-hidden rounded-[26px] bg-black/40 border border-amber-200/35 shadow-[0_18px_46px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-3 animate-drawer-unfold scroll-mt-20"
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
          className="relative overflow-hidden rounded-[30px] bg-black/50 border border-emerald-300/35 shadow-[0_22px_52px_-20px_rgba(0,0,0,0.88)] p-4 sm:p-5 space-y-3.5 animate-drawer-unfold"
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

      {/* 1. BOX-FREE Open-Air Daily Speedometer + Sisa Anggaran (Horology Sunburst + Ice-Sky Luxury!) */}
      <div
        id="fin-cycle"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 scroll-mt-20 items-center pb-5 border-b border-amber-200/15"
      >
        {/* Left on Desktop / Second on Mobile: Open-Air Sisa Anggaran Hero (Clean — tanpa label "Anggaran Siklus") */}
        <section className="order-2 lg:order-1 lg:col-span-6 lg:border-r lg:border-amber-200/15 lg:pr-8 space-y-4">
          {/* Compact Floating Title + Cycle Day Pill + Switcher */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="h-8.5 w-8.5 rounded-full bg-gradient-to-br from-sky-400/25 via-cyan-400/15 to-black/70 border border-sky-300/45 text-sky-200 flex items-center justify-center shadow-[0_0_14px_-4px_rgba(56,189,248,0.55)] shrink-0">
                <Coins className="h-4 w-4" />
              </span>
              <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-sky-100 via-cyan-100 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)] leading-tight">
                Sisa Anggaran
              </h2>
              {activeCycle.isCurrent ? (
                <span className="rounded-full bg-sky-400/15 border border-sky-300/40 px-2.5 py-0.5 text-[11px] font-bold text-sky-200 tabular-nums shrink-0">
                  Hari {studentInsights.daysElapsedInCycle}/{studentInsights.totalCycleDays}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setCycleOffset(0);
                  }}
                  className="rounded-full bg-amber-400/18 border border-amber-300/45 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 hover:bg-amber-400/28 transition-colors shrink-0"
                >
                  Siklus aktif
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1 rounded-full bg-black/50 border border-sky-200/25 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] shrink-0">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setCycleOffset((o) => o - 1);
                }}
                className="h-7 w-7 rounded-full hover:bg-sky-400/20 flex items-center justify-center text-sky-200 transition-colors active:scale-[0.93]"
                aria-label="Siklus sebelumnya"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="text-[11.5px] font-bold text-sky-100 px-1.5 tabular-nums max-w-[130px] truncate">
                {activeCycle.label}
              </span>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setCycleOffset((o) => o + 1);
                }}
                className="h-7 w-7 rounded-full hover:bg-sky-400/20 flex items-center justify-center text-sky-200 transition-colors active:scale-[0.93]"
                aria-label="Siklus berikutnya"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Floating Hero Balance Directly Over Cityscape */}
          <div className="space-y-1.5 px-1">
            <p
              className={`font-display text-[34px] sm:text-[42px] font-extrabold tabular-nums tracking-tight leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] ${
                report.remainingBalance >= 0
                  ? "bg-gradient-to-r from-sky-100 via-amber-100 to-emerald-200 bg-clip-text text-transparent"
                  : "text-rose-400"
              }`}
            >
              {formatMoney(report.remainingBalance, hideBalances)}
            </p>
            {report.totalMonthlySavings > 0 && (
              <p className="text-[12px] font-semibold text-teal-200 tabular-nums pt-0.5">
                Tersimpan di Tabungan:{" "}
                <strong className="text-emerald-200">
                  {formatMoney(report.totalMonthlySavings, hideBalances)}
                </strong>
              </p>
            )}
          </div>

          {/* Floating Luminous Pace Bar & Colored Telemetry */}
          <div className="space-y-2.5 px-1">
            <div className="h-2 rounded-full bg-black/50 border border-sky-200/20 overflow-hidden p-[1px]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  usedTotalPercent >= 95
                    ? "bg-gradient-to-r from-rose-400 to-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.55)]"
                    : usedTotalPercent >= 80
                      ? "bg-gradient-to-r from-amber-300 to-orange-400 shadow-[0_0_12px_rgba(251,146,60,0.5)]"
                      : "bg-gradient-to-r from-sky-300 via-cyan-300 to-amber-200 shadow-[0_0_12px_rgba(56,189,248,0.45)]"
                }`}
                style={{ width: `${usedTotalPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums flex-wrap">
              <span className="text-sky-100/80">
                Dasar{" "}
                <strong className="text-amber-200 font-bold">
                  {formatMoney(report.budgetBase, hideBalances)}
                </strong>
              </span>
              <span className="text-sky-100/80">
                Terpakai{" "}
                <strong className="text-rose-300 font-bold">
                  {formatMoney(report.totalExpense, hideBalances)}
                </strong>{" "}
                <span className="text-amber-200/85 font-semibold">
                  ({usedTotalPercent}%)
                </span>
              </span>
              <span className="rounded-full bg-sky-400/12 border border-sky-300/25 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                Siklus {cycleTimePercent}%
              </span>
            </div>
          </div>
        </section>

        {/* Right on Desktop / FIRST on Mobile: Box-Free Floating Sunburst Horology Speedometer Arc! */}
        <section className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-center gap-3.5 py-1">
          <div className="flex items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full bg-black/50 border px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ${
                isOverDailySafe
                  ? "border-rose-300/55 text-rose-200 shadow-[0_0_16px_-4px_rgba(244,63,94,0.5)]"
                  : "border-amber-200/45 text-amber-100 shadow-[0_0_16px_-4px_rgba(251,191,36,0.4)]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              <span>Batas Aman Hari Ini</span>
            </span>
            <span className="rounded-full bg-emerald-400/15 border border-emerald-300/40 px-2.5 py-1 text-[11px] font-bold text-emerald-200 tabular-nums">
              {studentInsights.daysRemainingInCycle}h lagi
            </span>
          </div>

          {/* Open-Air Floating Sunburst Semi-Circular Speedometer Arc */}
          <div className="relative flex flex-col items-center">
            <svg
              className="w-[252px] sm:w-[274px] h-[126px] sm:h-[136px] overflow-visible drop-shadow-[0_12px_28px_rgba(0,0,0,0.8)]"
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
                  <stop offset="0%" stopColor="#6EE7B7" />
                  <stop offset="52%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
                <linearGradient
                  id="safeGaugeRose"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor="#FDA4AF" />
                  <stop offset="100%" stopColor="#F43F5E" />
                </linearGradient>
              </defs>

              {/* Radial Sunburst Horology Rays Around Gauge Crown */}
              {SPEEDO_SUN_RAYS.map((ray, idx) => (
                <line
                  key={idx}
                  x1={ray.x1}
                  y1={ray.y1}
                  x2={ray.x2}
                  y2={ray.y2}
                  stroke={
                    isOverDailySafe
                      ? "rgba(253,164,175,0.65)"
                      : ray.isMajor
                        ? "rgba(253,230,138,0.72)"
                        : "rgba(110,231,183,0.45)"
                  }
                  strokeWidth={ray.isMajor ? "1.8" : "1.1"}
                  strokeLinecap="round"
                />
              ))}

              <path
                d="M 16 102 A 94 94 0 0 1 204 102"
                fill="none"
                stroke="rgba(253,230,138,0.28)"
                strokeWidth="1.2"
                strokeDasharray="2 6.5"
              />
              <path
                d="M 26 102 A 84 84 0 0 1 194 102"
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="8.5"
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
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={safeArcLength}
                strokeDashoffset={safeArcOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>

            <div className="-mt-14 text-center space-y-0.5">
              <p className="font-display text-2xl sm:text-[29px] font-extrabold tabular-nums flex items-baseline justify-center gap-1 leading-none">
                <span className="bg-gradient-to-r from-emerald-100 via-amber-100 to-yellow-200 bg-clip-text text-transparent drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
                  {formatMoney(studentInsights.dailySafeLimit, hideBalances)}
                </span>
                <span className="font-sans text-xs font-semibold text-amber-200/85">
                  /hari
                </span>
              </p>
              <p
                className={`text-[12px] font-semibold tabular-nums drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] ${
                  isOverDailySafe ? "text-rose-300" : "text-emerald-200/95"
                }`}
              >
                {todaySpendPct}% jatah terpakai hari ini
              </p>
            </div>
          </div>

          {/* Gilded Luxury Relation Plaque: Keluar Hari Ini · Sisa Aman · + Catat */}
          <div className="relative w-full max-w-md rounded-tl-[10px] rounded-br-[10px] rounded-tr-[24px] rounded-bl-[24px] bg-gradient-to-r from-black/62 via-amber-950/32 to-black/62 border border-amber-200/30 border-t-amber-200/50 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)] pl-4 pr-2 py-2 flex items-center justify-between gap-2 text-xs tabular-nums">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 left-1.5 h-2 w-2 border-t border-l border-amber-300/65"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r border-emerald-300/60"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-semibold text-amber-200/80 block leading-tight">
                Keluar Hari Ini
              </span>
              <span className="font-bold text-rose-200 truncate block">
                {formatMoney(studentInsights.spentToday, hideBalances)}
              </span>
            </div>

            <span className="h-6 w-px bg-gradient-to-b from-transparent via-amber-200/35 to-transparent shrink-0" />

            <div className="min-w-0 text-center">
              <span className="text-[10px] font-semibold text-emerald-200/80 block leading-tight">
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
                hapticTap();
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
              className="rounded-full bg-gradient-to-b from-amber-200 via-[#F59E0B] to-orange-500 hover:brightness-110 px-3.5 py-2 text-[11.5px] font-bold text-stone-950 inline-flex items-center gap-1 shrink-0 shadow-[0_6px_18px_-4px_rgba(245,158,11,0.7),inset_0_1px_0_rgba(255,255,255,0.4)] transition-all active:scale-[0.95]"
              title="Catat pengeluaran dari jatah hari ini"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
              <span>Catat</span>
            </button>
          </div>

          {studentInsights.emergencyGap > 0 && activeCycle.isCurrent ? (
            <div className="w-full max-w-md rounded-full bg-emerald-500/16 border border-emerald-300/40 pl-3.5 pr-1.5 py-1 flex items-center justify-between gap-2 shadow-[0_0_20px_-8px_rgba(52,211,153,0.45)]">
              <p className="text-[11.5px] font-bold text-emerald-200 truncate tabular-nums">
                Darurat 15%: kurang{" "}
                {formatMoney(studentInsights.emergencyGap, hideBalances)}
              </p>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setSetAsideTarget({
                    key: "darurat",
                    suggestedAmount: studentInsights.emergencyGap,
                  });
                }}
                className="rounded-full bg-gradient-to-b from-emerald-200 via-emerald-300 to-teal-400 hover:brightness-110 px-3 py-1 text-[11px] font-bold text-stone-950 shrink-0 transition-all active:scale-[0.95]"
              >
                Sisihkan
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-amber-100/75 text-center tabular-nums">
              85% pos hidup (
              <strong className="text-sky-200">
                {formatMoney(
                  livingRemainingTotal + studentInsights.spentToday,
                  hideBalances
                )}
              </strong>
              ) ÷ {studentInsights.daysRemainingInCycle} hari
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

      {/* 3. Compact Horizontal-Scroll Pos Anggaran 50 / 15 / 20 / 15 — 4 Boutique Gemstone Envelopes! */}
      <section id="fin-envelopes" className="space-y-3.5 scroll-mt-20">
        {/* Clean Header (Tanpa label "Amplop Anggaran • Geser") */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-violet-100 via-sky-100 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
              Pos Anggaran 50 / 15 / 20 / 15
            </h2>
            <span className="lg:hidden rounded-full bg-violet-400/12 border border-violet-300/30 px-2 py-0.5 text-[10.5px] font-semibold text-violet-200">
              ↔ Geser
            </span>
          </div>

          <span className="rounded-full bg-black/50 border border-amber-300/40 px-3 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            Dasar: {formatMoney(report.budgetBase, hideBalances)}
          </span>
        </div>

        {/* Interactive 4-Segment Gemstone Proportion Ribbon (Tap to glide to envelope!) */}
        <div className="h-2.5 rounded-full overflow-hidden flex gap-1 bg-black/50 p-0.5 border border-white/15">
          {report.envelopes.map((env) => {
            const gem = ENVELOPE_GEM_STYLES[env.spec.key];
            return (
              <button
                key={env.spec.key}
                type="button"
                onClick={() => {
                  hapticTap();
                  handleSelectPercentageSegment(env.spec.key);
                }}
                style={{
                  width: `${env.spec.percent}%`,
                  background: gem.ribbonGradient,
                }}
                className="h-full rounded-full hover:brightness-115 transition"
                title={`${env.spec.name}: ${env.spec.percent}% (${formatIDR(env.allocated)})`}
              />
            );
          })}
        </div>

        {/* Mobile: Compact Horizontal Snap Carousel | Laptop: 4-Column Side-by-Side Envelopes Grid */}
        <div className="flex items-start gap-3 overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1 lg:grid lg:grid-cols-4 lg:gap-3.5 lg:overflow-visible lg:pb-0 lg:mx-0 lg:px-0">
          {report.envelopes.map((env) => {
            const gem = ENVELOPE_GEM_STYLES[env.spec.key];
            const isExpanded = selectedPosKey === env.spec.key;
            const isEmergency = env.spec.key === "darurat";
            const clampedPct = Math.min(100, Math.max(0, env.usedPercent));

            const r = 14;
            const circ = 2 * Math.PI * r;
            const dashOffset = circ * (1 - clampedPct / 100);

            const ringColor = isEmergency
              ? "#34D399"
              : env.status === "over"
                ? "#FB7185"
                : gem.ringHex;

            const statusBadge = isEmergency
              ? env.spent >= env.allocated && env.allocated > 0
                ? {
                    text: "Tercapai",
                    cls: "bg-emerald-400/20 text-emerald-100 border-emerald-300/45",
                  }
                : {
                    text: `${env.usedPercent}%`,
                    cls: "bg-emerald-400/18 text-emerald-200 border-emerald-300/40",
                  }
              : env.status === "over"
                ? {
                    text: "Lewat",
                    cls: "bg-rose-500/22 text-rose-200 border-rose-300/45",
                  }
                : env.status === "warning"
                  ? {
                      text: "Hampir",
                      cls: "bg-orange-400/20 text-orange-100 border-orange-300/45",
                    }
                  : {
                      text: "Aman",
                      cls: "bg-amber-400/18 text-amber-100 border-amber-300/40",
                    };

            return (
              <article
                id={`pos-card-${env.spec.key}`}
                key={env.spec.key}
                style={{ backgroundImage: gem.cardGradient }}
                className={`relative overflow-hidden w-[256px] sm:w-[270px] lg:w-auto shrink-0 lg:shrink snap-start rounded-tl-[10px] rounded-br-[10px] rounded-tr-[24px] rounded-bl-[24px] border shadow-[0_16px_36px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] pt-4 pb-3 px-3.5 space-y-2.5 transition-all duration-200 ${
                  isExpanded ? gem.activeBorder : gem.border
                }`}
              >
                {/* Delicate Gilded Corner Filigree Brackets */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r ${gem.cornerColor}`}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t border-l ${gem.cornerColor}`}
                />

                {/* Boutique Cash Envelope Triangular Flap Seam */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 w-full h-6"
                  viewBox="0 0 400 24"
                  preserveAspectRatio="none"
                >
                  <polygon
                    points="0,0 400,0 200,19"
                    fill={gem.accentHex}
                    fillOpacity="0.14"
                  />
                  <polyline
                    points="0,1 200,19 400,1"
                    fill="none"
                    stroke={gem.accentHex}
                    strokeOpacity="0.62"
                    strokeWidth="1.3"
                  />
                </svg>

                {/* Luminous Envelope Wax Seal Crest at Flap Tip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[14px] left-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full border border-white/60"
                  style={{
                    backgroundColor: gem.accentHex,
                    boxShadow: `0 0 10px ${gem.accentHex}`,
                  }}
                />

                {/* Top: Compact Jewel Ring + Title + Sisihkan Pill */}
                <div className="relative flex items-center justify-between gap-2 pt-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative h-9.5 w-9.5 shrink-0 flex items-center justify-center">
                      <svg
                        className="h-9.5 w-9.5 -rotate-90"
                        viewBox="0 0 36 36"
                      >
                        <circle
                          cx="18"
                          cy="18"
                          r={r}
                          fill="rgba(10,8,12,0.58)"
                          stroke="rgba(255,255,255,0.14)"
                          strokeWidth="2.6"
                        />
                        <circle
                          cx="18"
                          cy="18"
                          r={r}
                          fill="none"
                          stroke={ringColor}
                          strokeWidth="2.8"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={dashOffset}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <span className="absolute text-[9.5px] font-extrabold text-amber-50 tabular-nums">
                        {env.spec.percent}%
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h3
                        className={`font-display text-[14.5px] font-bold bg-gradient-to-r ${gem.titleGradient} bg-clip-text text-transparent drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] truncate leading-tight`}
                      >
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
                    onClick={() => {
                      hapticTap();
                      setSetAsideTarget({
                        key: env.spec.key,
                        suggestedAmount:
                          isEmergency && studentInsights.emergencyGap > 0
                            ? studentInsights.emergencyGap
                            : undefined,
                      });
                    }}
                    className={`rounded-full hover:brightness-110 px-2.5 py-1 text-[10.5px] font-bold shrink-0 transition-all active:scale-[0.95] ${gem.actionBtn}`}
                  >
                    Sisihkan
                  </button>
                </div>

                {/* Compact Colorful 3-Column Metrics Strip */}
                <div className="grid grid-cols-3 divide-x divide-white/12 rounded-[14px] bg-black/42 border border-white/12 py-1.5 px-0.5 text-center">
                  <div className="px-1 min-w-0">
                    <p className="text-[10px] text-stone-300/80">
                      {isEmergency ? "Target" : "Alokasi"}
                    </p>
                    <p
                      className={`text-[11px] font-bold tabular-nums mt-0.5 truncate ${gem.allocatedText}`}
                    >
                      {formatMoney(env.allocated, hideBalances)}
                    </p>
                  </div>
                  <div className="px-1 min-w-0">
                    <p className="text-[10px] text-stone-300/80">
                      {isEmergency ? "Sisih" : "Pakai"}
                    </p>
                    <p
                      className={`text-[11px] font-bold tabular-nums mt-0.5 truncate ${gem.spentText}`}
                    >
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
                            : gem.remainingText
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
                    onClick={() => {
                      hapticTap();
                      setSelectedPosKey(isExpanded ? null : env.spec.key);
                    }}
                    className="w-full flex items-center justify-between text-[11px] text-amber-100/85 hover:text-amber-200 py-0.5 transition-colors"
                  >
                    <span className="tabular-nums font-semibold">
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
                        <div className="rounded-[14px] border border-dashed border-white/15 bg-black/35 px-2.5 py-3 flex flex-col items-center justify-center text-center gap-1">
                          <ReceiptText
                            className="h-3.5 w-3.5 text-amber-200/75"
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
                              className="rounded-full bg-black/42 border border-white/12 px-2.5 py-1.5 flex items-center justify-between gap-1.5"
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium text-amber-50 truncate">
                                  {tx.note || env.spec.name}
                                </p>
                                <p className="text-[10px] text-stone-300/80 tabular-nums truncate">
                                  {wName} • {formatDateID(tx.transaction_date)}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[11px] font-bold text-rose-300 tabular-nums">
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
