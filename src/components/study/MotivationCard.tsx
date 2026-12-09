"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Link as LinkIcon, Maximize2, Upload, X } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { KRAKOW_IMG_STORAGE_KEY } from "@/lib/localExtras";
import { processBannerImageFile } from "@/lib/avatar";

const DEFAULT_KRAKOW_IMG = "/images/krakow-hd.jpg";

export function MotivationCard() {
  const { motivationQuote } = useLifeOS();
  const { toast } = useToast();
  const [krakowImg, setKrakowImg] = useState<string>(DEFAULT_KRAKOW_IMG);
  const [showImgControls, setShowImgControls] = useState(false);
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
    } catch {
      // Abaikan
    }
    setImgUrlInput("");
    setShowImgControls(false);
    toast("Latar foto motivasi berhasil diperbarui.", "success");
  }

  async function handleUploadKrakowImage(e: React.ChangeEvent<HTMLInputElement>) {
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
    } catch {
      toast("Foto tampil untuk sesi ini, namun penyimpanan browser penuh.", "info");
      setShowImgControls(false);
      return;
    }
    setShowImgControls(false);
    toast("Foto motivasi HD berhasil dikompres & disimpan.", "success");
  }

  return (
    <>
      <section className="night-glass-card backdrop-blur-md border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_16px_40px_-10px_rgba(0,0,0,0.72)] hover:border-amber-400/35 transition-colors duration-200 rounded-[32px] overflow-hidden">
        <div className="relative h-64 sm:h-80 md:h-96 w-full group">
          <img
            src={krakowImg}
            alt="Krakow Motivation View"
            className="h-full w-full object-cover contrast-[1.03] saturate-[1.05] transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/95 via-stone-950/45 to-stone-950/15" />
          {/* Soft Top-Right Burn Behind Floating Controls (balances bright sunrise sky) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 88% 12%, rgba(16, 10, 6, 0.56) 0%, rgba(16, 10, 6, 0) 42%)",
            }}
          />
          {/* Editorial Inner Hairline Champagne Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 sm:inset-4 rounded-[22px] border border-amber-200/20"
          />

          <div className="absolute top-5 right-5 sm:top-6 sm:right-6 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImgControls((s) => !s)}
              className="rounded-full bg-stone-950/70 hover:bg-stone-900 backdrop-blur-md border border-white/20 hover:border-amber-400/35 px-3.5 py-2 text-xs font-semibold text-amber-50 flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
              Ganti Foto
            </button>
            <button
              type="button"
              onClick={() => setHdModalOpen(true)}
              className="rounded-full bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] px-3.5 py-2 text-xs font-bold text-stone-950 flex items-center gap-1.5 shadow-lg shadow-amber-500/25 transition-all duration-150 active:scale-[0.97]"
              title="Perbesar Full HD"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Lihat HD
            </button>
          </div>

          <div className="absolute bottom-6 left-6 right-6 sm:bottom-8 sm:left-8 sm:right-8">
            <span className="inline-block rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 backdrop-blur-md px-3 py-1 text-[13px] font-bold uppercase tracking-widest text-amber-200 mb-2.5">
              {motivationQuote.subtitle}
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              &ldquo;{motivationQuote.quote}&rdquo;
            </h2>
          </div>
        </div>

        {showImgControls && (
          <div className="p-4 bg-black/45 border-t border-white/10 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <form onSubmit={handleSaveKrakowUrl} className="flex-1 w-full flex gap-2">
              <div className="relative flex-1">
                <LinkIcon className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={imgUrlInput}
                  onChange={(e) => setImgUrlInput(e.target.value)}
                  placeholder="Tempel URL gambar HD Krakow (Unsplash / Pexels)..."
                  className="w-full rounded-xl bg-black/40 border border-white/15 pl-8 pr-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.5)] text-stone-950 px-3.5 py-2 text-xs font-bold shrink-0 transition-all duration-150 active:scale-[0.97]"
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
                className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/15 hover:border-amber-400/30 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97]"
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
                  } catch {
                    // Abaikan
                  }
                  toast("Foto dikembalikan ke Krakow HD bawaan.", "info");
                }}
                className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-semibold text-stone-300 transition-all duration-150 active:scale-[0.97]"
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
            className="absolute top-5 right-5 rounded-full bg-white/15 hover:bg-white/25 p-2.5 text-white transition-all duration-150 active:scale-[0.97]"
            aria-label="Tutup tampilan HD"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="max-w-6xl w-full space-y-4" onClick={(e) => e.stopPropagation()}>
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
