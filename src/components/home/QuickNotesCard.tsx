"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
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
    <section className="space-y-4">
      {/* Open Zen Memo Header */}
      <div className="flex items-end justify-between gap-2 px-1">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
            Memo Kilat
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
              Catatan Cepat
            </h2>
            <span className="rounded-full bg-black/45 border border-amber-300/30 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums">
              {notes.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Buka catatan cepat" : "Tutup catatan cepat"}
          className="rounded-full bg-black/45 hover:bg-black/60 border border-white/15 px-3 py-1.5 text-[12px] font-semibold text-stone-200 flex items-center gap-1 transition-all active:scale-[0.96]"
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
        <div className="space-y-4">
          {/* Floating Zen Capsule Memo Composer */}
          <form
            onSubmit={handleAddNote}
            className="rounded-full bg-black/45 border border-white/15 border-t-amber-200/25 focus-within:border-amber-300/45 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85)] p-1.5 pl-4 flex items-center gap-2 transition-colors"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Catat ide sekilas, pengingat, atau tempel link..."
              maxLength={400}
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-stone-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Simpan catatan cepat"
              className="h-9 w-9 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 disabled:opacity-45 text-stone-950 flex items-center justify-center shadow-[0_4px_14px_-4px_rgba(245,158,11,0.6)] shrink-0 transition-transform active:scale-[0.93]"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
            </button>
          </form>

          {sortedNotes.length === 0 ? (
            <div className="rounded-[26px] border border-dashed border-amber-200/25 bg-black/35 px-5 py-7 text-center space-y-1">
              <p className="text-xs font-semibold text-white">
                Belum ada catatan cepat
              </p>
              <p className="text-[12.5px] text-stone-300/85 max-w-[280px] mx-auto">
                Simpan ide sekilas, daftar belanja, atau tautan penting di atas.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {sortedNotes.map((note) => (
                <article
                  key={note.id}
                  className={`relative mt-1.5 rounded-[22px] bg-black/42 border shadow-[0_16px_38px_-18px_rgba(0,0,0,0.85)] pt-5 pb-4 px-4 flex flex-col justify-between gap-3 transition-colors ${
                    note.pinned
                      ? "border-amber-300/45 bg-black/48"
                      : "border-white/14 hover:border-amber-200/30"
                  }`}
                >
                  {/* Minimalist Top Wire-Ring Memo Pad Loops */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 inset-x-7 flex items-center justify-between"
                  >
                    {[0, 1, 2, 3].map((ring) => (
                      <span
                        key={ring}
                        className="flex flex-col items-center"
                      >
                        <span className="h-3 w-1.5 rounded-full bg-gradient-to-b from-amber-200/65 via-amber-400/35 to-black/80 border border-amber-200/40" />
                        <span className="-mt-1 h-1.5 w-1.5 rounded-full bg-black/80 border border-white/20" />
                      </span>
                    ))}
                  </div>

                  {/* Subtle Perforated Tear Line Under Binder Rings */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 inset-x-4 border-t border-dashed border-white/10"
                  />

                  <p className="text-xs sm:text-sm text-white/95 leading-relaxed whitespace-pre-wrap break-words pt-1">
                    {renderNoteContent(note.content)}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/10">
                    <span className="text-[11.5px] text-stone-300/80 tabular-nums">
                      {formatDateID(note.createdAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(note.id)}
                        aria-label={
                          note.pinned ? "Lepas pin catatan" : "Sematkan catatan"
                        }
                        className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${
                          note.pinned
                            ? "text-[#F59E0B] bg-amber-500/20 border border-amber-300/35"
                            : "text-stone-300/80 hover:text-amber-300"
                        }`}
                      >
                        <Pin
                          className={`h-3.5 w-3.5 ${note.pinned ? "fill-[#F59E0B]" : ""}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        aria-label="Hapus catatan"
                        className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
