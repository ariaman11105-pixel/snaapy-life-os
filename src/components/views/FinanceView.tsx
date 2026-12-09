"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  CalendarCog,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Plus,
  ReceiptText,
  ShieldAlert,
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
  formatLongDateID,
  formatMoney,
  getTodayISO,
  parseRupiahInput,
} from "@/lib/format";
import { renderCategoryIcon } from "@/components/finance/CategoryIcon";
import { WalletsSection } from "@/components/finance/WalletsSection";
import { MonthlySavingsSection } from "@/components/finance/MonthlySavingsSection";
import {
  HistoryChartSection,
  type HistoryFilterKey,
} from "@/components/finance/HistoryChartSection";
import { SetAsideModal } from "@/components/finance/SetAsideModal";

const QUICK_INCOME_PRESETS = [500000, 1000000, 1500000, 2000000];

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

  const [showIncomePanel, setShowIncomePanel] = useState(false);
  const [incomeDate, setIncomeDate] = useState(getTodayISO());
  const [incomeAmountRaw, setIncomeAmountRaw] = useState("");
  const [incomeWalletId, setIncomeWalletId] = useState("");
  const [incomeNote, setIncomeNote] = useState("");
  const [savingIncome, setSavingIncome] = useState(false);

  const [selectedPosKey, setSelectedPosKey] = useState<EnvelopeKey | null>("wajib");
  const [setAsideTarget, setSetAsideTarget] = useState<{
    key: EnvelopeKey;
    suggestedAmount?: number;
  } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterKey>("all");
  const [collapseEnvelopes, setCollapseEnvelopes] = useState(false);
  const [collapseSavings, setCollapseSavings] = useState(false);

  const isCompactMode = collapseEnvelopes && collapseSavings;

  function scrollToFinanceSection(id: string) {
    if (id === "fin-envelopes" && collapseEnvelopes) setCollapseEnvelopes(false);
    if (id === "fin-savings" && collapseSavings) setCollapseSavings(false);
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
  }

  const defaultWalletId = useMemo(
    () => (wallets.find((w) => w.is_default) ?? wallets[0])?.id ?? "",
    [wallets]
  );

  useEffect(() => {
    if (!incomeWalletId && defaultWalletId) setIncomeWalletId(defaultWalletId);
  }, [defaultWalletId, incomeWalletId]);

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
  const todayLongLabel = formatLongDateID();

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
      toast(
        `Pemasukan +${formatIDR(incomeAmountValue)} tercatat & dibagi ke 4 pos anggaran.`,
        "success"
      );
      setIncomeAmountRaw("");
      setIncomeNote("");
      setShowIncomePanel(false);
    }
  }

  function handleSelectPercentageCard(key: EnvelopeKey) {
    setSelectedPosKey(key);
    setHistoryFilter(key);
    if (collapseEnvelopes) setCollapseEnvelopes(false);
    setTimeout(() => {
      const el = document.getElementById(`pos-card-${key}`);
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 30);
  }

  const usedTotalPercent =
    report.budgetBase > 0
      ? Math.min(100, Math.round((report.totalExpense / report.budgetBase) * 100))
      : 0;

  const cycleTimePercent = Math.min(
    100,
    Math.round(
      (studentInsights.daysElapsedInCycle / Math.max(1, studentInsights.totalCycleDays)) * 100
    )
  );

  const livingRemainingTotal = report.envelopes
    .filter((e) => e.spec.key !== "darurat")
    .reduce((sum, e) => sum + Math.max(0, e.remaining), 0);

  const safeArcLength = Math.PI * 84; // Semi-circle radius 84
  const todaySpendRatio =
    studentInsights.dailySafeLimit > 0
      ? Math.min(1, studentInsights.spentToday / studentInsights.dailySafeLimit)
      : studentInsights.spentToday > 0
        ? 1
        : 0;
  const todaySpendPct =
    studentInsights.dailySafeLimit > 0
      ? Math.round((studentInsights.spentToday / studentInsights.dailySafeLimit) * 100)
      : 0;
  const safeArcOffset = safeArcLength * (1 - todaySpendRatio);
  const isOverDailySafe =
    studentInsights.dailySafeLimit > 0 &&
    studentInsights.spentToday > studentInsights.dailySafeLimit;

  const activeSetAsideEnv = setAsideTarget
    ? report.envelopes.find((ev) => ev.spec.key === setAsideTarget.key) ?? null
    : null;

  return (
    <div className="space-y-5">
      {/* Hero Header */}
      <div className="hero-header-glass rounded-[28px] p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent pb-0.5">
            Keuangan Bulanan
          </h1>
          <p className="text-xs text-stone-300/90 font-medium mt-0.5">
            Kelola Keuanganmu Lebih Bijak
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleHideBalances}
            title={
              hideBalances
                ? "Tampilkan nominal saldo"
                : "Sembunyikan nominal saldo (Mode Privasi)"
            }
            aria-label={hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
              hideBalances
                ? "bg-amber-500/20 border-amber-400/45 text-amber-200"
                : "bg-white/[0.06] hover:bg-white/15 border-white/15 hover:border-amber-400/30 text-stone-200 hover:text-amber-100"
            }`}
          >
            {hideBalances ? (
              <EyeOff className="h-3.5 w-3.5 text-[#F59E0B]" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-[#F59E0B]" />
            )}
            <span>{hideBalances ? "Tersembunyi" : "Privasi"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !isCompactMode;
              setCollapseEnvelopes(next);
              setCollapseSavings(next);
            }}
            className="rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 hover:border-amber-400/30 px-3 py-2 text-xs font-semibold text-stone-200 hover:text-amber-100 flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
            title={isCompactMode ? "Perluas semua bagian" : "Ringkas bagian bawah"}
          >
            {isCompactMode ? (
              <Maximize2 className="h-3.5 w-3.5 text-[#F59E0B]" />
            ) : (
              <Minimize2 className="h-3.5 w-3.5 text-[#F59E0B]" />
            )}
            <span>{isCompactMode ? "Perluas" : "Ringkas"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCycleDayDraft(String(cycleStartDay));
              setShowCycleSettings((prev) => !prev);
            }}
            className="flex-1 sm:flex-none rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/15 hover:border-amber-400/30 px-3.5 py-2 text-xs font-semibold text-amber-50 flex items-center justify-center gap-1.5 tabular-nums transition-all duration-150 active:scale-[0.97]"
          >
            <CalendarCog className="h-4 w-4 text-[#F59E0B]" />
            <span>Siklus Tgl {cycleStartDay}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIncomeDate(getTodayISO());
              setShowIncomePanel((prev) => !prev);
            }}
            className="flex-1 sm:flex-none rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] px-4 py-2 text-xs font-bold text-stone-950 flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Tambah Pemasukan</span>
          </button>
        </div>
      </div>

      {/* Quick Section Jump Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            { id: "fin-cycle", label: "Siklus & Batas Aman" },
            { id: "fin-wallets", label: "Dompet" },
            { id: "fin-envelopes", label: "Pos 50/15/20/15" },
            { id: "fin-savings", label: "Tabungan" },
            { id: "fin-history", label: "Grafik & Riwayat" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => scrollToFinanceSection(item.id)}
            className="rounded-xl bg-[#1C1410]/75 backdrop-blur-md border border-t-amber-200/20 border-x-white/10 border-b-white/5 hover:border-amber-400/35 px-3 py-1.5 text-[14px] font-medium text-stone-300 hover:text-amber-100 whitespace-nowrap transition-all duration-150 active:scale-[0.97]"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Cycle Start Day Settings */}
      {showCycleSettings && (
        <form
          onSubmit={handleSaveCycleDay}
          className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-5 border-[#F59E0B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-amber-50">
              Atur Tanggal Mulai Siklus Bulanan (1 – 28)
            </p>
            <p className="text-[14px] text-stone-400">
              Misalnya uang bulanan masuk tanggal <strong className="text-amber-200">25</strong>, siklus dihitung dari tgl 25 bulan lalu sampai tgl 24 bulan ini.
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
              className="w-20 rounded-xl bg-black/40 border border-[#F59E0B]/50 px-3 py-2 text-sm font-bold text-center text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.5)] text-stone-950 px-4 py-2 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={() => setShowCycleSettings(false)}
              className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 p-2 text-stone-300 transition-all duration-150 active:scale-[0.97]"
              aria-label="Tutup pengaturan siklus"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* Income Panel */}
      {showIncomePanel && (
        <form
          onSubmit={handleSaveIncome}
          className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-5 space-y-4 border-emerald-400/35"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center border border-emerald-400/30">
                <ArrowDownLeft className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-amber-50">Catat Pemasukan</h2>
                <p className="text-[14px] text-stone-400">
                  Masuk ke dompet pilihan &amp; otomatis dibagi ke 4 pos anggaran (50/15/20/15)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowIncomePanel(false)}
              className="p-1.5 rounded-lg text-stone-400 hover:text-amber-100 transition-colors duration-150"
              aria-label="Tutup form pemasukan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5 space-y-2">
              <div className="rounded-xl bg-black/35 border border-white/15 focus-within:border-emerald-400 px-3.5 py-2.5 flex items-center gap-2">
                <span className="text-xs font-semibold text-stone-400">Rp</span>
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
                  className="w-full bg-transparent text-lg font-bold text-emerald-300 tabular-nums placeholder:text-stone-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_INCOME_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setIncomeAmountRaw(String(amt))}
                    className="rounded-xl bg-white/[0.05] hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/40 py-1.5 text-[14px] font-semibold text-stone-200 hover:text-emerald-200 tabular-nums transition-all duration-150 active:scale-[0.97]"
                  >
                    {amt >= 1000000 ? `${amt / 1000000}Jt` : `${amt / 1000}k`}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-[14px] font-medium text-stone-400" htmlFor="income-wallet">
                Masuk ke Dompet
              </label>
              <select
                id="income-wallet"
                value={incomeWalletId}
                onChange={(e) => setIncomeWalletId(e.target.value)}
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2.5 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-[#1C1410]">
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[14px] font-medium text-stone-400" htmlFor="income-date">
                Tanggal
              </label>
              <input
                id="income-date"
                type="date"
                value={incomeDate}
                onChange={(e) => setIncomeDate(e.target.value)}
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2.5 text-xs text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[14px] font-medium text-stone-400" htmlFor="income-note">
                Catatan
              </label>
              <input
                id="income-note"
                type="text"
                value={incomeNote}
                onChange={(e) => setIncomeNote(e.target.value)}
                placeholder="Uang bulanan"
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>
          </div>

          {incomeAmountValue > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-3">
              {BUDGET_ENVELOPES.map((env) => (
                <div key={env.key} className="space-y-0.5">
                  <p className="text-[13px] text-stone-400 tabular-nums">
                    {env.shortName} ({env.percent}%)
                  </p>
                  <p className="text-xs font-bold text-emerald-200 tabular-nums">
                    +{formatIDR(Math.round((incomeAmountValue * env.percent) / 100))}
                  </p>
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={savingIncome || incomeAmountValue <= 0}
            className="w-full sm:w-auto rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] disabled:opacity-45 disabled:hover:shadow-none px-5 py-2.5 text-xs font-bold text-stone-950 flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
          >
            <Check className="h-4 w-4" />
            {savingIncome ? "Menyimpan..." : "Simpan & Bagi ke 4 Pos"}
          </button>
        </form>
      )}

      {/* 1. Cycle Overview & Today's Safe Limit */}
      <div id="fin-cycle" className="grid grid-cols-1 lg:grid-cols-12 gap-5 scroll-mt-20">
        <section className="lg:col-span-7 night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-3 py-1 text-xs font-semibold text-amber-200 tabular-nums">
              <CalendarDays className="h-3.5 w-3.5 text-[#F59E0B]" />
              Hari Ini: {todayLongLabel}
            </span>
            <span className="text-[14px] font-semibold text-stone-400 tabular-nums">
              Hari ke-{studentInsights.daysElapsedInCycle} dari{" "}
              {studentInsights.totalCycleDays} • {studentInsights.daysRemainingInCycle} hari tersisa
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCycleOffset((o) => o - 1)}
              className="h-9 w-9 rounded-xl bg-white/[0.06] hover:bg-[#F59E0B]/15 border border-white/10 hover:border-amber-400/30 flex items-center justify-center text-stone-200 transition-all duration-150 active:scale-[0.97]"
              aria-label="Siklus sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="text-center">
              <p className="font-display text-sm sm:text-base font-bold text-amber-50 tabular-nums">
                {activeCycle.label}
              </p>
              <p className="text-[14px] text-stone-400 tabular-nums">
                {activeCycle.isCurrent ? (
                  <span className="text-[#F59E0B] font-semibold">
                    Siklus Aktif ({cycleTimePercent}% berlalu)
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCycleOffset(0)}
                    className="text-[#F59E0B] underline font-medium"
                  >
                    Kembali ke siklus sekarang
                  </button>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCycleOffset((o) => o + 1)}
              className="h-9 w-9 rounded-xl bg-white/[0.06] hover:bg-[#F59E0B]/15 border border-white/10 hover:border-amber-400/30 flex items-center justify-center text-stone-200 transition-all duration-150 active:scale-[0.97]"
              aria-label="Siklus berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/25 hover:border-amber-400/40 transition-colors duration-200 p-3 sm:p-3.5 min-w-0">
              <p className="text-[13px] sm:text-[14px] text-stone-300">Saldo Dasar</p>
              <p className="mt-1 text-xs min-[420px]:text-xs sm:text-lg font-bold text-amber-200 tabular-nums truncate">
                {formatMoney(report.budgetBase, hideBalances)}
              </p>
            </div>
            <div className="rounded-2xl bg-rose-500/10 border border-rose-400/25 hover:border-rose-400/45 transition-colors duration-200 p-3 sm:p-3.5 min-w-0">
              <p className="text-[13px] sm:text-[14px] text-stone-300">Terpakai</p>
              <p className="mt-1 text-xs min-[420px]:text-xs sm:text-lg font-bold text-rose-300 tabular-nums truncate">
                {formatMoney(report.totalExpense, hideBalances)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/[0.05] border border-white/10 hover:border-amber-400/30 transition-colors duration-200 p-3 sm:p-3.5 min-w-0">
              <p className="text-[13px] sm:text-[14px] text-stone-300">Sisa Siklus</p>
              <p
                className={`mt-1 text-xs min-[420px]:text-xs sm:text-lg font-bold tabular-nums truncate ${
                  report.remainingBalance >= 0
                    ? "bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent"
                    : "text-rose-400"
                }`}
              >
                {formatMoney(report.remainingBalance, hideBalances)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[14px] text-stone-400 tabular-nums">
              <span>Pengeluaran vs waktu siklus ({cycleTimePercent}%)</span>
              <span className="font-bold text-amber-200">{usedTotalPercent}% terpakai</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  usedTotalPercent >= 95
                    ? "bg-rose-500"
                    : usedTotalPercent >= 80
                      ? "bg-orange-400"
                      : "bg-[#F59E0B]"
                }`}
                style={{ width: `${usedTotalPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* Today's Safe Spend Card — Sculptural Semi-Circle Arc Gauge */}
        <section className="relative overflow-hidden lg:col-span-5 night-glass-card backdrop-blur-md border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_16px_38px_-10px_rgba(0,0,0,0.72)] hover:border-amber-400/35 transition-colors duration-200 rounded-[28px] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
                <span className="h-7 w-7 rounded-full bg-amber-500/15 border border-amber-500/35 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <ShieldAlert className="h-4 w-4" />
                </span>
                Batas Aman Hari Ini
              </h2>
              <span className="rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-2.5 py-0.5 text-[13px] font-bold text-amber-200 tabular-nums shrink-0">
                {studentInsights.daysRemainingInCycle} hari tersisa
              </span>
            </div>

            {/* Semi-Circular Speedometer / Arc Gauge */}
            <div className="relative flex flex-col items-center pt-1">
              <svg
                className="w-full max-w-[232px] h-[116px] overflow-visible"
                viewBox="0 0 220 116"
              >
                <defs>
                  <linearGradient id="safeGaugeGold" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FEF3C7" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                  <linearGradient id="safeGaugeRose" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FB7185" />
                    <stop offset="100%" stopColor="#F43F5E" />
                  </linearGradient>
                </defs>
                {/* Track Arc */}
                <path
                  d="M 26 102 A 84 84 0 0 1 194 102"
                  fill="none"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
                {/* Filled Spend Arc */}
                <path
                  d="M 26 102 A 84 84 0 0 1 194 102"
                  fill="none"
                  stroke={isOverDailySafe ? "url(#safeGaugeRose)" : "url(#safeGaugeGold)"}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={safeArcLength}
                  strokeDashoffset={safeArcOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>

              {/* Centered Readout Nestled Inside the Arch */}
              <div className="-mt-14 text-center space-y-0.5">
                <p className="font-display text-2xl sm:text-[26px] font-extrabold tabular-nums flex items-baseline justify-center gap-1 leading-none">
                  <span className="bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent">
                    {formatMoney(studentInsights.dailySafeLimit, hideBalances)}
                  </span>
                  <span className="font-sans text-[14px] font-medium text-stone-400">
                    /hari
                  </span>
                </p>
                <p
                  className={`text-[13px] font-semibold tabular-nums ${
                    isOverDailySafe ? "text-rose-400" : "text-amber-300/85"
                  }`}
                >
                  {todaySpendPct}% dari batas aman hari ini
                </p>
              </div>
            </div>

            <p className="text-[13px] text-stone-400 text-center tabular-nums">
              Otomatis: {formatMoney(livingRemainingTotal + studentInsights.spentToday, hideBalances)} (85% pos hidup) ÷ {studentInsights.daysRemainingInCycle} hari
            </p>

            <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 flex items-center justify-between text-xs tabular-nums">
              <div>
                <p className="text-[13px] text-stone-400">Terpakai Hari Ini</p>
                <p className="font-bold text-amber-50 mt-0.5">
                  {formatMoney(studentInsights.spentToday, hideBalances)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[13px] text-stone-400">Sisa Hari Ini</p>
                <p
                  className={`font-bold mt-0.5 ${
                    studentInsights.remainingTodayAllowance >= 0
                      ? "text-emerald-300"
                      : "text-rose-400"
                  }`}
                >
                  {formatMoney(studentInsights.remainingTodayAllowance, hideBalances)}
                </p>
              </div>
            </div>
          </div>

          {studentInsights.emergencyGap > 0 && activeCycle.isCurrent ? (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-3 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-emerald-200 tabular-nums">
                  15% Dana Darurat ({formatMoney(studentInsights.emergencyAllocated, hideBalances)})
                </p>
                <p className="text-[13px] text-emerald-300/80 tabular-nums">
                  {formatMoney(studentInsights.emergencyGap, hideBalances)} lagi untuk disisihkan
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSetAsideTarget({
                    key: "darurat",
                    suggestedAmount: studentInsights.emergencyGap,
                  })
                }
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 hover:shadow-[0_0_16px_-3px_rgba(16,185,129,0.5)] px-3 py-1.5 text-[14px] font-bold text-stone-950 shrink-0 transition-all duration-150 active:scale-[0.97]"
              >
                Sisihkan
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5 text-[14px] text-stone-300">
              {studentInsights.emergencyAllocated > 0
                ? "Bagus! Dana Darurat 15% siklus ini sudah aman."
                : "Tambah saldo dompet atau catat Pemasukan untuk mengaktifkan batas aman."}
            </div>
          )}
        </section>
      </div>

      {/* 2. Wallets & Accounts */}
      <div id="fin-wallets" className="scroll-mt-20">
        <WalletsSection
          walletBalances={walletBalances}
          totalWalletBalance={totalWalletBalance}
          walletMap={walletMap}
        />
      </div>

      {/* 3. Percentage Split from Base Balance */}
      <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50">
              Pembagian Persentase dari Saldo Dasar
            </h2>
            <p className="text-[14px] text-stone-400 tabular-nums">
              {report.totalMonthlySavings > 0
                ? `Total ${formatMoney(report.grossBase, hideBalances)} − Tabungan Bulan Ini ${formatMoney(report.totalMonthlySavings, hideBalances)} = Dasar ${formatMoney(report.budgetBase, hideBalances)}`
                : "Klik pos anggaran di bawah untuk menyorot detailnya"}
            </p>
          </div>
          <span className="rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-3 py-1 text-xs font-bold text-amber-200 tabular-nums">
            Dasar: {formatMoney(report.budgetBase, hideBalances)}
          </span>
        </div>

        <div className="h-2.5 rounded-full overflow-hidden flex gap-0.5 bg-white/10">
          {report.envelopes.map((env) => (
            <button
              key={env.spec.key}
              type="button"
              onClick={() => handleSelectPercentageCard(env.spec.key)}
              style={{
                width: `${env.spec.percent}%`,
                backgroundColor: env.spec.color,
              }}
              className="h-full hover:opacity-85 transition"
              title={`${env.spec.name}: ${env.spec.percent}% (${formatIDR(env.allocated)})`}
            />
          ))}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {report.envelopes.map((env) => {
            const isSelected = selectedPosKey === env.spec.key;
            return (
              <button
                key={env.spec.key}
                type="button"
                onClick={() => handleSelectPercentageCard(env.spec.key)}
                className={`rounded-2xl p-3.5 text-left border transition-all duration-200 active:scale-[0.97] space-y-2 ${
                  isSelected
                    ? "bg-[#F59E0B]/15 border-[#F59E0B] ring-2 ring-[#F59E0B]/25"
                    : "bg-white/[0.04] border-white/10 hover:border-amber-400/30 hover:bg-white/[0.07]"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${env.spec.color}28`,
                      color: env.spec.color,
                    }}
                  >
                    {renderCategoryIcon(env.spec.icon, "h-3.5 w-3.5")}
                  </span>
                  <span
                    className="rounded-md px-2 py-0.5 text-[14px] font-bold tabular-nums"
                    style={{
                      backgroundColor: `${env.spec.color}28`,
                      color: env.spec.color,
                    }}
                  >
                    {env.spec.percent}%
                  </span>
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-stone-300 truncate">
                    {env.spec.name}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-amber-50 tabular-nums mt-0.5">
                    {formatMoney(env.allocated, hideBalances)}
                  </p>
                  <p className="text-[13px] text-stone-400 tabular-nums mt-0.5">
                    Sisa: <strong className="text-amber-200">{formatMoney(env.remaining, hideBalances)}</strong>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Monthly Bucket Breakdown (50 / 15 / 20 / 15) */}
      <section id="fin-envelopes" className="space-y-3 scroll-mt-20">
        <div className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50">
              Rincian Pos Bulanan (50 / 15 / 20 / 15)
            </h2>
            <p className="text-[14px] text-stone-400">
              {report.totalMonthlySavings > 0
                ? "Dihitung otomatis dari Saldo Dasar (setelah dikurangi Tabungan Bulan Ini)"
                : report.usingWalletFallback
                  ? "Terhubung otomatis ke Total Saldo Dompet di atas"
                  : "Terhubung otomatis ke Pemasukan siklus ini"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {report.budgetBase === 0 && (
              <button
                type="button"
                onClick={() => setShowIncomePanel(true)}
                className="text-xs font-semibold text-[#F59E0B] hover:text-amber-300 transition-colors duration-150"
              >
                + Tambah Pemasukan
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapseEnvelopes((c) => !c)}
              className="rounded-xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
            >
              {collapseEnvelopes ? (
                <Maximize2 className="h-3.5 w-3.5" />
              ) : (
                <Minimize2 className="h-3.5 w-3.5" />
              )}
              <span>{collapseEnvelopes ? "Perbesar" : "Ringkas"}</span>
            </button>
          </div>
        </div>

        {!collapseEnvelopes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {report.envelopes.map((env) => {
            const isExpanded = selectedPosKey === env.spec.key;
            const isEmergency = env.spec.key === "darurat";

            const barColor = isEmergency
              ? "bg-emerald-400"
              : env.status === "over"
                ? "bg-rose-500"
                : env.status === "warning"
                  ? "bg-orange-400"
                  : "bg-[#F59E0B]";

            const statusBadge = isEmergency
              ? env.spent >= env.allocated && env.allocated > 0
                ? {
                    text: "Target Tercapai",
                    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
                  }
                : {
                    text: `${env.usedPercent}% Disisihkan`,
                    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
                  }
              : env.status === "over"
                ? {
                    text: "Melebihi Batas",
                    cls: "bg-rose-500/15 text-rose-300 border-rose-400/30",
                  }
                : env.status === "warning"
                  ? {
                      text: "Hampir Penuh",
                      cls: "bg-orange-500/15 text-orange-300 border-orange-400/30",
                    }
                  : {
                      text: "Aman",
                      cls: "bg-[#F59E0B]/15 text-amber-200 border-[#F59E0B]/30",
                    };

            return (
              <div
                id={`pos-card-${env.spec.key}`}
                key={env.spec.key}
                className={`night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-5 space-y-3 ${
                  isExpanded ? "border-[#F59E0B] ring-2 ring-[#F59E0B]/25" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${env.spec.color}28`,
                        color: env.spec.color,
                      }}
                    >
                      {renderCategoryIcon(env.spec.icon, "h-5 w-5")}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-amber-50">{env.spec.name}</h3>
                        <span
                          className="rounded-lg px-2 py-0.5 text-[13px] font-bold tabular-nums"
                          style={{
                            backgroundColor: `${env.spec.color}28`,
                            color: env.spec.color,
                          }}
                        >
                          {env.spec.percent}%
                        </span>
                      </div>
                      <p className="text-[14px] text-stone-400 truncate mt-0.5">
                        {env.spec.examples}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[13px] font-semibold tabular-nums ${statusBadge.cls}`}
                    >
                      {statusBadge.text}
                    </span>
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
                      className="rounded-lg bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_16px_-3px_rgba(245,158,11,0.55)] px-2.5 py-0.5 text-[13px] font-bold text-stone-950 transition-all duration-150 active:scale-[0.97]"
                    >
                      Sisihkan
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 rounded-2xl bg-black/30 border border-white/10 p-3 text-left">
                  <div className="flex items-center justify-between min-[420px]:block min-w-0">
                    <p className="text-[13px] text-stone-400">
                      {isEmergency ? "Target 15%" : "Alokasi"}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-amber-50 tabular-nums min-[420px]:mt-0.5 truncate">
                      {formatMoney(env.allocated, hideBalances)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between min-[420px]:block min-w-0">
                    <p className="text-[13px] text-stone-400">
                      {isEmergency ? "Disisihkan" : "Terpakai"}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-stone-200 tabular-nums min-[420px]:mt-0.5 truncate">
                      {formatMoney(env.spent, hideBalances)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between min-[420px]:block min-w-0">
                    <p className="text-[13px] text-stone-400">Sisa</p>
                    <p
                      className={`text-xs sm:text-sm font-bold tabular-nums min-[420px]:mt-0.5 truncate ${
                        isEmergency
                          ? "text-emerald-300"
                          : env.remaining < 0
                            ? "text-rose-400"
                            : "text-[#F59E0B]"
                      }`}
                    >
                      {formatMoney(isEmergency ? Math.max(0, env.remaining) : env.remaining, hideBalances)}
                    </p>
                  </div>
                </div>

                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.min(env.usedPercent, 100)}%` }}
                  />
                </div>

                <div className="pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPosKey(isExpanded ? null : env.spec.key)
                    }
                    className="w-full flex items-center justify-between text-xs text-stone-400 hover:text-amber-200 py-1 transition-colors duration-150"
                  >
                    <span className="tabular-nums">
                      Detail {env.spec.shortName} ({env.transactions.length} entri)
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2 space-y-1.5">
                      {env.transactions.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 px-3 py-4 flex flex-col items-center justify-center text-center gap-1.5">
                          <ReceiptText className="h-4 w-4 text-stone-500" strokeWidth={1.5} />
                          <p className="text-[14px] text-stone-400">
                            Belum ada entri di {env.spec.name} untuk siklus ini.
                          </p>
                        </div>
                      ) : (
                        env.transactions.map((tx) => {
                          const wName = walletMap.get(tx.wallet_id)?.name ?? "Dompet";
                          return (
                            <div
                              key={tx.id}
                              className="rounded-xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 transition-colors duration-200 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-amber-50 truncate">
                                  {tx.note || env.spec.name}
                                </p>
                                <p className="text-[13px] text-stone-400 tabular-nums">
                                  {wName} • {formatDateID(tx.transaction_date)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-bold text-rose-400 tabular-nums">
                                  -{formatMoney(tx.amount, hideBalances)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteTransaction(tx.id);
                                    toast("Entri dihapus.", "info");
                                  }}
                                  className="p-1 text-stone-400 hover:text-rose-400 transition-colors duration-150"
                                  aria-label="Hapus entri"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* 5. Monthly Savings (5th Component — Deducts Base) */}
      <div id="fin-savings" className="scroll-mt-20">
        <MonthlySavingsSection
          report={report}
          defaultWalletId={defaultWalletId}
          walletMap={walletMap}
          collapsed={collapseSavings}
          onToggleCollapse={() => setCollapseSavings((c) => !c)}
        />
      </div>

      {/* 6. 7-Day Spend Chart & Cycle History */}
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

      {/* Modal Sisihkan Dana ke Pos Anggaran */}
      <SetAsideModal
        targetEnv={activeSetAsideEnv}
        suggestedAmount={setAsideTarget?.suggestedAmount}
        defaultWalletId={defaultWalletId}
        onClose={() => setSetAsideTarget(null)}
      />
    </div>
  );
}
