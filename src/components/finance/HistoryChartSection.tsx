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
import { hapticTap } from "@/lib/haptics";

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
  activeCls: string;
  idleIconCls: string;
  idleBorderCls: string;
  renderIcon: (cls: string) => React.ReactNode;
}[] = [
  {
    id: "all",
    label: "Semua",
    activeCls:
      "bg-gradient-to-b from-amber-200 via-amber-300 to-orange-400 border-amber-200 text-stone-950 shadow-[0_6px_16px_-6px_rgba(251,191,36,0.65)]",
    idleIconCls: "text-amber-300",
    idleBorderCls: "border-amber-200/25 hover:border-amber-300/50 text-amber-100/90",
    renderIcon: (c) => <Sparkles className={c} />,
  },
  {
    id: "income",
    label: "Masuk",
    activeCls:
      "bg-gradient-to-b from-emerald-200 via-emerald-300 to-teal-400 border-emerald-200 text-stone-950 shadow-[0_6px_16px_-6px_rgba(52,211,153,0.6)]",
    idleIconCls: "text-emerald-300",
    idleBorderCls: "border-emerald-200/25 hover:border-emerald-300/50 text-emerald-100/90",
    renderIcon: (c) => <ArrowDownLeft className={c} />,
  },
  {
    id: "savings",
    label: "Tabungan",
    activeCls:
      "bg-gradient-to-b from-teal-200 via-teal-300 to-cyan-400 border-teal-200 text-stone-950 shadow-[0_6px_16px_-6px_rgba(45,212,191,0.6)]",
    idleIconCls: "text-teal-300",
    idleBorderCls: "border-teal-200/25 hover:border-teal-300/50 text-teal-100/90",
    renderIcon: (c) => <PiggyBank className={c} />,
  },
  {
    id: "transfer",
    label: "Transfer",
    activeCls:
      "bg-gradient-to-b from-yellow-200 via-amber-300 to-amber-500 border-yellow-200 text-stone-950 shadow-[0_6px_16px_-6px_rgba(245,158,11,0.6)]",
    idleIconCls: "text-yellow-300",
    idleBorderCls: "border-yellow-200/25 hover:border-yellow-300/50 text-yellow-100/90",
    renderIcon: (c) => <ArrowLeftRight className={c} />,
  },
  {
    id: "wajib",
    label: "Wajib",
    activeCls:
      "bg-gradient-to-b from-sky-200 via-sky-300 to-cyan-400 border-sky-200 text-slate-950 shadow-[0_6px_16px_-6px_rgba(56,189,248,0.6)]",
    idleIconCls: "text-sky-300",
    idleBorderCls: "border-sky-200/25 hover:border-sky-300/50 text-sky-100/90",
    renderIcon: (c) => <Home className={c} />,
  },
  {
    id: "kuliah",
    label: "Kuliah",
    activeCls:
      "bg-gradient-to-b from-violet-200 via-violet-300 to-purple-400 border-violet-200 text-slate-950 shadow-[0_6px_16px_-6px_rgba(167,139,250,0.6)]",
    idleIconCls: "text-violet-300",
    idleBorderCls: "border-violet-200/25 hover:border-violet-300/50 text-violet-100/90",
    renderIcon: (c) => <BookOpen className={c} />,
  },
  {
    id: "nongkrong",
    label: "Nongkrong",
    activeCls:
      "bg-gradient-to-b from-orange-200 via-rose-300 to-pink-400 border-orange-200 text-stone-950 shadow-[0_6px_16px_-6px_rgba(251,146,60,0.6)]",
    idleIconCls: "text-orange-300",
    idleBorderCls: "border-orange-200/25 hover:border-orange-300/50 text-orange-100/90",
    renderIcon: (c) => <Coffee className={c} />,
  },
  {
    id: "darurat",
    label: "Darurat",
    activeCls:
      "bg-gradient-to-b from-emerald-200 via-teal-300 to-emerald-400 border-emerald-200 text-stone-950 shadow-[0_6px_16px_-6px_rgba(52,211,153,0.6)]",
    idleIconCls: "text-emerald-300",
    idleBorderCls: "border-emerald-200/25 hover:border-emerald-300/50 text-emerald-100/90",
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
    <section className="space-y-4">
      {/* Clean Header (Tanpa label "Ritme & Struk Siklus") */}
      <div className="px-1">
        <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-rose-100 via-amber-100 to-sky-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
          Grafik 7 Hari &amp; Riwayat
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Box-Free Floating 7-Day Crystal Skyline Chart */}
        <div className="lg:col-span-5 space-y-3.5 px-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-full bg-gradient-to-br from-sky-400/25 via-cyan-400/15 to-black/70 border border-sky-300/45 text-sky-200 flex items-center justify-center shadow-[0_0_14px_-4px_rgba(56,189,248,0.5)] shrink-0">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold bg-gradient-to-r from-sky-100 via-cyan-100 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] leading-tight truncate">
                  Pengeluaran 7 Hari
                </h3>
                <p className="text-[11.5px] text-sky-100/80 tabular-nums truncate">
                  Rata-rata{" "}
                  <strong className="text-amber-200">
                    {formatMoney(avg7DaySpend, hideBalances)}
                  </strong>
                  /hari
                </p>
              </div>
            </div>
            <span className="rounded-full bg-sky-400/12 border border-sky-300/30 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200 shrink-0">
              Non-tabungan
            </span>
          </div>

          <div className="relative pt-3 pb-1 border-b border-sky-200/15">
            {/* Dashed Safe-Limit Reference Line */}
            {safeLimitPct > 0 && (
              <div
                className="pointer-events-none absolute left-0 right-0 z-10 border-t border-dashed border-amber-300/70 flex justify-end"
                style={{
                  bottom: `calc(24px + ${(safeLimitPct / 100) * 92}px)`,
                }}
              >
                <span className="-mt-3.5 rounded-full bg-black/80 border border-amber-300/55 px-2 py-0.5 text-[10px] font-bold text-amber-200 tabular-nums shadow-[0_0_10px_rgba(251,191,36,0.35)]">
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
                      className={`text-[10px] font-bold tabular-nums leading-none ${
                        overLimit
                          ? "text-rose-300"
                          : day.isToday
                            ? "text-amber-200"
                            : day.amount > 0
                              ? "text-sky-200"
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
                      className={`w-full max-w-[24px] flex-1 rounded-full bg-black/38 border p-[2px] flex items-end overflow-hidden ${
                        day.isToday
                          ? "border-amber-300/55"
                          : "border-sky-200/18"
                      }`}
                    >
                      {heightPct > 0 && (
                        <div
                          className={`w-full rounded-full transition-all duration-500 ${
                            overLimit
                              ? "bg-gradient-to-t from-rose-600 via-rose-400 to-pink-200 shadow-[0_0_12px_rgba(244,63,94,0.5)]"
                              : day.isToday
                                ? "bg-gradient-to-t from-amber-500 via-yellow-300 to-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.65)]"
                                : "bg-gradient-to-t from-sky-600 via-cyan-400 to-emerald-200 shadow-[0_0_10px_rgba(56,189,248,0.35)]"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[11px] leading-none ${
                        day.isToday
                          ? "text-amber-200 font-bold"
                          : "text-sky-100/75 font-medium"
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

        {/* Right: Scrollable Boutique Receipt Ledger */}
        <div className="lg:col-span-7 lg:border-l lg:border-rose-200/15 lg:pl-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-9 w-9 rounded-full bg-gradient-to-br from-rose-400/25 via-amber-400/15 to-black/70 border border-rose-300/45 text-rose-200 flex items-center justify-center shadow-[0_0_14px_-4px_rgba(251,113,133,0.45)] shrink-0">
                <ScrollText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-display text-base sm:text-lg font-bold bg-gradient-to-r from-rose-100 via-amber-100 to-yellow-200 bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] leading-tight">
                    Catatan Siklus
                  </h3>
                  <span className="rounded-full bg-rose-400/16 border border-rose-300/40 px-2.5 py-0.5 text-[11px] font-bold text-rose-200 tabular-nums">
                    {filteredHistory.length}
                  </span>
                </div>
                <p className="text-[11px] text-amber-100/75 truncate mt-0.5">
                  {activeCycle.label}
                </p>
              </div>
            </div>
          </div>

          {/* Horizontal Single-Row Jewel-Glass Pill Filter Carousel */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTER_CHIPS.map((chip) => {
              const active = historyFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onFilterChange(chip.id);
                  }}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-bold whitespace-nowrap border inline-flex items-center gap-1.5 transition-all active:scale-[0.95] shrink-0 ${
                    active
                      ? chip.activeCls
                      : `bg-black/48 ${chip.idleBorderCls}`
                  }`}
                >
                  {chip.renderIcon(
                    `h-3 w-3 shrink-0 ${active ? "text-stone-950" : chip.idleIconCls}`
                  )}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-tl-[10px] rounded-br-[10px] rounded-tr-[22px] rounded-bl-[22px] border border-dashed border-rose-200/25 bg-black/32 px-4 py-4 flex items-center justify-center gap-2 text-center">
              <ReceiptText
                className="h-4 w-4 text-rose-200/80 shrink-0"
                strokeWidth={1.6}
              />
              <p className="text-xs text-rose-100/80">
                Belum ada catatan transaksi untuk filter ini ({activeCycle.label}).
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="max-h-[340px] sm:max-h-[380px] lg:max-h-[440px] overflow-y-auto pr-1.5 space-y-2">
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

                  const spineCls = isTransfer
                    ? "bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 shadow-[0_0_10px_rgba(251,191,36,0.7)]"
                    : isSavings
                      ? "bg-gradient-to-b from-teal-200 via-teal-400 to-cyan-500 shadow-[0_0_10px_rgba(45,212,191,0.7)]"
                      : isIncome
                        ? "bg-gradient-to-b from-emerald-200 via-emerald-400 to-teal-500 shadow-[0_0_10px_rgba(52,211,153,0.7)]"
                        : "bg-gradient-to-b from-rose-200 via-rose-400 to-orange-400 shadow-[0_0_10px_rgba(251,113,133,0.65)]";

                  const slipBorderCls = isTransfer
                    ? "border-amber-300/24 hover:border-amber-300/45"
                    : isSavings
                      ? "border-teal-300/24 hover:border-teal-300/45"
                      : isIncome
                        ? "border-emerald-300/24 hover:border-emerald-300/45"
                        : "border-rose-300/20 hover:border-rose-300/45";

                  return (
                    <div
                      key={tx.id}
                      className={`relative overflow-hidden rounded-tl-[8px] rounded-br-[8px] rounded-tr-[20px] rounded-bl-[20px] bg-black/42 hover:bg-black/55 border pl-3.5 pr-2.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${slipBorderCls}`}
                    >
                      {/* Luminous Left Foil Spine */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${spineCls}`}
                      />

                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-8.5 w-8.5 rounded-full border border-white/18 flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isTransfer
                              ? "#F59E0B26"
                              : isSavings
                                ? "#14B8A626"
                                : `${cat?.color ?? (isIncome ? "#10B981" : "#FB7185")}26`,
                            color: isTransfer
                              ? "#FCD34D"
                              : isSavings
                                ? "#5EEAD4"
                                : cat?.color ??
                                  (isIncome ? "#6EE7B7" : "#FDA4AF"),
                          }}
                        >
                          {isTransfer ? (
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                          ) : isIncome ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          ) : (
                            renderCategoryIcon(
                              cat?.icon ?? "tag",
                              "h-3.5 w-3.5"
                            )
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-amber-50 truncate leading-snug">
                            {tx.note ||
                              (isTransfer
                                ? `Transfer ${fromWallet} → ${toWallet}`
                                : cat?.name ||
                                  (isIncome ? "Pemasukan" : "Pengeluaran"))}
                          </p>
                          <p className="text-[11px] text-sky-100/70 truncate tabular-nums">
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
                              ? "text-amber-300"
                              : isSavings
                                ? "text-teal-300"
                                : isIncome
                                  ? "text-emerald-300"
                                  : "text-rose-300"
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

              {filteredHistory.length > 4 && (
                <p className="text-center text-[10.5px] font-medium text-amber-100/60 tabular-nums pt-0.5">
                  ↕ Geser di dalam daftar untuk melihat semua {filteredHistory.length} transaksi
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
