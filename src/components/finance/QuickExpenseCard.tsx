"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  BUDGET_ENVELOPES,
  computeCycleFinanceReport,
  computeWalletBalances,
  getBillingCycle,
  type EnvelopeKey,
} from "@/lib/finance";
import { formatIDR, formatMoney, getTodayISO, parseRupiahInput } from "@/lib/format";

const QUICK_EXPENSE_PRESETS = [10000, 20000, 50000, 100000];

export function QuickExpenseCard() {
  const {
    wallets,
    financeCategories,
    transactions,
    cycleStartDay,
    hideBalances,
    addTransaction,
  } = useLifeOS();
  const { toast } = useToast();

  const [expDate, setExpDate] = useState(getTodayISO());
  const [expAmountRaw, setExpAmountRaw] = useState("");
  const [expEnvelopeKey, setExpEnvelopeKey] = useState<EnvelopeKey>("wajib");
  const [expWalletId, setExpWalletId] = useState("");
  const [expNote, setExpNote] = useState("");
  const [savingExpense, setSavingExpense] = useState(false);

  const defaultWalletId = useMemo(
    () => (wallets.find((w) => w.is_default) ?? wallets[0])?.id ?? "",
    [wallets]
  );

  useEffect(() => {
    if (!expWalletId && defaultWalletId) {
      setExpWalletId(defaultWalletId);
    }
  }, [defaultWalletId, expWalletId]);

  const totalWalletBalance = useMemo(
    () =>
      computeWalletBalances(wallets, transactions).reduce(
        (sum, w) => sum + w.current_balance,
        0
      ),
    [wallets, transactions]
  );

  const activeCycle = useMemo(
    () => getBillingCycle(cycleStartDay, 0),
    [cycleStartDay]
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

  const expAmountValue = parseRupiahInput(expAmountRaw);
  const selectedEnvelopeStats = report.envelopes.find(
    (e) => e.spec.key === expEnvelopeKey
  );

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    if (expAmountValue <= 0) {
      toast("Masukkan nominal pengeluaran terlebih dahulu.", "error");
      return;
    }
    const targetWallet = expWalletId || defaultWalletId;
    if (!targetWallet) {
      toast("Tambahkan minimal 1 dompet di tab Keuangan dulu.", "error");
      return;
    }

    const targetEnvelope = report.envelopes.find(
      (ev) => ev.spec.key === expEnvelopeKey
    );
    const catId =
      targetEnvelope?.categoryId ??
      financeCategories.find(
        (c) =>
          c.type === "expense" &&
          c.name.trim().toLowerCase() === targetEnvelope?.spec.name.toLowerCase()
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
      toast(
        `Tersimpan -${formatIDR(expAmountValue)} di ${targetEnvelope?.spec.name ?? "Pengeluaran"}`,
        "success"
      );
      setExpAmountRaw("");
      setExpNote("");
    }
  }

  return (
    <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 flex flex-col justify-between gap-4 h-full">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
          <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </span>
          Pengeluaran Cepat
        </h2>
      </div>

      <form onSubmit={handleSaveExpense} className="space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-3">
          {/* Quick Presets */}
          <div className="grid grid-cols-4 gap-2">
            {QUICK_EXPENSE_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setExpAmountRaw(String(amt))}
                className="rounded-xl bg-white/[0.05] hover:bg-[#F59E0B]/15 border border-white/10 hover:border-amber-400/30 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-300 tabular-nums transition-all duration-150 active:scale-[0.97]"
              >
                {amt / 1000}k
              </button>
            ))}
          </div>

          {/* Nominal + Tanggal */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-7 rounded-xl bg-black/30 border border-white/15 focus-within:border-[#F59E0B] focus-within:ring-2 focus-within:ring-[#F59E0B]/20 px-3 py-2 flex items-center gap-2 transition-colors duration-200">
              <span className="text-xs font-semibold text-amber-400/80">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Nominal pengeluaran"
                value={
                  expAmountValue > 0
                    ? new Intl.NumberFormat("id-ID").format(expAmountValue)
                    : ""
                }
                onChange={(e) => setExpAmountRaw(e.target.value)}
                placeholder="Nominal"
                className="w-full bg-transparent text-sm font-bold text-amber-50 tabular-nums placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <input
              id="dash-exp-date"
              type="date"
              aria-label="Tanggal pengeluaran"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="sm:col-span-5 w-full rounded-xl bg-black/30 border border-white/15 px-2.5 py-2 text-xs text-stone-200 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
            />
          </div>

          {/* Keterangan, Kategori, dan Tombol + Simpan di ujung kanan */}
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <input
              id="dash-exp-note"
              type="text"
              aria-label="Keterangan pengeluaran"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Keterangan..."
              className="flex-1 min-w-0 rounded-xl bg-black/30 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] transition-colors duration-200"
            />

            <select
              aria-label="Kategori pos anggaran"
              value={expEnvelopeKey}
              onChange={(e) => setExpEnvelopeKey(e.target.value as EnvelopeKey)}
              className="sm:w-28 rounded-xl bg-black/30 border border-white/15 px-2.5 py-2 text-xs font-medium text-amber-100 focus:outline-none focus:border-[#F59E0B] transition-colors duration-200 [color-scheme:dark]"
            >
              {BUDGET_ENVELOPES.map((env) => (
                <option key={env.key} value={env.key} className="bg-[#1C1410] text-amber-50">
                  {env.shortName} ({env.percent}%)
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={savingExpense || expAmountValue <= 0}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] disabled:opacity-45 disabled:hover:bg-[#F59E0B] disabled:hover:shadow-none px-3.5 py-2 text-xs font-bold text-stone-950 flex items-center justify-center gap-1 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97] shrink-0"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              {savingExpense ? "Simpan..." : "Simpan"}
            </button>
          </div>
        </div>

        {/* Dompet & Info Sisa Pos Anggaran */}
        <div className="pt-2 border-t border-white/10 space-y-2">
          {wallets.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {wallets.map((w) => {
                const active = (expWalletId || defaultWalletId) === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setExpWalletId(w.id)}
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-medium whitespace-nowrap border transition-all duration-150 active:scale-[0.97] ${
                      active
                        ? "bg-[#F59E0B]/20 border-[#F59E0B]/60 text-amber-200"
                        : "bg-white/[0.04] border-white/10 text-stone-400 hover:text-stone-200 hover:border-amber-400/30"
                    }`}
                  >
                    {w.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>
              Sisa pos{" "}
              <strong className="text-amber-200">
                {selectedEnvelopeStats?.spec.shortName ?? "Wajib"}
              </strong>
            </span>
            <span className="font-semibold text-amber-300 tabular-nums">
              {formatMoney(selectedEnvelopeStats?.remaining ?? 0, hideBalances)}
            </span>
          </div>
        </div>
      </form>
    </section>
  );
}
