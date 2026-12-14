"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Coffee,
  Home,
  PiggyBank,
  ReceiptText,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  isMonthlySavingsCategory,
  type BillingCycle,
  type EnvelopeKey,
  type StudentDailyInsights,
} from "@/lib/finance";
import { formatDateID, formatMoney } from "@/lib/format";
import { renderCategoryIcon } from "@/components/finance/CategoryIcon";
import type { FinanceCategory, Transaction, Wallet } from "@/types/database";

export type HistoryFilterKey =
  | "all"
  | "income"
  | "transfer"
  | "savings"
  | EnvelopeKey;

interface HistoryChartSectionProps {
  activeCycle: BillingCycle;
  studentInsights: StudentDailyInsights;
  filteredHistory: Transaction[];
  historyFilter: HistoryFilterKey;
  onFilterChange: (next: HistoryFilterKey) => void;
  walletMap: Map<string, Wallet>;
  categoryMap: Map<string, FinanceCategory>;
}

const FILTER_CHIPS: {
  id: HistoryFilterKey;
  label: string;
  renderIcon: (cls: string) => React.ReactNode;
}[] = [
  { id: "all", label: "Semua", renderIcon: (c) => <Sparkles className={c} /> },
  {
    id: "income",
    label: "Masuk",
    renderIcon: (c) => <ArrowDownLeft className={c} />,
  },
  {
    id: "savings",
    label: "Tabungan",
    renderIcon: (c) => <PiggyBank className={c} />,
  },
  {
    id: "transfer",
    label: "Transfer",
    renderIcon: (c) => <ArrowLeftRight className={c} />,
  },
  { id: "wajib", label: "Wajib", renderIcon: (c) => <Home className={c} /> },
  {
    id: "kuliah",
    label: "Kuliah",
    renderIcon: (c) => <BookOpen className={c} />,
  },
  {
    id: "nongkrong",
    label: "Nongkrong",
    renderIcon: (c) => <Coffee className={c} />,
  },
  {
    id: "darurat",
    label: "Darurat",
    renderIcon: (c) => <ShieldCheck className={c} />,
  },
];

export function HistoryChartSection({
  activeCycle,
  studentInsights,
  filteredHistory,
  historyFilter,
  onFilterChange,
  walletMap,
  categoryMap,
}: HistoryChartSectionProps) {
  const { hideBalances, deleteTransaction } = useLifeOS();
  const { toast } = useToast();

  const max7DayAmount = Math.max(
    ...studentInsights.last7Days.map((d) => d.amount),
    studentInsights.dailySafeLimit || 1,
    1
  );
  const safeLimitPct =
    studentInsights.dailySafeLimit > 0
      ? Math.max(
          10,
          Math.min(
            92,
            Math.round((studentInsights.dailySafeLimit / max7DayAmount) * 100)
          )
        )
      : 0;

  const total7DaySpend = studentInsights.last7Days.reduce(
    (sum, d) => sum + d.amount,
    0
  );
  const avg7DaySpend = Math.round(total7DaySpend / 7);

  return (
    <section className="space-y-3.5">
      {/* Open Zen Header */}
      <div className="px-1">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
          Ritme &amp; Struk Siklus
        </p>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
          Grafik 7 Hari &amp; Riwayat
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Featherlight Zen Skyline 7-Day Chart */}
        <div className="lg:col-span-5 rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate">
                  Pengeluaran 7 Hari
                </h3>
                <p className="text-[11px] text-stone-300/80 tabular-nums truncate">
                  Rata-rata {formatMoney(avg7DaySpend, hideBalances)}/hari
                </p>
              </div>
            </div>
            <span className="rounded-full bg-black/35 border border-white/12 px-2.5 py-0.5 text-[11px] text-stone-300 shrink-0">
              Non-tabungan
            </span>
          </div>

          <div className="relative pt-3">
            {/* Dashed Safe-Limit Reference Line */}
            {safeLimitPct > 0 && (
              <div
                className="pointer-events-none absolute left-0 right-0 z-10 border-t border-dashed border-[#F59E0B]/60 flex justify-end"
                style={{
                  bottom: `calc(24px + ${(safeLimitPct / 100) * 92}px)`,
                }}
              >
                <span className="-mt-3.5 rounded-full bg-black/75 border border-[#F59E0B]/50 px-2 py-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
                  Batas Aman
                </span>
              </div>
            )}

            <div className="grid grid-cols-7 gap-2 items-end h-32">
              {studentInsights.last7Days.map((day) => {
                const heightPct =
                  day.amount > 0
                    ? Math.max(
                        14,
                        Math.round((day.amount / max7DayAmount) * 100)
                      )
                    : 0;
                const overLimit =
                  studentInsights.dailySafeLimit > 0 &&
                  day.amount > studentInsights.dailySafeLimit;

                return (
                  <div
                    key={day.dateISO}
                    className="flex flex-col items-center gap-1.5 h-full justify-end"
                    title={`${day.label} (${day.dateISO}): ${formatMoney(day.amount, hideBalances)}`}
                  >
                    <span
                      className={`text-[10px] font-semibold tabular-nums leading-none ${
                        day.isToday
                          ? "text-amber-200"
                          : day.amount > 0
                            ? "text-stone-200/90"
                            : "text-stone-500"
                      }`}
                    >
                      {day.amount > 0
                        ? hideBalances
                          ? "••"
                          : `${Math.round(day.amount / 1000)}k`
                        : "·"}
                    </span>
                    <div
                      className={`w-full max-w-[24px] flex-1 rounded-full bg-black/28 border p-[2px] flex items-end overflow-hidden ${
                        day.isToday
                          ? "border-amber-300/45"
                          : "border-white/10"
                      }`}
                    >
                      {heightPct > 0 && (
                        <div
                          className={`w-full rounded-full transition-all duration-500 ${
                            overLimit
                              ? "bg-gradient-to-t from-rose-600 via-rose-400 to-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.45)]"
                              : day.isToday
                                ? "bg-gradient-to-t from-amber-600 via-[#F59E0B] to-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.6)]"
                                : "bg-gradient-to-t from-amber-700/75 via-amber-400/75 to-amber-200/85"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[11px] leading-none ${
                        day.isToday
                          ? "text-amber-200 font-bold"
                          : "text-stone-300/80 font-medium"
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Featherlight Translucent Zen Receipt Ledger */}
        <div className="lg:col-span-7 rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dashed border-amber-200/20">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                <ScrollText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-white tabular-nums leading-tight truncate">
                  Catatan Siklus ({filteredHistory.length})
                </h3>
                <p className="text-[11px] text-stone-300/80 truncate">
                  {activeCycle.label}
                </p>
              </div>
            </div>
          </div>

          {/* Horizontal Single-Row Iconic Pill Filter Carousel */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTER_CHIPS.map((chip) => {
              const active = historyFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => onFilterChange(chip.id)}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap border inline-flex items-center gap-1.5 transition-all active:scale-[0.96] shrink-0 ${
                    active
                      ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 border-amber-300 text-stone-950 font-bold"
                      : "bg-black/30 border-white/12 text-stone-200 hover:text-amber-100 hover:border-amber-200/35"
                  }`}
                >
                  {chip.renderIcon(
                    `h-3 w-3 shrink-0 ${active ? "text-stone-950" : "text-amber-300/85"}`
                  )}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-white/15 bg-black/22 px-4 py-8 flex flex-col items-center justify-center text-center gap-2">
              <span className="h-10 w-10 rounded-full bg-black/35 border border-white/12 flex items-center justify-center text-amber-200/80">
                <ReceiptText className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <p className="text-xs font-semibold text-white">
                Belum ada catatan transaksi
              </p>
              <p className="text-[12px] text-stone-300/80 max-w-[260px] leading-relaxed">
                Belum ada entri untuk filter ini pada periode {activeCycle.label}.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredHistory.map((tx) => {
                const isIncome = tx.type === "income";
                const isTransfer = tx.type === "transfer";
                const cat = tx.category_id
                  ? categoryMap.get(tx.category_id)
                  : null;
                const isSavings = cat
                  ? isMonthlySavingsCategory(cat.name)
                  : false;
                const fromWallet =
                  walletMap.get(tx.wallet_id)?.name ?? "Dompet";
                const toWallet = tx.transfer_to_wallet_id
                  ? walletMap.get(tx.transfer_to_wallet_id)?.name ?? "Dompet"
                  : null;

                return (
                  <div
                    key={tx.id}
                    className="rounded-[20px] bg-black/24 hover:bg-black/36 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-8.5 w-8.5 rounded-full border border-white/14 flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: isTransfer
                            ? "#F59E0B26"
                            : isSavings
                              ? "#14B8A626"
                              : `${cat?.color ?? (isIncome ? "#10B981" : "#A8A29E")}26`,
                          color: isTransfer
                            ? "#F59E0B"
                            : isSavings
                              ? "#2DD4BF"
                              : cat?.color ??
                                (isIncome ? "#34D399" : "#E7E5E4"),
                        }}
                      >
                        {isTransfer ? (
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                        ) : isIncome ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          renderCategoryIcon(cat?.icon ?? "tag", "h-3.5 w-3.5")
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-white truncate leading-snug">
                          {tx.note ||
                            (isTransfer
                              ? `Transfer ${fromWallet} → ${toWallet}`
                              : cat?.name ||
                                (isIncome ? "Pemasukan" : "Pengeluaran"))}
                        </p>
                        <p className="text-[11.5px] text-stone-300/80 truncate tabular-nums">
                          {isTransfer
                            ? `${fromWallet} → ${toWallet}`
                            : `${cat?.name ?? (isIncome ? "Pemasukan" : "Umum")} • ${fromWallet}`}{" "}
                          • {formatDateID(tx.transaction_date)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-xs sm:text-sm font-bold tabular-nums ${
                          isTransfer
                            ? "text-[#F59E0B]"
                            : isSavings
                              ? "text-teal-300"
                              : isIncome
                                ? "text-emerald-300"
                                : "text-rose-400"
                        }`}
                      >
                        {isTransfer ? "" : isIncome || isSavings ? "+" : "-"}
                        {formatMoney(tx.amount, hideBalances)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          deleteTransaction(tx.id);
                          toast("Transaksi dihapus.", "info");
                        }}
                        className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                        aria-label="Hapus transaksi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
