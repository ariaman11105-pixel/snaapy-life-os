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
import { hapticSuccess, hapticTap } from "@/lib/haptics";

const QUICK_SAVINGS_PRESETS = [50000, 100000, 200000, 500000];

const VAULT_SUN_RAYS = Array.from({ length: 12 }, (_, i) => {
  const rad = (i * 30 * Math.PI) / 180;
  const cx = 62;
  const cy = 62;
  const isMajor = i % 3 === 0;
  const rInner = 54;
  const rOuter = isMajor ? 60.5 : 58;
  return {
    x1: cx + rInner * Math.cos(rad),
    y1: cy + rInner * Math.sin(rad),
    x2: cx + rOuter * Math.cos(rad),
    y2: cy + rOuter * Math.sin(rad),
    isMajor,
  };
});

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

  // Vault Circular Medallion Geometry (with Sunburst Horology Ticks)
  const ringSize = 124;
  const ringR = 44;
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
      hapticSuccess();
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
      {/* Clean Header — Tanpa label "Brankas Tabungan" */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-teal-100 via-emerald-200 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
          Tabungan Bulan Ini
        </h2>

        {editingSavingsTarget ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              value={savingsTargetDraft}
              onChange={(e) => setSavingsTargetDraft(e.target.value)}
              className="w-28 rounded-full bg-black/55 border border-teal-300 px-3 py-1 text-xs text-teal-50 tabular-nums focus:outline-none"
              placeholder="Target Rp"
              autoFocus
            />
            <button
              type="button"
              onClick={async () => {
                await setMonthlySavingsTarget(
                  parseRupiahInput(savingsTargetDraft)
                );
                hapticSuccess();
                setEditingSavingsTarget(false);
                toast("Target tabungan bulanan diperbarui.", "success");
              }}
              className="h-8 w-8 rounded-full bg-gradient-to-b from-teal-200 to-emerald-400 text-stone-950 flex items-center justify-center"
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
              hapticTap();
              setSavingsTargetDraft(String(monthlySavingsTarget));
              setEditingSavingsTarget(true);
            }}
            className="rounded-full bg-black/50 hover:bg-teal-400/20 border border-teal-300/45 px-3.5 py-1.5 text-xs font-bold text-teal-100 flex items-center gap-1.5 tabular-nums shadow-[0_0_16px_-6px_rgba(45,212,191,0.45)] transition-all active:scale-[0.96]"
          >
            <Pencil className="h-3 w-3 text-teal-300" />
            <span>Target {formatMoney(monthlySavingsTarget, hideBalances)}</span>
          </button>
        )}
      </div>

      {/* BOX-FREE Floating Sunburst Vault Combination Dial + Pill Deposit Bar */}
      <div className="space-y-4 pt-1 pb-3 border-b border-teal-200/15">
        {/* Top: Floating Circular Vault Ring + Readouts (Zero Outer Box!) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 px-1">
          <div className="flex items-center gap-4">
            <div className="relative h-28 w-28 sm:h-[120px] sm:w-[120px] shrink-0 flex items-center justify-center">
              <svg
                className="h-full w-full overflow-visible drop-shadow-[0_12px_26px_rgba(0,0,0,0.8)]"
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
                    <stop offset="55%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#FDE68A" />
                  </linearGradient>
                </defs>

                {/* Sunburst Horology Vault Ticks */}
                {VAULT_SUN_RAYS.map((ray, idx) => (
                  <line
                    key={idx}
                    x1={ray.x1}
                    y1={ray.y1}
                    x2={ray.x2}
                    y2={ray.y2}
                    stroke={
                      ray.isMajor
                        ? "rgba(253,230,138,0.72)"
                        : "rgba(94,234,212,0.45)"
                    }
                    strokeWidth={ray.isMajor ? "1.8" : "1.1"}
                    strokeLinecap="round"
                  />
                ))}

                {/* Vault Combination Dial Inner Dashed Bezel */}
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR + 6}
                  fill="none"
                  stroke="rgba(153,246,228,0.32)"
                  strokeWidth="1.2"
                  strokeDasharray="2 5.5"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR}
                  fill="rgba(8,18,18,0.62)"
                  stroke="rgba(255,255,255,0.14)"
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
                  transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg sm:text-xl font-extrabold bg-gradient-to-b from-teal-100 via-emerald-200 to-amber-200 bg-clip-text text-transparent tabular-nums leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]">
                  {savingsProgressPercent}%
                </span>
                <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-teal-200/80 mt-1">
                  Brankas
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-[11.5px] font-bold text-teal-200">
                Tersimpan Siklus Ini (−Dasar)
              </p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-teal-100 via-emerald-200 to-amber-200 bg-clip-text text-transparent tabular-nums leading-none drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
                {formatMoney(report.totalMonthlySavings, hideBalances)}
              </p>
              <p className="text-[12px] text-teal-100/80 tabular-nums pt-0.5">
                Akumulasi total:{" "}
                <strong className="text-amber-200">
                  {formatMoney(report.allTimeSavingsTotal, hideBalances)}
                </strong>
              </p>
            </div>
          </div>

          <p className="text-[12px] text-teal-100/75 sm:max-w-[230px] leading-relaxed sm:text-right">
            Setiap setoran otomatis memotong Saldo Dasar sebelum pembagian{" "}
            <strong className="text-amber-200">50/15/20/15</strong>.
          </p>
        </div>

        {/* Floating Pill Deposit Bar (No Heavy Inner Box!) */}
        <form onSubmit={handleSaveMonthlySavings} className="space-y-2.5">
          {/* Quick Preset Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap px-1">
            <span className="text-xs font-bold text-teal-200">
              Setor ke Brankas
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_SAVINGS_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setSavingsAmountRaw(String(amt));
                  }}
                  className="rounded-full bg-black/50 hover:bg-teal-400/22 border border-teal-200/25 hover:border-teal-300/55 px-2.5 py-1 text-[11.5px] font-bold text-teal-100 tabular-nums transition-all active:scale-[0.95]"
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
            <div className="col-span-2 sm:col-span-4 rounded-full bg-black/50 border border-teal-200/22 focus-within:border-teal-300 px-3.5 py-2 flex items-center gap-1.5">
              <span className="text-xs font-bold text-teal-300">Rp</span>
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
                className="w-full bg-transparent text-sm font-bold text-teal-50 tabular-nums placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <select
              value={savingsWalletId}
              onChange={(e) => setSavingsWalletId(e.target.value)}
              aria-label="Dompet sumber tabungan"
              className="col-span-1 sm:col-span-3 rounded-full bg-black/50 border border-teal-200/20 px-3 py-2 text-xs text-teal-50 focus:outline-none focus:border-teal-300 [color-scheme:dark]"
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
              className="col-span-1 sm:col-span-2 rounded-full bg-black/50 border border-teal-200/20 px-3 py-2 text-xs text-teal-50 tabular-nums focus:outline-none focus:border-teal-300 [color-scheme:dark]"
            />

            <input
              type="text"
              value={savingsNote}
              onChange={(e) => setSavingsNote(e.target.value)}
              placeholder="Catatan..."
              className="col-span-1 sm:col-span-2 rounded-full bg-black/50 border border-teal-200/20 px-3 py-2 text-xs text-teal-50 placeholder:text-stone-400 focus:outline-none focus:border-teal-300"
            />

            <button
              type="submit"
              disabled={savingDeposit || savingsAmountValue <= 0}
              className="col-span-1 sm:col-span-1 h-9 rounded-full bg-gradient-to-b from-teal-200 via-teal-300 to-emerald-400 hover:brightness-110 disabled:opacity-45 text-stone-950 font-bold text-xs flex items-center justify-center gap-1 shadow-[0_6px_18px_-5px_rgba(45,212,191,0.65)] transition-all active:scale-[0.95]"
              aria-label="Simpan setoran tabungan"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              <span className="sm:hidden">Setor</span>
            </button>
          </div>
        </form>

        {/* Collapsible Savings Entries */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowSavingsDetails((prev) => !prev);
            }}
            className="w-full rounded-full bg-black/42 hover:bg-teal-400/12 border border-teal-200/20 px-4 py-2 flex items-center justify-between text-xs text-teal-100/90 hover:text-teal-200 transition-colors"
          >
            <span className="tabular-nums font-semibold">
              Riwayat Setoran Siklus Ini ({report.savingsTransactions.length})
            </span>
            {showSavingsDetails ? (
              <ChevronUp className="h-4 w-4 text-teal-300" />
            ) : (
              <ChevronDown className="h-4 w-4 text-teal-300" />
            )}
          </button>

          {showSavingsDetails && (
            <div className="mt-2.5 space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {report.savingsTransactions.length === 0 ? (
                <div className="rounded-tl-[10px] rounded-br-[10px] rounded-tr-[20px] rounded-bl-[20px] border border-dashed border-teal-200/25 bg-black/32 px-4 py-3 flex items-center justify-center gap-2 text-center">
                  <PiggyBank
                    className="h-4 w-4 text-teal-300/80"
                    strokeWidth={1.6}
                  />
                  <p className="text-xs text-teal-100/80">
                    Belum ada setoran tabungan di siklus ini.
                  </p>
                </div>
              ) : (
                report.savingsTransactions.map((tx) => {
                  const wName = walletMap.get(tx.wallet_id)?.name ?? "Dompet";
                  return (
                    <div
                      key={tx.id}
                      className="relative overflow-hidden rounded-tl-[8px] rounded-br-[8px] rounded-tr-[20px] rounded-bl-[20px] bg-teal-950/32 border border-teal-300/30 pl-4 pr-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-gradient-to-b from-teal-200 via-emerald-300 to-amber-200"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-teal-50 truncate">
                          {tx.note || SAVINGS_CATEGORY_NAME}
                        </p>
                        <p className="text-[11px] text-teal-100/70 tabular-nums">
                          {wName} • {formatDateID(tx.transaction_date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold text-emerald-300 tabular-nums">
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
