"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Link as LinkIcon,
  Maximize2,
  Pencil,
  Upload,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { KRAKOW_IMG_STORAGE_KEY } from "@/lib/localExtras";
import { CITY_SCENE_CHANGED_EVENT } from "@/lib/cityScene";
import { processBannerImageFile } from "@/lib/avatar";

const DEFAULT_KRAKOW_IMG = "/images/krakow-hd.jpg";

export function MotivationCard() {
  const { motivationQuote, updateUserProfile } = useLifeOS();
  const { toast } = useToast();
  const [krakowImg, setKrakowImg] = useState<string>(DEFAULT_KRAKOW_IMG);
  const [showImgControls, setShowImgControls] = useState(false);
  const [showQuoteEditor, setShowQuoteEditor] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState(motivationQuote.quote);
  const [subtitleDraft, setSubtitleDraft] = useState(motivationQuote.subtitle);
  const [savingQuote, setSavingQuote] = useState(false);
  const [imgUrlInput, setImgUrlInput] = useState("");
  const [hdModalOpen, setHdModalOpen] = useState(false);
  const [compressingImg, setCompressingImg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const imgRaw = localStorage.getItem(KRAKOW_IMG_STORAGE_KEY);
      if (imgRaw) setKrakowImg(imgRaw);
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    setQuoteDraft(motivationQuote.quote);
    setSubtitleDraft(motivationQuote.subtitle);
  }, [motivationQuote]);

  useEffect(() => {
    if (!hdModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHdModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hdModalOpen]);

  function handleSaveKrakowUrl(e: React.FormEvent) {
    e.preventDefault();
    const url = imgUrlInput.trim();
    if (!url) return;
    setKrakowImg(url);
    try {
      localStorage.setItem(KRAKOW_IMG_STORAGE_KEY, url);
      window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
    } catch {
      // Abaikan
    }
    setImgUrlInput("");
    setShowImgControls(false);
    toast("Latar foto motivasi berhasil diperbarui.", "success");
  }

  async function handleUploadKrakowImage(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setCompressingImg(true);
    const result = await processBannerImageFile(file);
    setCompressingImg(false);

    if (!result.ok) {
      toast(result.error, "error");
      return;
    }

    setKrakowImg(result.dataUrl);
    try {
      localStorage.setItem(KRAKOW_IMG_STORAGE_KEY, result.dataUrl);
      window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
    } catch {
      toast(
        "Foto tampil untuk sesi ini, namun penyimpanan browser penuh.",
        "info"
      );
      setShowImgControls(false);
      return;
    }
    setShowImgControls(false);
    toast("Foto motivasi HD berhasil dikompres & disimpan.", "success");
  }

  async function handleSaveQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!quoteDraft.trim()) return;
    setSavingQuote(true);
    const ok = await updateUserProfile({
      motivationQuote: {
        quote: quoteDraft.trim(),
        subtitle: subtitleDraft.trim() || motivationQuote.subtitle,
      },
    });
    setSavingQuote(false);
    if (ok) {
      setShowQuoteEditor(false);
      toast("Kutipan motivasi diperbarui!", "success");
    }
  }

  return (
    <>
      <section className="night-glass-card border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_16px_40px_-10px_rgba(0,0,0,0.72)] hover:border-amber-400/35 transition-colors duration-200 rounded-[36px] overflow-hidden">
        <div className="relative h-64 sm:h-80 md:h-[360px] w-full group">
          <img
            src={krakowImg}
            alt="Krakow Motivation View"
            className="h-full w-full object-cover contrast-[1.03] saturate-[1.05] transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/95 via-stone-950/45 to-stone-950/15" />
          {/* Soft Top-Right Burn Behind Floating Controls */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 88% 12%, rgba(16, 10, 6, 0.60) 0%, rgba(16, 10, 6, 0) 45%)",
            }}
          />
          {/* Editorial Inner Hairline Champagne Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 sm:inset-4 rounded-[26px] border border-amber-200/20"
          />

          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => {
                setShowQuoteEditor((s) => !s);
                setShowImgControls(false);
              }}
              className="rounded-full bg-stone-950/75 hover:bg-stone-900 border border-white/20 hover:border-amber-400/35 px-3 py-1.5 text-[12px] font-semibold text-amber-50 flex items-center gap-1.5 transition-all active:scale-[0.97]"
            >
              <Pencil className="h-3 w-3 text-[#F59E0B]" />
              <span>Kutipan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowImgControls((s) => !s);
                setShowQuoteEditor(false);
              }}
              className="rounded-full bg-stone-950/75 hover:bg-stone-900 border border-white/20 hover:border-amber-400/35 px-3 py-1.5 text-[12px] font-semibold text-amber-50 flex items-center gap-1.5 transition-all active:scale-[0.97]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Foto</span>
            </button>
            <button
              type="button"
              onClick={() => setHdModalOpen(true)}
              className="rounded-full bg-[#F59E0B] hover:bg-amber-400 px-3 py-1.5 text-[12px] font-bold text-stone-950 flex items-center gap-1 shadow-lg shadow-amber-500/25 transition-all active:scale-[0.97]"
              title="Perbesar Full HD"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lihat HD</span>
            </button>
          </div>

          <div className="absolute bottom-5 left-5 right-5 sm:bottom-8 sm:left-8 sm:right-8">
            <span className="inline-block rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 px-3 py-1 text-[11.5px] font-bold uppercase tracking-widest text-amber-200 mb-2">
              {motivationQuote.subtitle}
            </span>
            <h2 className="font-display text-xl sm:text-3xl md:text-4xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] leading-snug">
              &ldquo;{motivationQuote.quote}&rdquo;
            </h2>
          </div>
        </div>

        {/* Inline Quote Editor */}
        {showQuoteEditor && (
          <form
            onSubmit={handleSaveQuote}
            className="p-4 bg-black/50 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
          >
            <input
              type="text"
              maxLength={120}
              required
              value={quoteDraft}
              onChange={(e) => setQuoteDraft(e.target.value)}
              placeholder="Tulis kutipan motivasimu..."
              className="sm:col-span-6 rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
            <input
              type="text"
              maxLength={60}
              value={subtitleDraft}
              onChange={(e) => setSubtitleDraft(e.target.value)}
              placeholder="Label / Destinasi (cth. Motivasi • Krakow)"
              className="sm:col-span-4 rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              disabled={savingQuote}
              className="sm:col-span-2 rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 py-2 px-3 text-xs font-bold flex items-center justify-center gap-1 transition-all active:scale-[0.97]"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              {savingQuote ? "..." : "Simpan"}
            </button>
          </form>
        )}

        {/* Inline Image Controls */}
        {showImgControls && (
          <div className="p-4 bg-black/50 border-t border-white/10 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <form
              onSubmit={handleSaveKrakowUrl}
              className="flex-1 w-full flex gap-2"
            >
              <div className="relative flex-1">
                <LinkIcon className="h-3.5 w-3.5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={imgUrlInput}
                  onChange={(e) => setImgUrlInput(e.target.value)}
                  placeholder="Tempel URL gambar HD (Unsplash / Pexels)..."
                  className="w-full rounded-full bg-black/45 border border-white/15 pl-9 pr-3.5 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 px-4 py-2 text-xs font-bold shrink-0 transition-all active:scale-[0.97]"
              >
                Pakai URL
              </button>
            </form>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadKrakowImage}
                className="hidden"
              />
              <button
                type="button"
                disabled={compressingImg}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full bg-white/[0.06] hover:bg-white/10 border border-white/15 hover:border-amber-400/30 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition-all active:scale-[0.97]"
              >
                <Upload className="h-3.5 w-3.5 text-[#F59E0B]" />
                {compressingImg ? "Mengompres..." : "Unggah Foto"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setKrakowImg(DEFAULT_KRAKOW_IMG);
                  try {
                    localStorage.removeItem(KRAKOW_IMG_STORAGE_KEY);
                    window.dispatchEvent(new Event(CITY_SCENE_CHANGED_EVENT));
                  } catch {
                    // Abaikan
                  }
                  toast("Foto dikembalikan ke Krakow HD bawaan.", "info");
                }}
                className="rounded-full bg-white/[0.06] hover:bg-white/10 border border-white/10 px-3.5 py-2 text-xs font-semibold text-stone-300 transition-all active:scale-[0.97]"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </section>

      {hdModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/95 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setHdModalOpen(false)}
        >
          <button
            type="button"
            onClick={() => setHdModalOpen(false)}
            className="absolute top-5 right-5 rounded-full bg-white/15 hover:bg-white/25 p-2.5 text-white transition-all active:scale-[0.97]"
            aria-label="Tutup tampilan HD"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-w-6xl w-full space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={krakowImg}
              alt="Krakow HD"
              className="w-full max-h-[82vh] object-contain rounded-2xl shadow-2xl"
            />
            <p className="font-display text-center text-xl sm:text-2xl font-bold text-amber-100">
              &ldquo;{motivationQuote.quote}&rdquo;
            </p>
          </div>
        </div>
      )}
    </>
  );
}
