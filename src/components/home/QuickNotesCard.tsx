"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  NotebookPen,
  Pin,
  Plus,
  Trash2,
} from "lucide-react";
import type { QuickNoteItem } from "@/types/database";
import { QUICK_NOTES_STORAGE_KEY } from "@/lib/localExtras";
import { formatDateID } from "@/lib/format";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";

const URL_SPLIT_REGEX = /(https?:\/\/[^\s]+)/gi;

function loadQuickNotes(): QuickNoteItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUICK_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QuickNoteItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as QuickNoteItem).id === "string" &&
        typeof (item as QuickNoteItem).content === "string"
    );
  } catch {
    return [];
  }
}

function saveQuickNotes(notes: QuickNoteItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Abaikan error penyimpanan
  }
}

function isSafeHttpUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function renderNoteContent(content: string) {
  const parts = content.split(URL_SPLIT_REGEX);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part) && isSafeHttpUrl(part)) {
      const displayUrl = part.replace(/^https?:\/\/(www\.)?/i, "");
      return (
        <a
          key={`${idx}-${part}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[#F59E0B] hover:text-amber-300 underline decoration-[#F59E0B]/40 underline-offset-2 break-all"
        >
          <span>{displayUrl}</span>
          <ExternalLink className="h-3 w-3 shrink-0 inline" />
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function QuickNotesCard() {
  const { syncCloudPreferences } = useLifeOS();
  const { toast } = useToast();
  const [notes, setNotes] = useState<QuickNoteItem[]>([]);
  const [draft, setDraft] = useState("");
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setNotes(loadQuickNotes());
    const onRestored = () => setNotes(loadQuickNotes());
    window.addEventListener("snaapy:extras-restored", onRestored);
    return () =>
      window.removeEventListener("snaapy:extras-restored", onRestored);
  }, []);

  const sortedNotes = useMemo(() => {
    return [...notes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [notes]);

  function commitNotes(next: QuickNoteItem[]) {
    setNotes(next);
    saveQuickNotes(next);
    void syncCloudPreferences({ quick_notes: next });
  }

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;

    const item: QuickNoteItem = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      content: clean,
      pinned: false,
      createdAt: new Date().toISOString(),
    };
    commitNotes([item, ...notes]);
    setDraft("");
    if (collapsed) setCollapsed(false);
    toast("Catatan cepat tersimpan.", "success");
  }

  function handleTogglePin(id: string) {
    commitNotes(
      notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  }

  function handleDeleteNote(id: string) {
    commitNotes(notes.filter((n) => n.id !== id));
    toast("Catatan dihapus.", "info");
  }

  return (
    <section className="space-y-3.5">
      {/* Clean Executive Header (tanpa "Buku Memo Zen") + Bright Lavender Accent */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-9 w-9 rounded-full bg-violet-500/20 border border-violet-300/45 text-violet-200 flex items-center justify-center shrink-0 shadow-[0_0_16px_-4px_rgba(167,139,250,0.5)]">
            <NotebookPen className="h-4 w-4" />
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-violet-200 via-fuchsia-100 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-tight truncate">
              Catatan Cepat
            </h2>
            <span className="rounded-full bg-violet-500/22 border border-violet-300/40 px-2.5 py-0.5 text-[11px] font-bold text-violet-100 tabular-nums shrink-0">
              {notes.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Buka catatan cepat" : "Tutup catatan cepat"}
          className="rounded-full bg-violet-950/45 hover:bg-violet-900/50 border border-violet-300/30 px-3 py-1.5 text-[11.5px] font-semibold text-violet-100 flex items-center gap-1 transition-all active:scale-[0.96] shrink-0"
        >
          {collapsed ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Buka</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Lipat</span>
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="space-y-3">
          {/* Bespoke Atelier Capsule Composer */}
          <form
            onSubmit={handleAddNote}
            className="rounded-full bg-gradient-to-r from-violet-950/45 via-black/48 to-black/45 border border-violet-300/30 focus-within:border-violet-200/70 shadow-[0_14px_34px_-16px_rgba(139,92,246,0.3)] p-1.5 pl-4 flex items-center gap-2 transition-colors"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Tulis catatan eksklusif, ide, atau tautan..."
              maxLength={400}
              className="flex-1 min-w-0 bg-transparent text-xs text-violet-50 placeholder:text-violet-200/45 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Simpan catatan cepat"
              className="h-9 w-9 rounded-full bg-gradient-to-b from-violet-200 via-violet-300 to-fuchsia-300 hover:brightness-110 disabled:opacity-45 text-stone-950 flex items-center justify-center shadow-[0_4px_14px_-4px_rgba(196,181,253,0.75)] shrink-0 transition-transform active:scale-[0.93]"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
            </button>
          </form>

          {sortedNotes.length === 0 ? (
            <div className="relative overflow-hidden rounded-[22px] border border-dashed border-violet-300/30 bg-gradient-to-br from-violet-950/32 via-black/38 to-amber-950/18 px-5 py-5 text-center">
              <p className="font-display italic text-xs text-violet-100/90">
                Lembaran folio masih kosong — abadikan ide atau tautan berharga di atas.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedNotes.map((note) => (
                <article
                  key={note.id}
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(to bottom, transparent 0px, transparent 23px, rgba(221, 214, 254, 0.055) 24px)",
                  }}
                  className={`relative overflow-hidden rounded-tr-[24px] rounded-bl-[24px] rounded-tl-[8px] rounded-br-[8px] bg-gradient-to-br border px-4 py-3.5 flex flex-col gap-2 transition-all ${
                    note.pinned
                      ? "from-amber-950/42 via-violet-950/42 to-black/55 border-amber-300/45 shadow-[0_14px_34px_-16px_rgba(245,158,11,0.32)]"
                      : "from-violet-950/42 via-black/50 to-amber-950/22 border-violet-200/28 hover:border-violet-200/50 shadow-[0_12px_30px_-16px_rgba(139,92,246,0.28)]"
                  }`}
                >
                  {/* 4 Gilded Foil Filigree Corner Brackets (Bespoke Luxury Stationery!) */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t border-l ${
                      note.pinned ? "border-amber-300/75" : "border-violet-200/50"
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t border-r ${
                      note.pinned ? "border-amber-300/75" : "border-violet-200/50"
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l ${
                      note.pinned ? "border-amber-300/75" : "border-violet-200/50"
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r ${
                      note.pinned ? "border-amber-300/75" : "border-violet-200/50"
                    }`}
                  />

                  {/* Top Stationery Stamp: Embossed Wax/Foil Monogram + Serif Date */}
                  <div className="relative flex items-center justify-between gap-2 pb-1.5 border-b border-violet-200/14">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 rounded-full shrink-0 border border-white/40 ${
                          note.pinned
                            ? "bg-gradient-to-br from-amber-200 to-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.85)]"
                            : "bg-gradient-to-br from-violet-200 to-fuchsia-400 shadow-[0_0_8px_rgba(196,181,253,0.7)]"
                        }`}
                      />
                      <span className="font-display italic text-[11px] tracking-wide text-violet-200/85 tabular-nums truncate">
                        {formatDateID(note.createdAt)}
                        {note.pinned ? " • Disematkan" : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(note.id)}
                        aria-label={
                          note.pinned ? "Lepas pin catatan" : "Sematkan catatan"
                        }
                        className={`h-6 w-6 rounded-full flex items-center justify-center transition-colors ${
                          note.pinned
                            ? "text-amber-200 bg-amber-500/25 border border-amber-300/45"
                            : "text-violet-200/70 hover:text-amber-200 hover:bg-white/[0.06]"
                        }`}
                      >
                        <Pin
                          className={`h-3 w-3 ${note.pinned ? "fill-amber-200" : ""}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        aria-label="Hapus catatan"
                        className="h-6 w-6 rounded-full flex items-center justify-center text-violet-200/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Crisp Luminous Note Content */}
                  <p className="relative text-xs sm:text-[13.5px] text-violet-50 leading-6 whitespace-pre-wrap break-words">
                    {renderNoteContent(note.content)}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
