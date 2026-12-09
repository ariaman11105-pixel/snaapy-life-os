"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Pencil,
  PiggyBank,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  SAVINGS_CATEGORY_NAME,
  isMonthlySavingsCategory,
  type CycleFinanceReport,
} from "@/lib/finance";
import {
  formatDateID,
  formatIDR,
  formatMoney,
  getTodayISO,
  parseRupiahInput,
} from "@/lib/format";
import type { Wallet } from "@/types/database";

const QUICK_SAVINGS_PRESETS = [50000, 100000, 200000, 500000];

interface MonthlySavingsSectionProps {
  report: CycleFinanceReport;
  defaultWalletId: string;
  walletMap: Map<string, Wallet>;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function MonthlySavingsSection({
  report,
  defaultWalletId,
  walletMap,
  collapsed = false,
  onToggleCollapse,
}: MonthlySavingsSectionProps) {
  const {
    wallets,
    financeCategories,
    hideBalances,
    monthlySavingsTarget,
    setMonthlySavingsTarget,
    addTransaction,
    deleteTransaction,
  } = useLifeOS();
  const { toast } = useToast();

  const [savingsAmountRaw, setSavingsAmountRaw] = useState("");
  const [savingsWalletId, setSavingsWalletId] = useState("");
  const [savingsDate, setSavingsDate] = useState(getTodayISO());
  const [savingsNote, setSavingsNote] = useState("");
  const [savingDeposit, setSavingDeposit] = useState(false);
  const [editingSavingsTarget, setEditingSavingsTarget] = useState(false);
  const [savingsTargetDraft, setSavingsTargetDraft] = useState(
    String(monthlySavingsTarget)
  );
  const [showSavingsDetails, setShowSavingsDetails] = useState(true);

  useEffect(() => {
    if (!savingsWalletId && defaultWalletId) {
      setSavingsWalletId(defaultWalletId);
    }
  }, [defaultWalletId, savingsWalletId]);

  const savingsAmountValue = parseRupiahInput(savingsAmountRaw);

  const savingsProgressPercent =
    monthlySavingsTarget > 0
      ? Math.min(100, Math.round((report.totalMonthlySavings / monthlySavingsTarget) * 100))
      : report.totalMonthlySavings > 0
        ? 100
        : 0;

  async function handleSaveMonthlySavings(e: React.FormEvent) {
    e.preventDefault();
    if (savingsAmountValue <= 0) {
      toast("Masukkan nominal tabungan terlebih dahulu.", "error");
      return;
    }
    const targetWallet = savingsWalletId || defaultWalletId;
    if (!targetWallet) {
      toast("Tambahkan minimal 1 dompet terlebih dahulu.", "error");
      return;
    }
    const savingsCatId =
      report.savingsCategoryId ??
      financeCategories.find(
        (c) => c.type === "expense" && isMonthlySavingsCategory(c.name)
      )?.id ??
      null;

    setSavingDeposit(true);
    const ok = await addTransaction({
      type: "expense",
      amount: savingsAmountValue,
      wallet_id: targetWallet,
      category_id: savingsCatId,
      note: savingsNote.trim() || SAVINGS_CATEGORY_NAME,
      transaction_date: savingsDate,
    });
    setSavingDeposit(false);

    if (ok) {
      toast(
        `Berhasil menabung +${formatIDR(savingsAmountValue)} ke Tabungan Bulan Ini (otomatis memotong Saldo Dasar).`,
        "success"
      );
      setSavingsAmountRaw("");
      setSavingsNote("");
      setShowSavingsDetails(true);
    }
  }

  return (
    <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-teal-500/15 text-teal-300 border border-teal-400/30 flex items-center justify-center shrink-0">
            <PiggyBank className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-base font-bold text-amber-50">
                Tabungan Bulan Ini
              </h2>
              <span className="rounded-lg bg-teal-500/15 border border-teal-400/30 px-2 py-0.5 text-[12px] font-bold text-teal-200">
                Komponen ke-5 • Mengurangi Saldo Dasar
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Setiap setoran otomatis memotong Saldo Dasar sebelum pembagian 50/15/20/15
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {editingSavingsTarget ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={savingsTargetDraft}
                onChange={(e) => setSavingsTargetDraft(e.target.value)}
                className="w-28 rounded-xl bg-black/40 border border-teal-400 px-2.5 py-1.5 text-xs text-amber-50 tabular-nums focus:outline-none"
                placeholder="Target Rp"
                autoFocus
              />
              <button
                type="button"
                onClick={async () => {
                  await setMonthlySavingsTarget(parseRupiahInput(savingsTargetDraft));
                  setEditingSavingsTarget(false);
                  toast("Target tabungan bulanan diperbarui.", "success");
                }}
                className="rounded-xl bg-teal-500 hover:bg-teal-400 p-1.5 text-stone-950 transition-all duration-150 active:scale-[0.97]"
                aria-label="Simpan target tabungan"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingSavingsTarget(false)}
                className="rounded-xl bg-white/10 p-1.5 text-stone-300 transition-all duration-150 active:scale-[0.97]"
                aria-label="Batal"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSavingsTargetDraft(String(monthlySavingsTarget));
                setEditingSavingsTarget(true);
              }}
              className="rounded-xl bg-white/[0.06] hover:bg-teal-500/15 border border-white/15 hover:border-teal-400/40 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:text-teal-200 flex items-center gap-1.5 tabular-nums transition-all duration-150 active:scale-[0.97]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Target: {formatMoney(monthlySavingsTarget, hideBalances)}
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
            >
              {collapsed ? (
                <Maximize2 className="h-3.5 w-3.5" />
              ) : (
                <Minimize2 className="h-3.5 w-3.5" />
              )}
              <span>{collapsed ? "Perbesar" : "Ringkas"}</span>
            </button>
          )}
        </div>
      </div>

      {collapsed ? (
        <div className="rounded-xl bg-black/30 border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-stone-300">
            Siklus ini:{" "}
            <strong className="text-teal-300">
              {formatMoney(report.totalMonthlySavings, hideBalances)}
            </strong>{" "}
            ({savingsProgressPercent}% dari target)
          </span>
          <span className="text-stone-400">
            Akumulasi:{" "}
            <strong className="text-amber-100">
              {formatMoney(report.allTimeSavingsTotal, hideBalances)}
            </strong>
          </span>
        </div>
      ) : (
      <>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-teal-500/10 border border-teal-400/25 hover:border-teal-400/45 transition-colors duration-200 p-4">
          <p className="text-[13px] text-teal-200 font-medium">
            Tersimpan Siklus Ini (−Dasar)
          </p>
          <p className="text-xl font-extrabold text-teal-300 tabular-nums mt-1">
            {formatMoney(report.totalMonthlySavings, hideBalances)}
          </p>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 transition-colors duration-200 p-4">
          <p className="text-[13px] text-stone-400 font-medium tabular-nums">
            Target Bulanan ({savingsProgressPercent}%)
          </p>
          <p className="text-xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums mt-1">
            {formatMoney(monthlySavingsTarget, hideBalances)}
          </p>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 transition-colors duration-200 p-4">
          <p className="text-[13px] text-stone-400 font-medium">
            Total Akumulasi Tabungan
          </p>
          <p className="text-xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums mt-1">
            {formatMoney(report.allTimeSavingsTotal, hideBalances)}
          </p>
        </div>
      </div>

      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${savingsProgressPercent}%` }}
        />
      </div>

      <form
        onSubmit={handleSaveMonthlySavings}
        className="rounded-2xl bg-black/30 border border-white/10 p-4 space-y-3"
      >
        <p className="text-xs font-bold text-amber-100 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-teal-300" />
          Setor ke Tabungan Bulan Ini
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
          <div className="sm:col-span-4 space-y-1.5">
            <div className="h-[38px] rounded-xl bg-black/40 border border-white/15 focus-within:border-teal-400 px-3 flex items-center gap-1.5">
              <span className="text-xs font-semibold text-stone-400">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  savingsAmountValue > 0
                    ? new Intl.NumberFormat("id-ID").format(savingsAmountValue)
                    : ""
                }
                onChange={(e) => setSavingsAmountRaw(e.target.value)}
                placeholder="100.000"
                className="w-full bg-transparent text-sm font-bold text-amber-50 tabular-nums placeholder:text-stone-600 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-4 gap-1">
              {QUICK_SAVINGS_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSavingsAmountRaw(String(amt))}
                  className="rounded-lg bg-white/[0.05] hover:bg-teal-500/20 border border-white/10 hover:border-teal-400/40 py-1 text-[12px] font-semibold text-stone-300 hover:text-teal-200 tabular-nums transition-all duration-150 active:scale-[0.97]"
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <select
              value={savingsWalletId}
              onChange={(e) => setSavingsWalletId(e.target.value)}
              aria-label="Dompet sumber tabungan"
              className="w-full rounded-xl bg-black/40 border border-white/15 px-2.5 py-2.5 text-xs text-amber-50 focus:outline-none focus:border-teal-400 [color-scheme:dark]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#1C1410]">
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <input
              type="date"
              value={savingsDate}
              onChange={(e) => setSavingsDate(e.target.value)}
              aria-label="Tanggal tabungan"
              className="w-full rounded-xl bg-black/40 border border-white/15 px-2.5 py-2.5 text-xs text-amber-50 tabular-nums focus:outline-none focus:border-teal-400 [color-scheme:dark]"
            />
          </div>

          <div className="sm:col-span-2">
            <input
              type="text"
              value={savingsNote}
              onChange={(e) => setSavingsNote(e.target.value)}
              placeholder="cth. Sisa jajan"
              className="w-full rounded-xl bg-black/40 border border-white/15 px-2.5 py-2.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-teal-400"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={savingDeposit || savingsAmountValue <= 0}
              className="w-full h-[38px] rounded-xl bg-teal-500 hover:bg-teal-400 hover:shadow-[0_0_18px_-3px_rgba(20,184,166,0.5)] disabled:opacity-45 disabled:hover:shadow-none px-3 text-xs font-bold text-stone-950 transition-all duration-150 active:scale-[0.97]"
            >
              {savingDeposit ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </div>
      </form>

      <div className="pt-1 border-t border-white/10">
        <button
          type="button"
          onClick={() => setShowSavingsDetails((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs text-stone-400 hover:text-amber-200 py-1 transition-colors duration-150"
        >
          <span className="tabular-nums">
            Setoran Tabungan Bulan Ini ({report.savingsTransactions.length} entri)
          </span>
          {showSavingsDetails ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showSavingsDetails && (
          <div className="mt-2 space-y-1.5">
            {report.savingsTransactions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-5 flex flex-col items-center justify-center text-center gap-1.5">
                <PiggyBank className="h-4 w-4 text-stone-500" strokeWidth={1.5} />
                <p className="text-[13px] text-stone-400">
                  Belum ada setoran tabungan di siklus ini.
                </p>
              </div>
            ) : (
              report.savingsTransactions.map((tx) => {
                const wName = walletMap.get(tx.wallet_id)?.name ?? "Dompet";
                return (
                  <div
                    key={tx.id}
                    className="rounded-xl bg-teal-500/10 border border-teal-400/20 hover:border-teal-400/40 transition-colors duration-200 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-amber-50 truncate">
                        {tx.note || SAVINGS_CATEGORY_NAME}
                      </p>
                      <p className="text-[12px] text-stone-400 tabular-nums">
                        Dari {wName} • {formatDateID(tx.transaction_date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-teal-300 tabular-nums">
                        +{formatMoney(tx.amount, hideBalances)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          deleteTransaction(tx.id);
                          toast("Entri tabungan dihapus.", "info");
                        }}
                        className="p-1 text-stone-400 hover:text-rose-400 transition-colors duration-150"
                        aria-label="Hapus entri tabungan"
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
      </>
      )}
    </section>
  );
}
