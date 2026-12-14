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
      {/* Open Zen Memo Header with Luminous Notebook Emblem */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
            <NotebookPen className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200/80">
              Buku Memo Zen
            </p>
            <div className="flex items-center gap-2 mt-0.5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] leading-tight truncate">
                Catatan Cepat
              </h2>
              <span className="rounded-full bg-black/38 border border-amber-300/30 px-2 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
                {notes.length}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Buka catatan cepat" : "Tutup catatan cepat"}
          className="rounded-full bg-black/38 hover:bg-black/55 border border-white/14 px-3 py-1.5 text-[11.5px] font-semibold text-stone-200 flex items-center gap-1 transition-all active:scale-[0.96] shrink-0"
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
        <div className="space-y-3.5">
          {/* Featherlight Zen Capsule Memo Composer */}
          <form
            onSubmit={handleAddNote}
            className="rounded-full bg-black/32 border border-white/14 border-t-amber-200/25 focus-within:border-amber-300/45 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.82)] p-1.5 pl-4 flex items-center gap-2 transition-colors"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Catat ide sekilas, daftar belanja, atau tempel link..."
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
            <div className="relative mt-1.5 rounded-[24px] border border-dashed border-amber-200/25 bg-black/26 px-5 py-7 flex flex-col items-center justify-center text-center gap-1.5">
              <span className="h-9 w-9 rounded-full bg-amber-500/15 border border-amber-300/30 text-amber-200 flex items-center justify-center">
                <NotebookPen className="h-4 w-4" />
              </span>
              <p className="text-xs font-semibold text-white">
                Belum ada lembaran memo
              </p>
              <p className="text-[12px] text-stone-300/80 max-w-[270px]">
                Simpan ide sekilas, daftar belanja, atau tautan penting di atas.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {sortedNotes.map((note) => (
                <article
                  key={note.id}
                  className={`relative mt-1.5 rounded-[22px] bg-black/28 border shadow-[0_14px_36px_-18px_rgba(0,0,0,0.8)] pt-5 pb-3.5 px-4 flex flex-col justify-between gap-2.5 transition-colors ${
                    note.pinned
                      ? "border-amber-300/45 bg-black/34"
                      : "border-white/14 hover:border-amber-200/35"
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
                        <span className="h-3 w-1.5 rounded-full bg-gradient-to-b from-amber-200/70 via-amber-400/40 to-black/80 border border-amber-200/45" />
                        <span className="-mt-1 h-1.5 w-1.5 rounded-full bg-black/85 border border-white/20" />
                      </span>
                    ))}
                  </div>

                  {/* Subtle Perforated Tear Line Under Binder Rings */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 inset-x-4 border-t border-dashed border-amber-200/16"
                  />

                  <p className="text-xs sm:text-sm text-white/95 leading-relaxed whitespace-pre-wrap break-words pt-1">
                    {renderNoteContent(note.content)}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <span className="text-[11px] text-stone-300/80 tabular-nums">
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
                            : "text-stone-300/75 hover:text-amber-300"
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
                        className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
