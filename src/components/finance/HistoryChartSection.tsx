"use client";

import { ArrowDownLeft, ArrowLeftRight, ReceiptText, Trash2, TrendingUp } from "lucide-react";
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
          8,
          Math.min(
            94,
            Math.round((studentInsights.dailySafeLimit / max7DayAmount) * 100)
          )
        )
      : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <section className="lg:col-span-4 night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
            <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
              <TrendingUp className="h-4 w-4" />
            </span>
            7 Hari Terakhir
          </h2>
          <span className="text-[10px] text-stone-400 shrink-0">Tanpa tabungan</span>
        </div>

        <div className="relative pt-3">
          {/* Dashed Safe-Limit Reference Line */}
          {safeLimitPct > 0 && (
            <div
              className="pointer-events-none absolute left-0 right-0 z-10 border-t border-dashed border-[#F59E0B]/60 flex justify-end"
              style={{ bottom: `calc(22px + ${(safeLimitPct / 100) * 86}px)` }}
            >
              <span className="-mt-3.5 rounded-md bg-[#1C1410]/95 border border-[#F59E0B]/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
                Batas Aman
              </span>
            </div>
          )}

          <div className="grid grid-cols-7 gap-2 items-end h-32">
            {studentInsights.last7Days.map((day) => {
              const heightPct =
                day.amount > 0
                  ? Math.max(10, Math.round((day.amount / max7DayAmount) * 100))
                  : 4;
              const overLimit =
                studentInsights.dailySafeLimit > 0 &&
                day.amount > studentInsights.dailySafeLimit;

              return (
                <div
                  key={day.dateISO}
                  className="flex flex-col items-center gap-1.5 h-full justify-end group"
                  title={`${day.label} (${day.dateISO}): ${formatMoney(day.amount, hideBalances)}`}
                >
                  <span className="text-[10px] font-medium text-stone-200 tabular-nums opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition">
                    {day.amount > 0
                      ? hideBalances
                        ? "•••"
                        : `${Math.round(day.amount / 1000)}k`
                      : ""}
                  </span>
                  <div className="w-full max-w-[26px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all ${
                        day.amount === 0
                          ? "bg-white/10"
                          : overLimit
                            ? "bg-rose-500"
                            : day.isToday
                              ? "bg-[#F59E0B]"
                              : "bg-amber-400/70"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-medium ${
                      day.isToday ? "text-[#F59E0B] font-bold" : "text-stone-400"
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="lg:col-span-8 night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-base font-bold text-amber-50 tabular-nums">
            Semua Catatan Siklus ({filteredHistory.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Semua" },
                { id: "income", label: "Pemasukan" },
                { id: "savings", label: "Tabungan" },
                { id: "transfer", label: "Transfer" },
                { id: "wajib", label: "Wajib 50%" },
                { id: "kuliah", label: "Kuliah 15%" },
                { id: "nongkrong", label: "Nongkrong 20%" },
                { id: "darurat", label: "Darurat 15%" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onFilterChange(chip.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap border transition-all duration-150 active:scale-[0.97] ${
                  historyFilter === chip.id
                    ? "bg-[#F59E0B] border-[#F59E0B] text-stone-950 font-bold"
                    : "bg-white/[0.05] border-white/10 text-stone-300 hover:text-amber-100 hover:border-amber-400/30"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-9 flex flex-col items-center justify-center text-center gap-2">
            <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
              <ReceiptText className="h-5 w-5" strokeWidth={1.5} />
            </span>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-stone-300">
                Belum ada catatan transaksi
              </p>
              <p className="text-[11px] text-stone-400 max-w-[280px] leading-relaxed tabular-nums">
                Belum ada entri untuk filter ini pada periode {activeCycle.label}.
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredHistory.map((tx) => {
              const isIncome = tx.type === "income";
              const isTransfer = tx.type === "transfer";
              const cat = tx.category_id ? categoryMap.get(tx.category_id) : null;
              const isSavings = cat ? isMonthlySavingsCategory(cat.name) : false;
              const fromWallet = walletMap.get(tx.wallet_id)?.name ?? "Dompet";
              const toWallet = tx.transfer_to_wallet_id
                ? walletMap.get(tx.transfer_to_wallet_id)?.name ?? "Dompet"
                : null;

              return (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isTransfer
                          ? "#F59E0B28"
                          : isSavings
                            ? "#14B8A628"
                            : `${cat?.color ?? (isIncome ? "#10B981" : "#A8A29E")}28`,
                        color: isTransfer
                          ? "#F59E0B"
                          : isSavings
                            ? "#2DD4BF"
                            : cat?.color ?? (isIncome ? "#34D399" : "#D6D3D1"),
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
                      <p className="text-xs sm:text-sm font-medium text-amber-50 truncate">
                        {tx.note ||
                          (isTransfer
                            ? `Transfer ${fromWallet} → ${toWallet}`
                            : cat?.name || (isIncome ? "Pemasukan" : "Pengeluaran"))}
                      </p>
                      <p className="text-[11px] text-stone-400 truncate tabular-nums">
                        {isTransfer
                          ? `${fromWallet} → ${toWallet}`
                          : `${cat?.name ?? (isIncome ? "Pemasukan" : "Umum")} • ${fromWallet}`}{" "}
                        • {formatDateID(tx.transaction_date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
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
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors duration-150"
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
      </section>
    </div>
  );
}
