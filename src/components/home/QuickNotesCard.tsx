"use client";

import { useEffect, useMemo, useState } from "react";
import {
  StickyNote,
  Plus,
  Pin,
  Trash2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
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
    <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-[26px] p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
            <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
              <StickyNote className="h-4 w-4" />
            </span>
            Catatan Cepat
          </h2>
          <p className="text-[14px] text-stone-400 mt-0.5">
            Brain dump ide, pengingat mendadak, atau link penting • ikut tersimpan di Backup JSON
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded-xl bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-xs font-semibold text-amber-300 tabular-nums">
            {notes.length}
          </span>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Buka catatan cepat" : "Kecilkan catatan cepat"}
            className="rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 px-2.5 py-1.5 text-[14px] font-semibold text-stone-300 hover:text-amber-100 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Buka</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Kecilkan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddNote}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Catat ide, tugas mendadak, atau tempel link https://..."
              maxLength={400}
              className="flex-1 rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97] shrink-0"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Simpan
            </button>
          </form>

          {sortedNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-7 flex flex-col items-center justify-center text-center gap-2">
              <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                <StickyNote className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-stone-300">
                  Belum ada catatan cepat
                </p>
                <p className="text-[14px] text-stone-400 max-w-[280px] leading-relaxed">
                  Simpan ide sekilas, daftar belanja, atau tautan referensi belajar agar tidak terlupa.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {sortedNotes.map((note) => (
                <div
                  key={note.id}
                  className={`rounded-[20px] border px-4 py-3.5 flex flex-col justify-between gap-2.5 group transition-all duration-200 ${
                    note.pinned
                      ? "bg-gradient-to-br from-amber-500/15 via-amber-600/10 to-black/25 border-[#F59E0B]/45 shadow-[0_8px_24px_-10px_rgba(245,158,11,0.35)]"
                      : "bg-white/[0.04] border-white/10 hover:border-amber-400/30"
                  }`}
                >
                  <p className="text-xs sm:text-sm text-stone-100 leading-relaxed whitespace-pre-wrap break-words">
                    {renderNoteContent(note.content)}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                    <span className="text-[13px] text-stone-400 tabular-nums">
                      {formatDateID(note.createdAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(note.id)}
                        aria-label={
                          note.pinned ? "Lepas pin catatan" : "Sematkan catatan"
                        }
                        title={note.pinned ? "Lepas pin" : "Sematkan di atas"}
                        className={`p-1 rounded-lg transition-colors duration-150 ${
                          note.pinned
                            ? "text-[#F59E0B] bg-amber-500/15"
                            : "text-stone-400 hover:text-amber-300"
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
                        className="p-1 rounded-lg text-stone-400 hover:text-rose-400 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition-colors duration-150"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
