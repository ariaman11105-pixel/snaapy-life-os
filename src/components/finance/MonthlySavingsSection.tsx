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
      toast(
        `Berhasil menabung +${formatIDR(savingsAmountValue)} (otomatis memotong Saldo Dasar).`,
        "success"
      );
      setSavingsAmountRaw("");
      setSavingsNote("");
      setShowSavingsDetails(true);
    }
  }

  return (
    <section className="space-y-4">
      {/* Open Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-300/85">
            Savings Vault
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)] mt-0.5">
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
              className="w-28 rounded-full bg-black/50 border border-teal-400 px-3 py-1 text-xs text-amber-50 tabular-nums focus:outline-none"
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
              className="h-8 w-8 rounded-full bg-white/10 text-stone-300 flex items-center justify-center"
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
            className="rounded-full bg-black/45 hover:bg-teal-500/15 border border-teal-400/30 px-3.5 py-1.5 text-xs font-semibold text-teal-200 flex items-center gap-1.5 tabular-nums transition-all active:scale-[0.96]"
          >
            <Pencil className="h-3 w-3" />
            <span>Target {formatMoney(monthlySavingsTarget, hideBalances)}</span>
          </button>
        )}
      </div>

      {/* Sculpted Teal-Obsidian Vault Pod */}
      <div className="night-glass-card rounded-[34px] border-teal-400/25 p-5 sm:p-6 space-y-5">
        {/* Top: Medallion Ring + Vault Readouts (Mobile-Friendly Horizontal Hero) */}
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
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR}
                  fill="rgba(0,0,0,0.38)"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="7"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringR}
                  fill="none"
                  stroke="url(#savingsVaultArc)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-extrabold text-teal-200 tabular-nums leading-none">
                  {savingsProgressPercent}%
                </span>
                <span className="text-[10.5px] uppercase tracking-wider text-stone-400 mt-1">
                  Target
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-1">
              <p className="text-[12px] font-semibold text-teal-300/90">
                Tersimpan Siklus Ini (−Dasar)
              </p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-teal-200 tabular-nums leading-none">
                {formatMoney(report.totalMonthlySavings, hideBalances)}
              </p>
              <p className="text-[12.5px] text-stone-400 tabular-nums pt-0.5">
                Akumulasi total:{" "}
                <strong className="text-amber-100">
                  {formatMoney(report.allTimeSavingsTotal, hideBalances)}
                </strong>
              </p>
            </div>
          </div>

          <p className="text-[12.5px] text-stone-400 sm:max-w-[230px] leading-relaxed sm:text-right">
            Setiap setoran otomatis memotong Saldo Dasar sebelum pembagian{" "}
            <strong className="text-teal-200">50/15/20/15</strong>.
          </p>
        </div>

        {/* Sleek Pill Deposit Form */}
        <form
          onSubmit={handleSaveMonthlySavings}
          className="rounded-[26px] bg-black/35 border border-white/10 p-3.5 sm:p-4 space-y-3"
        >
          {/* Quick Preset Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-teal-200">
              Setor Cepat
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_SAVINGS_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSavingsAmountRaw(String(amt))}
                  className="rounded-full bg-white/[0.06] hover:bg-teal-500/25 border border-white/10 hover:border-teal-400/45 px-2.5 py-1 text-[12px] font-semibold text-stone-200 hover:text-teal-200 tabular-nums transition-all active:scale-[0.95]"
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
            <div className="col-span-2 sm:col-span-4 rounded-full bg-black/45 border border-white/15 focus-within:border-teal-400 px-3.5 py-2 flex items-center gap-1.5">
              <span className="text-xs font-semibold text-teal-300/80">Rp</span>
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

            <select
              value={savingsWalletId}
              onChange={(e) => setSavingsWalletId(e.target.value)}
              aria-label="Dompet sumber tabungan"
              className="col-span-1 sm:col-span-3 rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs text-amber-50 focus:outline-none focus:border-teal-400 [color-scheme:dark]"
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
              className="col-span-1 sm:col-span-2 rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs text-amber-50 tabular-nums focus:outline-none focus:border-teal-400 [color-scheme:dark]"
            />

            <input
              type="text"
              value={savingsNote}
              onChange={(e) => setSavingsNote(e.target.value)}
              placeholder="Catatan..."
              className="col-span-1 sm:col-span-2 rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-teal-400"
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
        <div className="pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => setShowSavingsDetails((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs text-stone-300 hover:text-teal-200 py-1 transition-colors"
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
                <div className="rounded-[20px] border border-dashed border-white/10 bg-black/20 px-4 py-5 flex flex-col items-center justify-center text-center gap-1.5">
                  <PiggyBank
                    className="h-4 w-4 text-teal-400/60"
                    strokeWidth={1.6}
                  />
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
                      className="rounded-full bg-teal-500/10 border border-teal-400/20 px-4 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-amber-50 truncate">
                          {tx.note || SAVINGS_CATEGORY_NAME}
                        </p>
                        <p className="text-[12px] text-stone-400 tabular-nums">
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
                          className="h-7 w-7 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
