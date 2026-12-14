"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ReceiptText,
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

const FILTER_CHIPS: { id: HistoryFilterKey; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "income", label: "Masuk" },
  { id: "savings", label: "Tabungan" },
  { id: "transfer", label: "Transfer" },
  { id: "wajib", label: "Wajib" },
  { id: "kuliah", label: "Kuliah" },
  { id: "nongkrong", label: "Nongkrong" },
  { id: "darurat", label: "Darurat" },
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

  return (
    <section className="space-y-4">
      {/* Open Zen Header */}
      <div className="px-1">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
          Ritme &amp; Struk Siklus
        </p>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
          Grafik 7 Hari &amp; Riwayat
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Zen Skyline 7-Day Vertical Capsule Bar Chart */}
        <div className="lg:col-span-5 rounded-[32px] bg-black/42 border border-white/15 border-t-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-white">
              Pengeluaran 7 Hari
            </h3>
            <span className="rounded-full bg-black/45 border border-white/14 px-2.5 py-0.5 text-[11.5px] text-stone-300">
              Non-tabungan
            </span>
          </div>

          <div className="relative pt-4">
            {/* Dashed Safe-Limit Reference Line */}
            {safeLimitPct > 0 && (
              <div
                className="pointer-events-none absolute left-0 right-0 z-10 border-t border-dashed border-[#F59E0B]/60 flex justify-end"
                style={{
                  bottom: `calc(24px + ${(safeLimitPct / 100) * 96}px)`,
                }}
              >
                <span className="-mt-3.5 rounded-full bg-black/80 border border-[#F59E0B]/50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-200 tabular-nums">
                  Batas Aman
                </span>
              </div>
            )}

            <div className="grid grid-cols-7 gap-2 items-end h-36">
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
                    className="flex flex-col items-center gap-2 h-full justify-end"
                    title={`${day.label} (${day.dateISO}): ${formatMoney(day.amount, hideBalances)}`}
                  >
                    <span
                      className={`text-[10.5px] font-semibold tabular-nums leading-none ${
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
                      className={`w-full max-w-[26px] flex-1 rounded-full bg-black/35 border p-[2px] flex items-end overflow-hidden ${
                        day.isToday
                          ? "border-amber-300/40"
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
                      className={`text-[11.5px] leading-none ${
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

        {/* Right: Tactile Zen Glass Receipt Ledger */}
        <div className="lg:col-span-7 rounded-[32px] bg-black/42 border border-white/15 border-t-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-amber-200/20">
            <h3 className="font-display text-lg font-bold text-white tabular-nums">
              Struk Siklus ({filteredHistory.length})
            </h3>
            <span className="text-[12px] text-stone-300/85 truncate max-w-[140px] sm:max-w-none">
              {activeCycle.label}
            </span>
          </div>

          {/* Horizontal Single-Row Pill Filter Carousel on Mobile */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTER_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onFilterChange(chip.id)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold whitespace-nowrap border transition-all active:scale-[0.96] shrink-0 ${
                  historyFilter === chip.id
                    ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 border-amber-300 text-stone-950 font-bold"
                    : "bg-black/45 border-white/12 text-stone-200 hover:text-amber-100"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-white/15 bg-black/30 px-4 py-9 flex flex-col items-center justify-center text-center gap-2">
              <span className="h-10 w-10 rounded-full bg-black/45 border border-white/12 flex items-center justify-center text-stone-300">
                <ReceiptText className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <p className="text-xs font-semibold text-white">
                Belum ada catatan transaksi
              </p>
              <p className="text-[12.5px] text-stone-300/80 max-w-[260px] leading-relaxed">
                Belum ada entri untuk filter ini pada periode {activeCycle.label}.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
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
                    className="py-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-9 w-9 rounded-full border border-white/12 flex items-center justify-center shrink-0"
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
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : isIncome ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          renderCategoryIcon(cat?.icon ?? "tag", "h-4 w-4")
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
                        <p className="text-[12px] text-stone-300/80 truncate tabular-nums">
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
                        className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
