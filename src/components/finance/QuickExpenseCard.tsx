"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  BUDGET_ENVELOPES,
  computeCycleFinanceReport,
  computeWalletBalances,
  getBillingCycle,
  type EnvelopeKey,
} from "@/lib/finance";
import {
  formatIDR,
  formatMoney,
  getTodayISO,
  parseRupiahInput,
} from "@/lib/format";
import { hapticSuccess } from "@/lib/haptics";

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
  const activeWalletObj =
    wallets.find((w) => w.id === (expWalletId || defaultWalletId)) ??
    wallets[0];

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
          c.name.trim().toLowerCase() ===
            targetEnvelope?.spec.name.toLowerCase()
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
      hapticSuccess();
      toast(
        `Tersimpan -${formatIDR(expAmountValue)} di ${targetEnvelope?.spec.shortName ?? "Pengeluaran"}`,
        "success"
      );
      setExpAmountRaw("");
      setExpNote("");
    }
  }

  return (
    <section className="relative flex flex-col h-full pt-1">
      {/* Peeking Metallic Card Slot at Top of Wallet */}
      <div className="relative z-0 mx-4 sm:mx-5 -mb-3.5 rounded-t-[20px] bg-gradient-to-br from-amber-300/22 via-amber-500/10 to-black/65 border border-b-0 border-amber-200/35 px-4 pt-2.5 pb-5 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
        <div className="flex items-center gap-2 min-w-0">
          {/* Subtle Metallic EMV Chip */}
          <span
            aria-hidden="true"
            className="h-4 w-5.5 rounded-[4px] border border-amber-200/60 bg-gradient-to-br from-amber-200/55 via-amber-400/30 to-amber-700/35 relative overflow-hidden shrink-0"
          >
            <span className="absolute inset-x-0 top-1/2 h-[1px] bg-amber-100/45" />
            <span className="absolute inset-y-0 left-1/2 w-[1px] bg-amber-100/45" />
          </span>
          <span className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-amber-100/90 truncate">
            {activeWalletObj?.name ?? "Dompet Utama"}
          </span>
        </div>

        <span
          className={`rounded-full bg-black/50 border px-2.5 py-0.5 text-[11px] font-bold tabular-nums shrink-0 ${
            (selectedEnvelopeStats?.remaining ?? 0) >= 0
              ? "border-emerald-300/40 text-emerald-200"
              : "border-rose-400/45 text-rose-200"
          }`}
        >
          Sisa {formatMoney(selectedEnvelopeStats?.remaining ?? 0, hideBalances)}
        </span>
      </div>

      {/* Main Smoked-Glass Zen Bifold Wallet Body */}
      <div className="relative z-10 flex-1 rounded-[28px] bg-gradient-to-br from-amber-950/38 via-black/52 to-orange-950/28 border border-amber-200/25 border-t-amber-200/40 shadow-[0_22px_52px_-20px_rgba(0,0,0,0.88)] p-5 pr-6 sm:p-6 sm:pr-7 flex flex-col justify-between gap-4 overflow-hidden">
        {/* Delicate Champagne Leather-Stitch Inner Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[7px] rounded-[21px] border border-dashed border-amber-200/18"
        />

        {/* Subtle Curved Wallet Pocket Lip Highlight at Top Center */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-2 rounded-b-full bg-amber-200/18 border-x border-b border-amber-200/30"
        />

        {/* Sleek Metallic Snap-Clasp Tab on Right Edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-12 w-4.5 rounded-l-full bg-gradient-to-b from-amber-200/25 via-black/80 to-amber-500/20 border border-r-0 border-amber-200/40 shadow-[-4px_0_12px_rgba(0,0,0,0.55)] flex items-center justify-center pl-0.5"
        >
          <span className="h-2 w-2 rounded-full bg-gradient-to-b from-amber-100 via-[#F59E0B] to-amber-700 shadow-[0_0_8px_rgba(245,158,11,0.75)]" />
        </div>

        {/* Wallet Header (Clean — tanpa label "Dompet Zen") */}
        <div className="relative flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-amber-100 via-orange-200 to-yellow-200 bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] leading-snug">
            Catat Pengeluaran
          </h2>
          <span className="rounded-full bg-amber-500/18 border border-amber-300/35 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-200 uppercase tracking-wider shrink-0">
            {selectedEnvelopeStats?.spec.shortName ?? "Wajib"}
          </span>
        </div>

        <form
          onSubmit={handleSaveExpense}
          className="relative space-y-3 flex-1 flex flex-col justify-between"
        >
          <div className="space-y-3">
            {/* Quick Banknote Chips */}
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_EXPENSE_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setExpAmountRaw(String(amt))}
                  className="rounded-full bg-black/45 hover:bg-amber-500/20 border border-white/12 hover:border-amber-300/45 py-1.5 text-[12px] font-semibold text-stone-100 hover:text-amber-200 tabular-nums transition-all active:scale-[0.95]"
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>

            {/* Nominal + Tanggal */}
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-7 rounded-full bg-black/50 border border-white/15 focus-within:border-[#F59E0B] px-3.5 py-2 flex items-center gap-1.5 transition-colors">
                <span className="text-xs font-bold text-amber-300">Rp</span>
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
                  className="w-full min-w-0 bg-transparent text-sm font-bold text-white tabular-nums placeholder:text-stone-400 focus:outline-none"
                />
              </div>

              <input
                id="dash-exp-date"
                type="date"
                aria-label="Tanggal pengeluaran"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="col-span-5 w-full rounded-full bg-black/50 border border-white/15 px-3 py-2 text-[12px] text-stone-100 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
              />
            </div>

            {/* Keterangan + Kategori + Simpan */}
            <div className="flex flex-col sm:flex-row items-stretch gap-2">
              <input
                id="dash-exp-note"
                type="text"
                aria-label="Keterangan pengeluaran"
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
                placeholder="Beli apa? (cth. Kopi)"
                className="flex-1 min-w-0 rounded-full bg-black/50 border border-white/15 px-4 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B]"
              />

              <div className="flex items-center gap-2">
                <select
                  aria-label="Kategori pos anggaran"
                  value={expEnvelopeKey}
                  onChange={(e) =>
                    setExpEnvelopeKey(e.target.value as EnvelopeKey)
                  }
                  className="flex-1 sm:flex-initial rounded-full bg-black/50 border border-white/15 px-3 py-2 text-[12px] font-semibold text-amber-100 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
                >
                  {BUDGET_ENVELOPES.map((env) => (
                    <option
                      key={env.key}
                      value={env.key}
                      className="bg-[#1C1410] text-amber-50"
                    >
                      {env.shortName} ({env.percent}%)
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={savingExpense || expAmountValue <= 0}
                  className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 disabled:opacity-45 px-4 py-2 text-xs font-bold text-stone-950 flex items-center justify-center gap-1 shadow-[0_6px_18px_-6px_rgba(245,158,11,0.6)] transition-all active:scale-[0.95] shrink-0"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                  <span>{savingExpense ? "..." : "Simpan"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Wallet Card-Slot Switcher */}
          {wallets.length > 0 && (
            <div className="pt-2.5 border-t border-amber-200/14 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {wallets.map((w) => {
                const active = (expWalletId || defaultWalletId) === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setExpWalletId(w.id)}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold whitespace-nowrap border inline-flex items-center gap-1.5 transition-all active:scale-[0.96] shrink-0 ${
                      active
                        ? "bg-amber-500/22 border-amber-300/55 text-amber-100"
                        : "bg-black/40 border-white/12 text-stone-300 hover:text-white hover:border-amber-200/30"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? "bg-amber-300" : "bg-stone-500"
                      }`}
                    />
                    <span>{w.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
