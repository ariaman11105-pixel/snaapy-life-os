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
import { hapticSuccess, hapticTap } from "@/lib/haptics";

const WALLET_GEM_THEMES: Record<
  WalletType,
  {
    label: string;
    cardBg: string;
    border: string;
    glowHex: string;
    iconBox: string;
    badgeCls: string;
    cornerCls: string;
    balanceGrad: string;
    chipBorder: string;
  }
> = {
  bank: {
    label: "Bank",
    cardBg:
      "linear-gradient(142deg, rgba(56,189,248,0.24) 0%, rgba(11,16,28,0.74) 52%, rgba(7,10,18,0.84) 100%)",
    border:
      "border-sky-300/30 border-t-sky-200/55 hover:border-sky-300/65",
    glowHex: "#38BDF8",
    iconBox: "bg-sky-400/20 border-sky-300/45 text-sky-200",
    badgeCls: "bg-sky-400/15 border-sky-300/35 text-sky-200",
    cornerCls: "border-sky-300/60",
    balanceGrad: "from-sky-100 via-cyan-100 to-amber-100",
    chipBorder: "border-sky-200/55 from-sky-200/45 via-amber-200/30 to-sky-500/20",
  },
  ewallet: {
    label: "E-Wallet",
    cardBg:
      "linear-gradient(142deg, rgba(52,211,153,0.24) 0%, rgba(9,20,18,0.74) 52%, rgba(6,13,12,0.84) 100%)",
    border:
      "border-emerald-300/30 border-t-emerald-200/55 hover:border-emerald-300/65",
    glowHex: "#34D399",
    iconBox: "bg-emerald-400/20 border-emerald-300/45 text-emerald-200",
    badgeCls: "bg-emerald-400/15 border-emerald-300/35 text-emerald-200",
    cornerCls: "border-emerald-300/60",
    balanceGrad: "from-emerald-100 via-teal-100 to-amber-100",
    chipBorder:
      "border-emerald-200/55 from-emerald-200/45 via-amber-200/30 to-teal-500/20",
  },
  cash: {
    label: "Tunai",
    cardBg:
      "linear-gradient(142deg, rgba(251,191,36,0.24) 0%, rgba(22,15,9,0.74) 52%, rgba(12,8,5,0.84) 100%)",
    border:
      "border-amber-300/30 border-t-amber-200/55 hover:border-amber-300/65",
    glowHex: "#FBBF24",
    iconBox: "bg-amber-400/20 border-amber-300/45 text-amber-200",
    badgeCls: "bg-amber-400/15 border-amber-300/35 text-amber-200",
    cornerCls: "border-amber-300/60",
    balanceGrad: "from-amber-100 via-yellow-100 to-orange-200",
    chipBorder:
      "border-amber-200/60 from-amber-200/50 via-yellow-300/30 to-amber-600/25",
  },
  savings: {
    label: "Tabungan",
    cardBg:
      "linear-gradient(142deg, rgba(167,139,250,0.24) 0%, rgba(14,12,26,0.74) 52%, rgba(8,14,18,0.84) 100%)",
    border:
      "border-violet-300/30 border-t-violet-200/55 hover:border-violet-300/65",
    glowHex: "#A78BFA",
    iconBox: "bg-violet-400/20 border-violet-300/45 text-violet-200",
    badgeCls: "bg-violet-400/15 border-violet-300/35 text-violet-200",
    cornerCls: "border-violet-300/60",
    balanceGrad: "from-violet-100 via-teal-100 to-amber-100",
    chipBorder:
      "border-violet-200/55 from-violet-200/45 via-teal-200/30 to-violet-500/20",
  },
};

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
      hapticSuccess();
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
      hapticSuccess();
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
      {/* Clean Header — Tanpa label "Kartu Dompet" */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-sky-100 via-amber-100 to-emerald-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
            Dompet &amp; Rekening
          </h2>
          <span className="rounded-full bg-black/52 border border-sky-300/40 px-3 py-0.5 text-[12.5px] font-bold text-sky-100 tabular-nums shadow-[0_0_16px_-6px_rgba(56,189,248,0.45)]">
            {formatMoney(totalWalletBalance, hideBalances)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {wallets.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setShowTransferPanel((prev) => !prev);
                setShowAddWallet(false);
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-[0.96] ${
                showTransferPanel
                  ? "bg-sky-400/22 border-sky-300/60 text-sky-100 shadow-[0_0_16px_-4px_rgba(56,189,248,0.45)]"
                  : "bg-black/48 hover:bg-sky-400/15 border-sky-200/25 hover:border-sky-300/50 text-sky-100"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-sky-300" />
              <span>Transfer</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowAddWallet((prev) => !prev);
              setShowTransferPanel(false);
            }}
            className="rounded-full bg-gradient-to-b from-amber-200 via-[#F59E0B] to-orange-500 hover:brightness-110 px-3.5 py-1.5 text-xs font-bold text-stone-950 flex items-center gap-1 shadow-[0_6px_18px_-5px_rgba(245,158,11,0.65),inset_0_1px_0_rgba(255,255,255,0.4)] transition-all active:scale-[0.96]"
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
          className="rounded-[28px] bg-black/48 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end animate-drawer-unfold"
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
          className="rounded-[28px] bg-black/48 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-3 animate-drawer-unfold"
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

      {/* Metallic Private-Banking Gemstone Cards (Horizontal Snap Carousel on Mobile!) */}
      {walletBalances.length === 0 ? (
        <div className="rounded-[26px] border border-dashed border-sky-200/25 bg-black/35 px-5 py-8 flex flex-col items-center justify-center text-center gap-2">
          <p className="text-sm font-semibold text-sky-100">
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
            const theme = WALLET_GEM_THEMES[w.type] ?? WALLET_GEM_THEMES.bank;
            return (
              <div
                key={w.id}
                style={{ backgroundImage: theme.cardBg }}
                className={`relative overflow-hidden min-w-[248px] sm:min-w-0 snap-start border shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_18px_40px_-14px_rgba(0,0,0,0.85)] transition-all duration-200 rounded-tl-[12px] rounded-br-[12px] rounded-tr-[28px] rounded-bl-[28px] p-5 flex flex-col justify-between gap-5 shrink-0 sm:shrink group ${theme.border}`}
              >
                {/* Delicate Gilded Corner Filigree Brackets */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 border-t border-l ${theme.cornerCls}`}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r ${theme.cornerCls}`}
                />

                {/* Subtle Private-Banking Metallic Sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-25"
                  style={{
                    background: `radial-gradient(circle, ${theme.glowHex} 0%, transparent 72%)`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`h-9.5 w-9.5 rounded-full border flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] ${theme.iconBox}`}
                    >
                      {renderWalletIcon(w.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-bold text-white truncate leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                        {w.name}
                      </p>
                      <span
                        className={`inline-block mt-1 rounded-full border px-2 py-[1px] text-[9.5px] font-bold uppercase tracking-[0.14em] ${theme.badgeCls}`}
                      >
                        {theme.label}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setEditingWalletId(w.id);
                      setWalletBalanceDraft(String(w.initial_balance));
                    }}
                    className="h-8 w-8 rounded-full bg-black/40 hover:bg-white/15 border border-white/15 flex items-center justify-center text-stone-200 hover:text-amber-200 transition-colors shrink-0"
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
                      className="w-full rounded-full bg-black/55 border border-amber-300 px-3 py-1.5 text-xs text-amber-50 tabular-nums focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await updateWalletBalance(
                          w.id,
                          parseRupiahInput(walletBalanceDraft)
                        );
                        hapticSuccess();
                        setEditingWalletId(null);
                        toast(`Saldo awal ${w.name} diperbarui.`, "success");
                      }}
                      className="h-8 w-8 rounded-full bg-gradient-to-b from-amber-200 to-amber-500 text-stone-950 flex items-center justify-center shrink-0"
                      aria-label="Simpan saldo awal"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingWalletId(null)}
                      className="h-8 w-8 rounded-full bg-white/10 text-stone-200 flex items-center justify-center shrink-0"
                      aria-label="Batal"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="relative z-10 flex items-end justify-between gap-2 pt-1">
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-stone-300/75">
                        Saldo Aktif
                      </p>
                      <p
                        className={`text-[21px] font-extrabold tabular-nums tracking-tight mt-0.5 truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] ${
                          w.current_balance < 0
                            ? "text-rose-400"
                            : `bg-gradient-to-r ${theme.balanceGrad} bg-clip-text text-transparent`
                        }`}
                      >
                        {formatMoney(w.current_balance, hideBalances)}
                      </p>
                    </div>
                    {/* Etched Metallic EMV Card Chip Accent */}
                    <span
                      aria-hidden="true"
                      className={`relative h-5 w-7 rounded-[6px] border bg-gradient-to-br overflow-hidden shrink-0 mb-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${theme.chipBorder}`}
                    >
                      <span className="absolute inset-x-0 top-1/2 h-[1px] bg-white/40" />
                      <span className="absolute inset-y-0 left-1/3 w-[1px] bg-white/35" />
                      <span className="absolute inset-y-0 right-1/3 w-[1px] bg-white/35" />
                    </span>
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
