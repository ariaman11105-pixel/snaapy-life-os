"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Flag,
  GraduationCap,
  Maximize2,
  Minimize2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateID } from "@/lib/format";
import { SUBJECT_META_STORAGE_KEY } from "@/lib/localExtras";
import type { StudyCategory, SubjectMeta, TaskPriority } from "@/types/database";

const SUBJECT_COLORS = [
  "#D97706", // Champagne Amber
  "#10B981", // Sage Emerald
  "#9D78C9", // Dusty Amethyst
  "#DF6B3B", // Warm Terracotta
  "#CA8A04", // Antique Gold
  "#2A9D8F", // Deep Warm Teal
];

interface StudySubjectsCardProps {
  minimized: boolean;
  onToggleMinimize: () => void;
  onTopicSentToMission: () => void;
}

export function StudySubjectsCard({
  minimized,
  onToggleMinimize,
  onTopicSentToMission,
}: StudySubjectsCardProps) {
  const {
    studySubjects,
    studyTopics,
    addStudySubject,
    deleteStudySubject,
    addStudyTopic,
    toggleStudyTopic,
    deleteStudyTopic,
  } = useLifeOS();
  const { sendTopicToMission } = usePomodoro();
  const { toast } = useToast();

  const [subjectMetaMap, setSubjectMetaMap] = useState<Record<string, SubjectMeta>>({});
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>("all");
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCat, setSubjectCat] = useState<StudyCategory>("course");
  const [subjectPriority, setSubjectPriority] = useState<TaskPriority>("high");
  const [subjectDeadline, setSubjectDeadline] = useState("");
  const [subjectTargetHours, setSubjectTargetHours] = useState("5");
  const [subjectColor, setSubjectColor] = useState(SUBJECT_COLORS[0]);
  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});
  const hydratedRef = useRef(false);

  const loadMeta = useCallback(() => {
    try {
      const metaRaw = localStorage.getItem(SUBJECT_META_STORAGE_KEY);
      if (metaRaw) {
        const parsed = JSON.parse(metaRaw) as Record<string, SubjectMeta>;
        if (parsed && typeof parsed === "object") {
          setSubjectMetaMap(parsed);
        }
      }
    } catch {
      // Abaikan
    }
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    loadMeta();
    window.addEventListener("snaapy:extras-restored", loadMeta);
    return () => window.removeEventListener("snaapy:extras-restored", loadMeta);
  }, [loadMeta]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(SUBJECT_META_STORAGE_KEY, JSON.stringify(subjectMetaMap));
    } catch {
      // Abaikan
    }
  }, [subjectMetaMap]);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    const hours = Math.max(1, Number.parseFloat(subjectTargetHours) || 3);
    const name = subjectName.trim();
    if (!name) return;

    const capturedPriority = subjectPriority;
    const capturedDeadline = subjectDeadline;

    const ok = await addStudySubject({
      name,
      category: subjectCat,
      target_minutes_weekly: Math.round(hours * 60),
      color: subjectColor,
    });

    if (ok) {
      setSubjectMetaMap((prev) => ({
        ...prev,
        [name.toLowerCase()]: {
          priority: capturedPriority,
          deadline: capturedDeadline,
        },
      }));
      setSubjectName("");
      setSubjectDeadline("");
      setShowAddSubject(false);
      toast(`"${name}" ditambahkan ke Daftar Tugas Belajar.`, "success");
    }
  }

  const filteredSubjects = useMemo(() => {
    return studySubjects
      .map((sub) => {
        const meta = subjectMetaMap[sub.id] ??
          subjectMetaMap[sub.name.trim().toLowerCase()] ?? {
            priority: "medium" as TaskPriority,
            deadline: "",
          };
        return { sub, meta };
      })
      .filter(({ meta }) => priorityFilter === "all" || meta.priority === priorityFilter)
      .sort((a, b) => {
        const order: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
        return order[a.meta.priority] - order[b.meta.priority];
      });
  }, [studySubjects, subjectMetaMap, priorityFilter]);

  return (
    <section className="lg:col-span-2 night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 flex items-center justify-center shrink-0">
            <BookOpen className="h-4 w-4" />
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-amber-50 leading-snug">
              Daftar Tugas Belajar
            </h2>
            <p className="text-[11px] text-stone-400 leading-relaxed tabular-nums">
              {studySubjects.length} materi • Pecah sub-topik &amp; kirim ke Mission List
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!minimized && (
            <button
              type="button"
              onClick={() => setShowAddSubject((prev) => !prev)}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 px-3 py-1.5 text-xs font-bold flex items-center gap-1 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              Tambah Materi
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMinimize}
            className="rounded-xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97]"
          >
            {minimized ? (
              <Maximize2 className="h-3.5 w-3.5" />
            ) : (
              <Minimize2 className="h-3.5 w-3.5" />
            )}
            <span>{minimized ? "Perbesar" : "Kecilkan"}</span>
          </button>
        </div>
      </div>

      {minimized ? (
        <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 flex items-center justify-between gap-3 text-xs text-stone-200 tabular-nums">
          <span>
            <strong className="text-amber-200">{studySubjects.length}</strong> materi &amp;{" "}
            <strong className="text-amber-200">
              {studyTopics.filter((t) => t.is_completed).length}/{studyTopics.length}
            </strong>{" "}
            sub-topik selesai
          </span>
          <span className="text-[11px] text-stone-400">
            Klik Perbesar untuk kelola tugas
          </span>
        </div>
      ) : (
        <>
          {/* Priority Filter Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-stone-400 mr-1 flex items-center gap-1">
              <Flag className="h-3 w-3 text-[#F59E0B]" /> Filter:
            </span>
            {(["all", "high", "medium", "low"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`rounded-xl px-3 py-1 text-[11px] font-semibold border transition-all duration-150 active:scale-[0.97] ${
                  priorityFilter === p
                    ? "bg-[#F59E0B] border-[#F59E0B] text-stone-950 font-bold shadow-sm shadow-amber-500/20"
                    : "bg-white/[0.05] border-white/10 text-stone-300 hover:text-amber-100 hover:border-amber-400/30"
                }`}
              >
                {p === "all"
                  ? "Semua"
                  : p === "high"
                    ? "Tinggi"
                    : p === "medium"
                      ? "Sedang"
                      : "Rendah"}
              </button>
            ))}
          </div>

          {/* Add Material Form */}
          {showAddSubject && (
            <form
              onSubmit={handleCreateSubject}
              className="rounded-2xl bg-black/30 border border-[#F59E0B]/30 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-4 space-y-1">
                <label className="text-[11px] font-medium text-stone-400">
                  Nama Mata Kuliah / Materi
                </label>
                <input
                  type="text"
                  required
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="cth. Akuntansi Keuangan"
                  className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-stone-400">Tipe</label>
                <select
                  value={subjectCat}
                  onChange={(e) => setSubjectCat(e.target.value as StudyCategory)}
                  className="w-full rounded-xl bg-black/40 border border-white/15 px-2.5 py-2 text-xs text-amber-50 [color-scheme:dark]"
                >
                  <option value="course" className="bg-[#1C1410]">
                    Kuliah
                  </option>
                  <option value="skill" className="bg-[#1C1410]">
                    Skill
                  </option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-stone-400">Prioritas</label>
                <select
                  value={subjectPriority}
                  onChange={(e) => setSubjectPriority(e.target.value as TaskPriority)}
                  className="w-full rounded-xl bg-black/40 border border-white/15 px-2.5 py-2 text-xs text-amber-50 [color-scheme:dark]"
                >
                  <option value="high" className="bg-[#1C1410]">
                    Tinggi
                  </option>
                  <option value="medium" className="bg-[#1C1410]">
                    Sedang
                  </option>
                  <option value="low" className="bg-[#1C1410]">
                    Rendah
                  </option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-stone-400">Deadline</label>
                <input
                  type="date"
                  value={subjectDeadline}
                  onChange={(e) => setSubjectDeadline(e.target.value)}
                  className="w-full rounded-xl bg-black/40 border border-white/15 px-2.5 py-2 text-xs text-amber-50 tabular-nums [color-scheme:dark]"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.5)] text-stone-950 py-2 text-xs font-bold shadow-md shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
                >
                  Simpan
                </button>
              </div>

              <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-stone-400">Warna:</span>
                  {SUBJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSubjectColor(c)}
                      className={`h-5 w-5 rounded-full border-2 transition-transform duration-150 active:scale-95 ${
                        subjectColor === c ? "border-amber-200 scale-110" : "border-transparent"
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Pilih warna ${c}`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-stone-400">Target jam/minggu:</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={subjectTargetHours}
                    onChange={(e) => setSubjectTargetHours(e.target.value)}
                    className="w-14 rounded-xl bg-black/40 border border-white/15 px-2 py-1 text-xs text-amber-50 tabular-nums"
                  />
                </div>
              </div>
            </form>
          )}

          {/* Subjects List */}
          {filteredSubjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-8 flex flex-col items-center justify-center text-center gap-2">
              <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                <BookOpen className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-stone-300">
                  Belum ada materi untuk filter ini
                </p>
                <p className="text-[11px] text-stone-500 max-w-[280px] leading-relaxed">
                  Klik &ldquo;Tambah Materi&rdquo; di kanan atas untuk mulai menyusun daftar tugas kuliah atau skill.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSubjects.map(({ sub, meta }) => {
                const topics = studyTopics.filter((t) => t.subject_id === sub.id);
                const doneCount = topics.filter((t) => t.is_completed).length;
                const progressPct =
                  topics.length > 0 ? Math.round((doneCount / topics.length) * 100) : 0;

                const priorityCls =
                  meta.priority === "high"
                    ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                    : meta.priority === "medium"
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      : "bg-white/10 text-stone-300 border-white/15";

                return (
                  <div
                    key={sub.id}
                    className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 transition-colors duration-200 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${sub.color}28`, color: sub.color }}
                        >
                          {sub.category === "course" ? (
                            <GraduationCap className="h-4 w-4" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-amber-50 truncate">
                            {sub.name}
                          </h3>
                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${priorityCls}`}
                            >
                              {meta.priority === "high"
                                ? "Tinggi"
                                : meta.priority === "medium"
                                  ? "Sedang"
                                  : "Rendah"}
                            </span>
                            {meta.deadline && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-stone-400 tabular-nums">
                                <Calendar className="h-3 w-3" />
                                Batas {formatDateID(meta.deadline)}
                              </span>
                            )}
                            <span className="text-[10px] text-stone-400 tabular-nums">
                              {progressPct}% selesai
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          deleteStudySubject(sub.id);
                          toast(`"${sub.name}" dihapus.`, "info");
                        }}
                        className="p-1.5 text-stone-400 hover:text-rose-400 transition-colors duration-150"
                        aria-label="Hapus materi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${progressPct}%`, backgroundColor: sub.color }}
                      />
                    </div>

                    <div className="space-y-1">
                      {topics.map((topic) => (
                        <div
                          key={topic.id}
                          className="flex items-center justify-between gap-2 rounded-xl px-2 py-1 hover:bg-white/[0.06] transition-colors duration-150 group"
                        >
                          <button
                            type="button"
                            onClick={() => toggleStudyTopic(topic.id)}
                            className="flex items-center gap-2 text-left flex-1 min-w-0"
                          >
                            {topic.is_completed ? (
                              <CheckCircle2 className="h-4 w-4 text-[#F59E0B] shrink-0" />
                            ) : (
                              <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                            )}
                            <span
                              className={`text-xs truncate ${
                                topic.is_completed
                                  ? "line-through text-stone-500"
                                  : "text-stone-200"
                              }`}
                            >
                              {topic.title}
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                sendTopicToMission(topic.title, sub.id);
                                onTopicSentToMission();
                              }}
                              className="rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/35 px-2 py-0.5 text-[10px] font-semibold text-amber-200 flex items-center gap-0.5 transition-all duration-150 active:scale-[0.97]"
                              title="Kirim sub-topik ke Mission List & Fokus"
                            >
                              <ArrowUpRight className="h-3 w-3" />
                              Fokus
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteStudyTopic(topic.id)}
                              className="p-1 text-stone-400 hover:text-rose-400 transition-colors duration-150"
                              aria-label="Hapus sub-topik"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const val = topicDrafts[sub.id] ?? "";
                        if (!val.trim()) return;
                        const ok = await addStudyTopic(sub.id, val);
                        if (ok) {
                          setTopicDrafts((prev) => ({ ...prev, [sub.id]: "" }));
                        }
                      }}
                      className="flex items-center gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={topicDrafts[sub.id] ?? ""}
                        onChange={(e) =>
                          setTopicDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                        }
                        placeholder="Pecah sub-materi / bab..."
                        className="flex-1 rounded-xl bg-black/30 border border-white/15 px-3 py-1.5 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-white/[0.08] hover:bg-[#F59E0B] border border-white/10 hover:border-[#F59E0B] px-3 py-1.5 text-xs font-semibold text-stone-200 hover:text-stone-950 transition-all duration-150 active:scale-[0.97]"
                      >
                        Tambah
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
