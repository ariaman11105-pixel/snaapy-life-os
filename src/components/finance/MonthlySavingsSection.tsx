"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  PiggyBank,
  Plus,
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
import { ZEN_CELEBRATE_EVENT } from "@/components/ui/ZenCelebrationOverlay";

const QUICK_SAVINGS_PRESETS = [50000, 100000, 200000, 500000];

interface MonthlySavingsSectionProps {
  report: CycleFinanceReport;
  defaultWalletId: string;
  walletMap: Map<string, Wallet>;
}

export function MonthlySavingsSection({
  report,
  defaultWalletId,
  walletMap,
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
  const [showSavingsDetails, setShowSavingsDetails] = useState(false);

  useEffect(() => {
    if (!savingsWalletId && defaultWalletId) {
      setSavingsWalletId(defaultWalletId);
    }
  }, [defaultWalletId, savingsWalletId]);

  const savingsAmountValue = parseRupiahInput(savingsAmountRaw);

  const savingsProgressPercent =
    monthlySavingsTarget > 0
      ? Math.min(
          100,
          Math.round((report.totalMonthlySavings / monthlySavingsTarget) * 100)
        )
      : report.totalMonthlySavings > 0
        ? 100
        : 0;

  // Vault Circular Medallion Geometry
  const ringSize = 114;
  const ringR = 45;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - savingsProgressPercent / 100);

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
      if (
        monthlySavingsTarget > 0 &&
        report.totalMonthlySavings < monthlySavingsTarget &&
        report.totalMonthlySavings + savingsAmountValue >= monthlySavingsTarget
      ) {
        window.dispatchEvent(new Event(ZEN_CELEBRATE_EVENT));
        toast(
          `Target Tabungan Bulanan 100% tercapai (+${formatIDR(savingsAmountValue)})!`,
          "success"
        );
      } else {
        toast(
          `Berhasil menabung +${formatIDR(savingsAmountValue)} (otomatis memotong Saldo Dasar).`,
          "success"
        );
      }
      setSavingsAmountRaw("");
      setSavingsNote("");
      setShowSavingsDetails(true);
    }
  }

  return (
    <section className="space-y-4">
      {/* Open Zen Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-teal-200/85">
            Brankas Tabungan
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
            Tabungan Bulan Ini
          </h2>
        </div>

        {editingSavingsTarget ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              value={savingsTargetDraft}
              onChange={(e) => setSavingsTargetDraft(e.target.value)}
              className="w-28 rounded-full bg-black/50 border border-teal-400 px-3 py-1 text-xs text-white tabular-nums focus:outline-none"
              placeholder="Target Rp"
              autoFocus
            />
            <button
              type="button"
              onClick={async () => {
                await setMonthlySavingsTarget(
                  parseRupiahInput(savingsTargetDraft)
                );
                setEditingSavingsTarget(false);
                toast("Target tabungan bulanan diperbarui.", "success");
              }}
              className="h-8 w-8 rounded-full bg-teal-400 text-stone-950 flex items-center justify-center"
              aria-label="Simpan target tabungan"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => setEditingSavingsTarget(false)}
              className="h-8 w-8 rounded-full bg-white/10 text-stone-200 flex items-center justify-center"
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
            className="rounded-full bg-black/45 hover:bg-teal-500/18 border border-teal-300/35 px-3.5 py-1.5 text-xs font-semibold text-teal-200 flex items-center gap-1.5 tabular-nums transition-all active:scale-[0.96]"
          >
            <Pencil className="h-3 w-3" />
            <span>Target {formatMoney(monthlySavingsTarget, hideBalances)}</span>
          </button>
        )}
      </div>

      {/* Tactile Zen Smoked-Glass Safe Vault */}
      <div className="relative overflow-hidden rounded-[26px] bg-black/28 border border-teal-300/28 border-t-teal-200/35 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 space-y-4">
        {/* 4 Subtle Metallic Vault Corner Bolts */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 left-3.5 h-1.5 w-1.5 rounded-full bg-teal-200/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 right-3.5 h-1.5 w-1.5 rounded-full bg-teal-200/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 left-3.5 h-1.5 w-1.5 rounded-full bg-teal-200/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 right-3.5 h-1.5 w-1.5 rounded-full bg-teal-200/45"
        />

        {/* Top: Vault Combination Dial Ring + Readouts */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
              <svg
                className="h-full w-full -rotate-90"
                viewBox={`0 0 ${ringSize} ${ringSize}`}
              >
                <defs>
                  <linearGradient
                    id="savingsVaultArc"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#99F6E4" />
                    <stop offset="100%" stopColor="#14B8A6" />
                  </linearGradient>
                </defs>
                {/* Vault Combination Dial Outer Ticks */}
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR + 7}
                  fill="none"
                  stroke="rgba(153,246,228,0.22)"
                  strokeWidth="1.5"
                  strokeDasharray="2 5.5"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR}
                  fill="rgba(10,16,16,0.52)"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="6.5"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR}
                  fill="none"
                  stroke="url(#savingsVaultArc)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-extrabold text-teal-200 tabular-nums leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]">
                  {savingsProgressPercent}%
                </span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-stone-300/80 mt-1">
                  Brankas
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-[12px] font-semibold text-teal-200/90">
                Tersimpan Siklus Ini (−Dasar)
              </p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-teal-200 tabular-nums leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                {formatMoney(report.totalMonthlySavings, hideBalances)}
              </p>
              <p className="text-[12.5px] text-stone-300/85 tabular-nums pt-0.5">
                Akumulasi total:{" "}
                <strong className="text-white">
                  {formatMoney(report.allTimeSavingsTotal, hideBalances)}
                </strong>
              </p>
            </div>
          </div>

          <p className="text-[12.5px] text-stone-300/85 sm:max-w-[230px] leading-relaxed sm:text-right">
            Setiap setoran otomatis memotong Saldo Dasar sebelum pembagian{" "}
            <strong className="text-teal-200">50/15/20/15</strong>.
          </p>
        </div>

        {/* Sleek Translucent Vault Deposit Slot */}
        <form
          onSubmit={handleSaveMonthlySavings}
          className="rounded-[22px] bg-black/30 border border-white/12 p-3 sm:p-3.5 space-y-2.5"
        >
          {/* Quick Preset Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-teal-200">
              Setor ke Brankas
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_SAVINGS_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSavingsAmountRaw(String(amt))}
                  className="rounded-full bg-black/45 hover:bg-teal-500/25 border border-white/12 hover:border-teal-300/45 px-2.5 py-1 text-[12px] font-semibold text-stone-100 hover:text-teal-200 tabular-nums transition-all active:scale-[0.95]"
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
            <div className="col-span-2 sm:col-span-4 rounded-full bg-black/50 border border-white/15 focus-within:border-teal-400 px-3.5 py-2 flex items-center gap-1.5">
              <span className="text-xs font-semibold text-teal-300/85">Rp</span>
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
                className="w-full bg-transparent text-sm font-bold text-white tabular-nums placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <select
              value={savingsWalletId}
              onChange={(e) => setSavingsWalletId(e.target.value)}
              aria-label="Dompet sumber tabungan"
              className="col-span-1 sm:col-span-3 rounded-full bg-black/50 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-400 [color-scheme:dark]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#1C1410]">
                  {w.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={savingsDate}
              onChange={(e) => setSavingsDate(e.target.value)}
              aria-label="Tanggal tabungan"
              className="col-span-1 sm:col-span-2 rounded-full bg-black/50 border border-white/15 px-3 py-2 text-xs text-white tabular-nums focus:outline-none focus:border-teal-400 [color-scheme:dark]"
            />

            <input
              type="text"
              value={savingsNote}
              onChange={(e) => setSavingsNote(e.target.value)}
              placeholder="Catatan..."
              className="col-span-1 sm:col-span-2 rounded-full bg-black/50 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-teal-400"
            />

            <button
              type="submit"
              disabled={savingDeposit || savingsAmountValue <= 0}
              className="col-span-1 sm:col-span-1 h-9 rounded-full bg-teal-400 hover:bg-teal-300 disabled:opacity-45 text-stone-950 font-bold text-xs flex items-center justify-center gap-1 transition-all active:scale-[0.95]"
              aria-label="Simpan setoran tabungan"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              <span className="sm:hidden">Setor</span>
            </button>
          </div>
        </form>

        {/* Collapsible Savings Entries */}
        <div className="pt-1 border-t border-white/12">
          <button
            type="button"
            onClick={() => setShowSavingsDetails((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs text-stone-200/90 hover:text-teal-200 py-1 transition-colors"
          >
            <span className="tabular-nums font-medium">
              Riwayat Setoran Siklus Ini ({report.savingsTransactions.length})
            </span>
            {showSavingsDetails ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showSavingsDetails && (
            <div className="mt-2.5 space-y-2">
              {report.savingsTransactions.length === 0 ? (
                <div className="rounded-[20px] border border-dashed border-white/15 bg-black/30 px-4 py-5 flex flex-col items-center justify-center text-center gap-1.5">
                  <PiggyBank
                    className="h-4 w-4 text-teal-300/70"
                    strokeWidth={1.6}
                  />
                  <p className="text-[13px] text-stone-300/80">
                    Belum ada setoran tabungan di siklus ini.
                  </p>
                </div>
              ) : (
                report.savingsTransactions.map((tx) => {
                  const wName = walletMap.get(tx.wallet_id)?.name ?? "Dompet";
                  return (
                    <div
                      key={tx.id}
                      className="rounded-full bg-teal-500/12 border border-teal-300/25 px-4 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {tx.note || SAVINGS_CATEGORY_NAME}
                        </p>
                        <p className="text-[12px] text-stone-300/80 tabular-nums">
                          {wName} • {formatDateID(tx.transaction_date)}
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
                          className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
      </div>
    </section>
  );
}
