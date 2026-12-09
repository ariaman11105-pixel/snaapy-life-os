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
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import type { WalletWithBalance } from "@/lib/finance";
import { formatIDR, formatMoney, getTodayISO, parseRupiahInput } from "@/lib/format";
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
    <section className="space-y-3">
      <div className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <WalletIcon className="h-4 w-4 text-[#F59E0B]" />
          <h2 className="font-display text-base font-bold text-amber-50">
            Dompet &amp; Rekening
          </h2>
          <span className="rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-2.5 py-0.5 text-[14px] font-bold text-amber-200 tabular-nums">
            Total {formatMoney(totalWalletBalance, hideBalances)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {wallets.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setShowTransferPanel((prev) => !prev);
                setShowAddWallet(false);
              }}
              className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/15 hover:border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#F59E0B]" />
              Transfer
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowAddWallet((prev) => !prev);
              setShowTransferPanel(false);
            }}
            className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.55)] px-3 py-1.5 text-xs font-bold text-stone-950 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Dompet
          </button>
        </div>
      </div>

      {showAddWallet && (
        <form
          onSubmit={handleAddWallet}
          className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="text-[14px] font-medium text-stone-400">Nama Dompet</label>
            <input
              type="text"
              required
              value={newWalletName}
              onChange={(e) => setNewWalletName(e.target.value)}
              placeholder="cth. Mandiri / GoPay / Tunai"
              className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[14px] font-medium text-stone-400">Tipe</label>
            <select
              value={newWalletType}
              onChange={(e) => setNewWalletType(e.target.value as WalletType)}
              className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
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
            <label className="text-[14px] font-medium text-stone-400">Saldo Awal (Rp)</label>
            <input
              type="text"
              inputMode="numeric"
              value={newWalletInitial}
              onChange={(e) => setNewWalletInitial(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <button
            type="submit"
            disabled={savingWallet}
            className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none py-2 px-4 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
          >
            {savingWallet ? "Menyimpan..." : "Simpan Dompet"}
          </button>
        </form>
      )}

      {showTransferPanel && wallets.length >= 2 && (
        <form
          onSubmit={handleSaveTransfer}
          className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-amber-50">
                Transfer Antar Dompet (Top-Up E-Wallet / Tarik Tunai)
              </p>
              <p className="text-[14px] text-stone-400">
                Memindahkan dana antar dompet tanpa memengaruhi 4 pos pengeluaran.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTransferPanel(false)}
              className="p-1 text-stone-400 hover:text-amber-100 transition-colors duration-150"
              aria-label="Tutup transfer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div className="space-y-1">
              <label className="text-[14px] font-medium text-stone-400">Dari Dompet</label>
              <select
                value={transferFromId}
                onChange={(e) => setTransferFromId(e.target.value)}
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-amber-50 [color-scheme:dark]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-[#1C1410]">
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[14px] font-medium text-stone-400">Ke Dompet</label>
              <select
                value={transferToId}
                onChange={(e) => setTransferToId(e.target.value)}
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-amber-50 [color-scheme:dark]"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-[#1C1410]">
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[14px] font-medium text-stone-400">Nominal (Rp)</label>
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
                className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs text-amber-50 tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={savingTransfer || transferAmountValue <= 0}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none py-2 px-4 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
            >
              {savingTransfer ? "Memproses..." : "Pindahkan Dana"}
            </button>
          </div>
        </form>
      )}

      {walletBalances.length === 0 ? (
        <div className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-7 flex flex-col items-center justify-center text-center gap-2">
          <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
            <WalletIcon className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-stone-300">Belum ada dompet terdaftar</p>
            <p className="text-[14px] text-stone-400 max-w-[280px] leading-relaxed">
              Klik <strong className="text-amber-200">+ Dompet</strong> di atas untuk menambahkan rekening bank, e-wallet, atau uang tunai.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-4 sm:overflow-visible">
          {walletBalances.map((w) => {
            const isEditing = editingWalletId === w.id;
            return (
              <div
                key={w.id}
                style={{
                  backgroundImage: `linear-gradient(145deg, ${w.color}26 0%, rgba(28, 19, 13, 0.86) 58%, rgba(18, 12, 9, 0.94) 100%)`,
                }}
                className="relative overflow-hidden min-w-[224px] sm:min-w-0 backdrop-blur-md border border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.16),0_14px_32px_-10px_rgba(0,0,0,0.72)] hover:border-amber-300/45 hover:-translate-y-0.5 transition-all duration-200 rounded-[24px] p-4.5 flex flex-col justify-between gap-4 shrink-0 sm:shrink group"
              >
                {/* Subtle Metallic Card Corner Sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -right-10 h-24 w-24 rounded-full blur-2xl opacity-35 group-hover:opacity-55 transition-opacity duration-300"
                  style={{ backgroundColor: w.color }}
                />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-9 w-9 rounded-full border border-white/15 flex items-center justify-center shrink-0 shadow-inner"
                      style={{ backgroundColor: `${w.color}30`, color: w.color }}
                    >
                      {renderWalletIcon(w.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-amber-50 truncate">{w.name}</p>
                      <p className="text-[13px] uppercase tracking-wider text-stone-300/80">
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
                    className="h-7 w-7 rounded-full bg-black/25 hover:bg-white/15 border border-white/10 flex items-center justify-center text-stone-300 hover:text-[#F59E0B] transition-all duration-150 active:scale-[0.95]"
                    title="Edit saldo awal"
                    aria-label={`Edit saldo awal untuk ${w.name}`}
                  >
                    <Pencil className="h-3 w-3" />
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
                      className="w-full rounded-xl bg-black/45 border border-[#F59E0B] px-2.5 py-1.5 text-xs text-amber-50 tabular-nums focus:outline-none"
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
                      className="h-7 w-7 rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 flex items-center justify-center transition-all duration-150 active:scale-[0.95] shrink-0"
                      aria-label="Simpan saldo awal"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingWalletId(null)}
                      className="h-7 w-7 rounded-full bg-white/10 text-stone-300 flex items-center justify-center transition-all duration-150 active:scale-[0.95] shrink-0"
                      aria-label="Batal"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="relative z-10 flex items-end justify-between gap-2 pt-1">
                    <div>
                      <p className="text-[13px] uppercase tracking-wider text-stone-300">
                        Saldo Aktif
                      </p>
                      <p
                        className={`text-lg font-bold tabular-nums tracking-tight mt-0.5 ${
                          w.current_balance < 0
                            ? "text-rose-400"
                            : "bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent"
                        }`}
                      >
                        {formatMoney(w.current_balance, hideBalances)}
                      </p>
                    </div>
                    {/* Subtle Physical Card Metallic Chip Accent */}
                    <span
                      aria-hidden="true"
                      className="h-4 w-6 rounded-[5px] border border-amber-200/30 bg-gradient-to-br from-amber-200/25 to-amber-500/10 shrink-0 mb-0.5"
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
