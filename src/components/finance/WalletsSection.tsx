"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Check,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  Smartphone,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import type { WalletWithBalance } from "@/lib/finance";
import {
  formatIDR,
  formatMoney,
  getTodayISO,
  parseRupiahInput,
} from "@/lib/format";
import type { Wallet, WalletType } from "@/types/database";

function renderWalletIcon(type: WalletType) {
  switch (type) {
    case "bank":
      return <Landmark className="h-4 w-4" />;
    case "ewallet":
      return <Smartphone className="h-4 w-4" />;
    case "cash":
      return <Banknote className="h-4 w-4" />;
    default:
      return <PiggyBank className="h-4 w-4" />;
  }
}

interface WalletsSectionProps {
  walletBalances: WalletWithBalance[];
  totalWalletBalance: number;
  walletMap: Map<string, Wallet>;
}

export function WalletsSection({
  walletBalances,
  totalWalletBalance,
  walletMap,
}: WalletsSectionProps) {
  const { wallets, hideBalances, addWallet, updateWalletBalance, addTransfer } =
    useLifeOS();
  const { toast } = useToast();

  const [showAddWallet, setShowAddWallet] = useState(false);
  const [newWalletName, setNewWalletName] = useState("");
  const [newWalletType, setNewWalletType] = useState<WalletType>("bank");
  const [newWalletInitial, setNewWalletInitial] = useState("");
  const [savingWallet, setSavingWallet] = useState(false);

  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [walletBalanceDraft, setWalletBalanceDraft] = useState("");

  const [showTransferPanel, setShowTransferPanel] = useState(false);
  const [transferFromId, setTransferFromId] = useState("");
  const [transferToId, setTransferToId] = useState("");
  const [transferAmountRaw, setTransferAmountRaw] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [savingTransfer, setSavingTransfer] = useState(false);

  useEffect(() => {
    if (!transferFromId && wallets[0]) setTransferFromId(wallets[0].id);
    if (!transferToId && wallets[1]) setTransferToId(wallets[1].id);
  }, [transferFromId, transferToId, wallets]);

  const transferAmountValue = parseRupiahInput(transferAmountRaw);

  async function handleAddWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!newWalletName.trim()) {
      toast("Masukkan nama dompet terlebih dahulu.", "error");
      return;
    }
    const colorMap: Record<WalletType, string> = {
      bank: "#B45309",
      ewallet: "#059669",
      cash: "#D97706",
      savings: "#0D9488",
    };
    setSavingWallet(true);
    const ok = await addWallet({
      name: newWalletName.trim(),
      type: newWalletType,
      initial_balance: parseRupiahInput(newWalletInitial),
      color: colorMap[newWalletType],
    });
    setSavingWallet(false);
    if (ok) {
      toast(`Dompet "${newWalletName.trim()}" berhasil ditambahkan.`, "success");
      setNewWalletName("");
      setNewWalletInitial("");
      setShowAddWallet(false);
    }
  }

  async function handleSaveTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (transferAmountValue <= 0) {
      toast("Masukkan nominal transfer terlebih dahulu.", "error");
      return;
    }
    if (!transferFromId || !transferToId || transferFromId === transferToId) {
      toast("Pilih 2 dompet yang berbeda untuk transfer.", "error");
      return;
    }
    setSavingTransfer(true);
    const ok = await addTransfer({
      from_wallet_id: transferFromId,
      to_wallet_id: transferToId,
      amount: transferAmountValue,
      note: transferNote.trim() || "Transfer saldo antar dompet",
      transaction_date: getTodayISO(),
    });
    setSavingTransfer(false);

    if (ok) {
      const fromName = walletMap.get(transferFromId)?.name ?? "Dompet";
      const toName = walletMap.get(transferToId)?.name ?? "Dompet";
      toast(
        `Berhasil transfer ${formatIDR(transferAmountValue)} (${fromName} → ${toName}).`,
        "success"
      );
      setTransferAmountRaw("");
      setTransferNote("");
      setShowTransferPanel(false);
    }
  }

  return (
    <section className="space-y-4">
      {/* Open Zen Header — No Heavy Wrapper Box */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
            Kartu Dompet
          </p>
          <div className="flex items-center gap-2.5 flex-wrap mt-0.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
              Dompet &amp; Rekening
            </h2>
            <span className="rounded-full bg-black/45 border border-amber-300/30 px-3 py-0.5 text-[12.5px] font-bold text-amber-200 tabular-nums">
              {formatMoney(totalWalletBalance, hideBalances)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {wallets.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setShowTransferPanel((prev) => !prev);
                setShowAddWallet(false);
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-[0.96] ${
                showTransferPanel
                  ? "bg-amber-500/20 border-amber-300/50 text-amber-100"
                  : "bg-black/45 hover:bg-black/60 border-white/15 hover:border-amber-400/35 text-stone-200"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Transfer</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowAddWallet((prev) => !prev);
              setShowTransferPanel(false);
            }}
            className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 px-3.5 py-1.5 text-xs font-bold text-stone-950 flex items-center gap-1 shadow-[0_6px_18px_-6px_rgba(245,158,11,0.6)] transition-all active:scale-[0.96]"
          >
            {showAddWallet ? (
              <X className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
            <span>{showAddWallet ? "Tutup" : "Dompet"}</span>
          </button>
        </div>
      </div>

      {/* Expandable Add Wallet Zen Drawer */}
      {showAddWallet && (
        <form
          onSubmit={handleAddWallet}
          className="rounded-[28px] bg-black/48 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end animate-tab-enter"
        >
          <div className="space-y-1">
            <label className="text-[12.5px] font-medium text-stone-300">
              Nama Dompet
            </label>
            <input
              type="text"
              required
              value={newWalletName}
              onChange={(e) => setNewWalletName(e.target.value)}
              placeholder="cth. BCA / GoPay / Tunai"
              className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12.5px] font-medium text-stone-300">
              Tipe
            </label>
            <select
              value={newWalletType}
              onChange={(e) => setNewWalletType(e.target.value as WalletType)}
              className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
            >
              <option value="bank" className="bg-[#1C1410]">
                Rekening Bank
              </option>
              <option value="ewallet" className="bg-[#1C1410]">
                E-Wallet / QRIS
              </option>
              <option value="cash" className="bg-[#1C1410]">
                Tunai
              </option>
              <option value="savings" className="bg-[#1C1410]">
                Tabungan
              </option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[12.5px] font-medium text-stone-300">
              Saldo Awal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={newWalletInitial}
              onChange={(e) => setNewWalletInitial(e.target.value)}
              placeholder="0"
              className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <button
            type="submit"
            disabled={savingWallet}
            className="rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 disabled:opacity-45 py-2 px-4 text-xs font-bold transition-all active:scale-[0.97]"
          >
            {savingWallet ? "Menyimpan..." : "Simpan Dompet"}
          </button>
        </form>
      )}

      {/* Expandable Transfer Zen Drawer */}
      {showTransferPanel && wallets.length >= 2 && (
        <form
          onSubmit={handleSaveTransfer}
          className="rounded-[28px] bg-black/48 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-3 animate-tab-enter"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-amber-50">
                Pindah Saldo Antar Dompet
              </p>
              <p className="text-[12.5px] text-stone-400">
                Top-up e-wallet / tarik tunai tanpa memengaruhi 4 pos pengeluaran.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTransferPanel(false)}
              className="h-8 w-8 rounded-full bg-white/[0.06] flex items-center justify-center text-stone-300 hover:text-amber-100"
              aria-label="Tutup transfer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div className="space-y-1">
              <label className="text-[12.5px] font-medium text-stone-300">
                Dari Dompet
              </label>
              <select
                value={transferFromId}
                onChange={(e) => setTransferFromId(e.target.value)}
                className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 [color-scheme:dark]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-[#1C1410]">
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12.5px] font-medium text-stone-300">
                Ke Dompet
              </label>
              <select
                value={transferToId}
                onChange={(e) => setTransferToId(e.target.value)}
                className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 [color-scheme:dark]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-[#1C1410]">
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[12.5px] font-medium text-stone-300">
                Nominal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={
                  transferAmountValue > 0
                    ? new Intl.NumberFormat("id-ID").format(transferAmountValue)
                    : ""
                }
                onChange={(e) => setTransferAmountRaw(e.target.value)}
                placeholder="100.000"
                className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={savingTransfer || transferAmountValue <= 0}
              className="rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 disabled:opacity-45 py-2 px-4 text-xs font-bold transition-all active:scale-[0.97]"
            >
              {savingTransfer ? "Proses..." : "Pindahkan Dana"}
            </button>
          </div>
        </form>
      )}

      {/* Metallic Apple-Wallet Style Cards (Horizontal Snap Carousel on Mobile!) */}
      {walletBalances.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-amber-200/20 bg-black/30 px-5 py-8 flex flex-col items-center justify-center text-center gap-2">
          <p className="text-sm font-semibold text-amber-100">
            Belum ada dompet terdaftar
          </p>
          <p className="text-[13px] text-stone-300/80 max-w-[280px] leading-relaxed">
            Ketuk <strong className="text-amber-200">+ Dompet</strong> di atas
            untuk menambahkan bank, e-wallet, atau tunai.
          </p>
        </div>
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible sm:pb-0">
          {walletBalances.map((w) => {
            const isEditing = editingWalletId === w.id;
            return (
              <div
                key={w.id}
                style={{
                  backgroundImage: `linear-gradient(145deg, ${w.color}2E 0%, rgba(16, 11, 8, 0.72) 56%, rgba(8, 6, 4, 0.78) 100%)`,
                }}
                className="relative overflow-hidden min-w-[242px] sm:min-w-0 snap-start border border-t-amber-200/35 border-x-white/15 border-b-white/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_16px_38px_-14px_rgba(0,0,0,0.82)] hover:border-amber-300/50 transition-all duration-200 rounded-[26px] p-5 flex flex-col justify-between gap-5 shrink-0 sm:shrink group"
              >
                {/* Metallic Sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -right-10 h-24 w-24 rounded-full blur-2xl opacity-35"
                  style={{ backgroundColor: w.color }}
                />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-9 w-9 rounded-full border border-white/15 flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${w.color}30`,
                        color: w.color,
                      }}
                    >
                      {renderWalletIcon(w.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-amber-50 truncate leading-tight">
                        {w.name}
                      </p>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-stone-300/80 mt-0.5">
                        {w.type === "bank"
                          ? "Bank"
                          : w.type === "ewallet"
                            ? "E-Wallet"
                            : w.type === "cash"
                              ? "Tunai"
                              : "Tabungan"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingWalletId(w.id);
                      setWalletBalanceDraft(String(w.initial_balance));
                    }}
                    className="h-8 w-8 rounded-full bg-black/30 hover:bg-white/15 border border-white/10 flex items-center justify-center text-stone-300 hover:text-[#F59E0B] transition-colors shrink-0"
                    title="Edit saldo awal"
                    aria-label={`Edit saldo awal untuk ${w.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                {isEditing ? (
                  <div className="relative z-10 flex items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={walletBalanceDraft}
                      onChange={(e) => setWalletBalanceDraft(e.target.value)}
                      placeholder="Saldo awal"
                      className="w-full rounded-full bg-black/50 border border-[#F59E0B] px-3 py-1.5 text-xs text-amber-50 tabular-nums focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await updateWalletBalance(
                          w.id,
                          parseRupiahInput(walletBalanceDraft)
                        );
                        setEditingWalletId(null);
                        toast(`Saldo awal ${w.name} diperbarui.`, "success");
                      }}
                      className="h-8 w-8 rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 flex items-center justify-center shrink-0"
                      aria-label="Simpan saldo awal"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingWalletId(null)}
                      className="h-8 w-8 rounded-full bg-white/10 text-stone-300 flex items-center justify-center shrink-0"
                      aria-label="Batal"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="relative z-10 flex items-end justify-between gap-2 pt-1">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-stone-400">
                        Saldo Aktif
                      </p>
                      <p
                        className={`text-xl font-extrabold tabular-nums tracking-tight mt-0.5 ${
                          w.current_balance < 0
                            ? "text-rose-400"
                            : "bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent"
                        }`}
                      >
                        {formatMoney(w.current_balance, hideBalances)}
                      </p>
                    </div>
                    {/* Metallic EMV Card Chip Accent */}
                    <span
                      aria-hidden="true"
                      className="h-4 w-6 rounded-[5px] border border-amber-200/30 bg-gradient-to-br from-amber-200/25 to-amber-500/10 shrink-0 mb-1"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
