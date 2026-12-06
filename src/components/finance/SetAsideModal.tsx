"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import type { EnvelopeBreakdown } from "@/lib/finance";
import { formatIDR, getTodayISO, parseRupiahInput } from "@/lib/format";

interface SetAsideModalProps {
  targetEnv: EnvelopeBreakdown | null;
  suggestedAmount?: number;
  defaultWalletId: string;
  onClose: () => void;
}

export function SetAsideModal({
  targetEnv,
  suggestedAmount,
  defaultWalletId,
  onClose,
}: SetAsideModalProps) {
  const { wallets, financeCategories, addTransaction } = useLifeOS();
  const { toast } = useToast();

  const [amountRaw, setAmountRaw] = useState("");
  const [walletId, setWalletId] = useState(defaultWalletId);
  const [dateISO, setDateISO] = useState(getTodayISO());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!targetEnv) return;
    setWalletId(defaultWalletId);
    setDateISO(getTodayISO());
    setAmountRaw(
      suggestedAmount && suggestedAmount > 0 ? String(Math.round(suggestedAmount)) : ""
    );
    setNote("");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [targetEnv, suggestedAmount, defaultWalletId, onClose]);

  if (!targetEnv) return null;

  const amountVal = parseRupiahInput(amountRaw);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!targetEnv) return;
    if (amountVal <= 0) {
      toast("Masukkan nominal yang ingin disisihkan terlebih dahulu.", "error");
      return;
    }
    const chosenWallet = walletId || defaultWalletId;
    if (!chosenWallet) {
      toast("Tambahkan minimal 1 dompet terlebih dahulu.", "error");
      return;
    }

    const catId =
      targetEnv.categoryId ??
      financeCategories.find(
        (c) =>
          c.type === "expense" &&
          c.name.trim().toLowerCase() === targetEnv.spec.name.toLowerCase()
      )?.id ??
      null;

    setSaving(true);
    const ok = await addTransaction({
      type: "expense",
      amount: amountVal,
      wallet_id: chosenWallet,
      category_id: catId,
      note: note.trim() || `Sisihkan ${targetEnv.spec.shortName}`,
      transaction_date: dateISO,
    });
    setSaving(false);

    if (ok) {
      toast(
        `Berhasil menyisihkan ${formatIDR(amountVal)} ke ${targetEnv.spec.name}!`,
        "success"
      );
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-6 space-y-4 animate-tab-enter"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-amber-50">
              Sisihkan ke {targetEnv.spec.name}
            </h3>
            <p className="text-[11px] text-stone-400 mt-0.5 tabular-nums">
              Sisa pos saat ini:{" "}
              <strong className="text-amber-300">
                {formatIDR(targetEnv.remaining)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 transition-colors duration-150"
            aria-label="Tutup modal sisihkan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="rounded-xl bg-black/40 border border-white/15 focus-within:border-[#F59E0B] px-3.5 py-2.5 flex items-center gap-2">
            <span className="text-xs font-semibold text-amber-300">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={
                amountVal > 0 ? new Intl.NumberFormat("id-ID").format(amountVal) : ""
              }
              onChange={(e) => setAmountRaw(e.target.value)}
              placeholder="Nominal (cth. 100.000)"
              className="w-full bg-transparent text-base font-bold text-amber-50 tabular-nums placeholder:text-stone-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[20000, 50000, 100000, 250000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountRaw(String(amt))}
                className="rounded-xl bg-white/[0.05] hover:bg-[#F59E0B]/15 border border-white/10 hover:border-amber-400/30 py-1.5 text-[11px] font-semibold text-stone-200 hover:text-amber-200 tabular-nums transition-all duration-150 active:scale-[0.97]"
              >
                {amt / 1000}k
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-stone-400">Dari Dompet</label>
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#1C1410]">
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-stone-400">Tanggal</label>
            <input
              type="date"
              value={dateISO}
              onChange={(e) => setDateISO(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-medium text-stone-400">Catatan</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`cth. Sisihkan untuk ${targetEnv.spec.shortName}`}
            className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-xs font-semibold text-stone-300 transition-all duration-150 active:scale-[0.97]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || amountVal <= 0}
            className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] disabled:opacity-45 disabled:hover:shadow-none px-4 py-2 text-xs font-bold text-stone-950 transition-all duration-150 active:scale-[0.97]"
          >
            {saving ? "Menyimpan..." : "Simpan & Sisihkan"}
          </button>
        </div>
      </form>
    </div>
  );
}
