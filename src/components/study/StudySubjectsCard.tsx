"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Minus,
  Play,
  Plus,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateID, getTodayISO } from "@/lib/format";
import {
  SUBJECT_META_UPDATED_EVENT,
  clampTargetSessions,
  getSubjectTargetSessions,
  getTopicTargetSessions,
  loadSubjectMetaMap,
  resolveSubjectMeta,
  saveSubjectMetaMap,
} from "@/lib/localExtras";
import type {
  StudyCategory,
  StudySubject,
  StudyTopic,
  SubjectMeta,
  TaskPriority,
} from "@/types/database";
import { hapticTap } from "@/lib/haptics";

const PRIORITY_FILTER_STYLES: Record<
  "all" | TaskPriority,
  { label: string; activeCls: string; dot: string }
> = {
  all: {
    label: "Semua",
    activeCls:
      "bg-gradient-to-b from-amber-300/28 via-orange-400/20 to-black/60 border-amber-300/60 text-amber-100 shadow-[0_4px_14px_-4px_rgba(251,191,36,0.5)]",
    dot: "bg-amber-300",
  },
  high: {
    label: "Tinggi",
    activeCls:
      "bg-gradient-to-b from-rose-300/28 via-pink-400/20 to-black/60 border-rose-300/60 text-rose-100 shadow-[0_4px_14px_-4px_rgba(251,113,133,0.5)]",
    dot: "bg-rose-300",
  },
  medium: {
    label: "Sedang",
    activeCls:
      "bg-gradient-to-b from-orange-300/28 via-amber-400/20 to-black/60 border-orange-300/60 text-orange-100 shadow-[0_4px_14px_-4px_rgba(251,146,60,0.5)]",
    dot: "bg-orange-300",
  },
  low: {
    label: "Rendah",
    activeCls:
      "bg-gradient-to-b from-sky-300/28 via-emerald-400/20 to-black/60 border-sky-300/60 text-sky-100 shadow-[0_4px_14px_-4px_rgba(56,189,248,0.5)]",
    dot: "bg-sky-300",
  },
};

const SUBJECT_COLORS = [
  "#F59E0B", // Champagne Gold
  "#10B981", // Sage Emerald
  "#C084FC", // Soft Amethyst
  "#F97316", // Warm Terracotta
  "#EAB308", // Antique Gold
  "#2DD4BF", // Deep Warm Teal
];

function getDeadlineBadge(deadlineISO: string): {
  label: string;
  urgent: boolean;
} | null {
  if (!deadlineISO || !/^\d{4}-\d{2}-\d{2}$/.test(deadlineISO)) return null;
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const due = new Date(`${deadlineISO}T00:00:00`);
  const diffDays = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) {
    return { label: `Lewat ${Math.abs(diffDays)}h`, urgent: true };
  }
  if (diffDays === 0) {
    return { label: "Hari ini!", urgent: true };
  }
  if (diffDays <= 3) {
    return { label: `H-${diffDays}`, urgent: true };
  }
  return { label: formatDateID(deadlineISO), urgent: false };
}

interface StudySubjectsCardProps {
  openAddSignal?: number;
}

export function StudySubjectsCard({
  openAddSignal = 0,
}: StudySubjectsCardProps) {
  const {
    studySubjects,
    studyTopics,
    addStudySubject,
    deleteStudySubject,
    addStudyTopic,
    toggleStudyTopic,
    deleteStudyTopic,
    syncCloudPreferences,
  } = useLifeOS();
  const { sendTopicToMission } = usePomodoro();
  const { toast } = useToast();

  const [subjectMetaMap, setSubjectMetaMap] = useState<
    Record<string, SubjectMeta>
  >({});
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all"
  );
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCat, setSubjectCat] = useState<StudyCategory>("course");
  const [subjectPriority, setSubjectPriority] = useState<TaskPriority>("high");
  const [subjectDeadline, setSubjectDeadline] = useState("");
  const [subjectTargetSessions, setSubjectTargetSessions] = useState("2");
  const [subjectTargetHours, setSubjectTargetHours] = useState("5");
  const [subjectColor, setSubjectColor] = useState(SUBJECT_COLORS[0]);

  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});
  const [topicSessionDrafts, setTopicSessionDrafts] = useState<
    Record<string, string>
  >({});
  const [editingSubjectSessionsId, setEditingSubjectSessionsId] = useState<
    string | null
  >(null);
  const [editingTopicSessionsId, setEditingTopicSessionsId] = useState<
    string | null
  >(null);
  const hydratedRef = useRef(false);

  const loadMeta = useCallback(() => {
    setSubjectMetaMap(loadSubjectMetaMap());
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    loadMeta();
    const openAdd = () => setShowAddSubject(true);
    window.addEventListener("snaapy:extras-restored", loadMeta);
    window.addEventListener(SUBJECT_META_UPDATED_EVENT, loadMeta);
    window.addEventListener("snaapy:open-add-subject", openAdd);
    return () => {
      window.removeEventListener("snaapy:extras-restored", loadMeta);
      window.removeEventListener(SUBJECT_META_UPDATED_EVENT, loadMeta);
      window.removeEventListener("snaapy:open-add-subject", openAdd);
    };
  }, [loadMeta]);

  useEffect(() => {
    if (openAddSignal > 0) {
      setShowAddSubject(true);
    }
  }, [openAddSignal]);

  const commitMetaMap = useCallback(
    (nextMap: Record<string, SubjectMeta>) => {
      setSubjectMetaMap(nextMap);
      if (hydratedRef.current) {
        saveSubjectMetaMap(nextMap);
      }
      void syncCloudPreferences({ subject_meta_map: nextMap });
    },
    [syncCloudPreferences]
  );

  const updateSubjectSessions = useCallback(
    (sub: StudySubject, nextSessions: number) => {
      const safe = clampTargetSessions(nextSessions, 2);
      const current = resolveSubjectMeta(subjectMetaMap, sub);
      const updatedMeta: SubjectMeta = {
        ...current,
        targetSessions: safe,
      };
      const nameKey = sub.name.trim().toLowerCase();
      const nextMap: Record<string, SubjectMeta> = {
        ...subjectMetaMap,
        [sub.id]: updatedMeta,
        [nameKey]: updatedMeta,
      };
      commitMetaMap(nextMap);
    },
    [subjectMetaMap, commitMetaMap]
  );

  const updateTopicSessions = useCallback(
    (sub: StudySubject, topic: StudyTopic, nextSessions: number) => {
      const safe = clampTargetSessions(nextSessions, 2);
      const current = resolveSubjectMeta(subjectMetaMap, sub);
      const topicTitleKey = topic.title.trim().toLowerCase();
      const updatedMeta: SubjectMeta = {
        ...current,
        topicSessions: {
          ...(current.topicSessions ?? {}),
          [topic.id]: safe,
          [topicTitleKey]: safe,
        },
      };
      const nameKey = sub.name.trim().toLowerCase();
      const nextMap: Record<string, SubjectMeta> = {
        ...subjectMetaMap,
        [sub.id]: updatedMeta,
        [nameKey]: updatedMeta,
      };
      commitMetaMap(nextMap);
    },
    [subjectMetaMap, commitMetaMap]
  );

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    const hours = Math.max(1, Number.parseFloat(subjectTargetHours) || 3);
    const sessions = clampTargetSessions(subjectTargetSessions, 2);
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
      const nextMetaMap: Record<string, SubjectMeta> = {
        ...subjectMetaMap,
        [name.toLowerCase()]: {
          priority: capturedPriority,
          deadline: capturedDeadline,
          targetSessions: sessions,
        },
      };
      commitMetaMap(nextMetaMap);
      setSubjectName("");
      setSubjectDeadline("");
      setSubjectTargetSessions("2");
      setShowAddSubject(false);
      toast(`"${name}" ditambahkan ke Rak Materi (${sessions} sesi).`, "success");
    }
  }

  const filteredSubjects = useMemo(() => {
    return studySubjects
      .map((sub) => {
        const meta = resolveSubjectMeta(subjectMetaMap, sub);
        return { sub, meta };
      })
      .filter(
        ({ meta }) =>
          priorityFilter === "all" || meta.priority === priorityFilter
      )
      .sort((a, b) => {
        const order: Record<TaskPriority, number> = {
          high: 0,
          medium: 1,
          low: 2,
        };
        return order[a.meta.priority] - order[b.meta.priority];
      });
  }, [studySubjects, subjectMetaMap, priorityFilter]);

  const draftSessionsNum = clampTargetSessions(subjectTargetSessions, 2);

  return (
    <section id="study-syllabus" className="space-y-4 scroll-mt-20">
      {/* Clean Header — Tanpa label "Silabus Belajar" */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-sky-100 via-violet-100 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
            Rak Materi Belajar
          </h2>
          <span className="rounded-full bg-sky-400/16 border border-sky-300/40 px-2.5 py-0.5 text-[11.5px] font-bold text-sky-200 tabular-nums">
            {filteredSubjects.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Jewel-Glass Priority Filter Pills */}
          <div className="inline-flex items-center gap-1 rounded-full bg-black/58 border border-white/15 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            {(["all", "high", "medium", "low"] as const).map((p) => {
              const cfg = PRIORITY_FILTER_STYLES[p];
              const active = priorityFilter === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setPriorityFilter(p);
                  }}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-bold border inline-flex items-center gap-1.5 transition-all active:scale-[0.96] ${
                    active
                      ? cfg.activeCls
                      : "border-transparent text-stone-300 hover:text-sky-100 font-semibold"
                  }`}
                >
                  {active && (
                    <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                  )}
                  <span>{cfg.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowAddSubject((prev) => !prev);
            }}
            className="rounded-full bg-gradient-to-b from-amber-200 via-[#F59E0B] to-orange-500 hover:brightness-110 text-stone-950 px-4 py-1.5 text-xs font-bold flex items-center gap-1.5 shadow-[0_6px_18px_-5px_rgba(245,158,11,0.65),inset_0_1px_0_rgba(255,255,255,0.4)] transition-all active:scale-[0.96]"
          >
            {showAddSubject ? (
              <X className="h-3.5 w-3.5 stroke-[2.5]" />
            ) : (
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
            <span>{showAddSubject ? "Tutup" : "Materi"}</span>
          </button>
        </div>
      </div>

      {/* Expandable Zen Glass Add Material Pill-Card */}
      {showAddSubject && (
        <form
          onSubmit={handleCreateSubject}
          className="rounded-[28px] bg-black/38 border border-amber-200/30 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-12 gap-3 items-end animate-drawer-unfold"
        >
          <div className="col-span-2 sm:col-span-4 space-y-1">
            <label className="text-[12px] font-medium text-stone-200/90">
              Nama Mata Kuliah / Skill
            </label>
            <input
              type="text"
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="cth. Akuntansi Keuangan"
              className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B]"
            />
          </div>

          {/* Target Sesi Pomodoro — Full width on mobile so stepper is roomy & clear! */}
          <div className="col-span-2 sm:col-span-3 space-y-1">
            <label className="text-[12px] font-medium text-amber-200/95 flex items-center gap-1">
              <Timer className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Target Sesi</span>
            </label>
            <div className="flex items-center justify-between gap-2 rounded-full bg-black/45 border border-amber-300/40 px-2 py-1">
              <button
                type="button"
                onClick={() =>
                  setSubjectTargetSessions(
                    String(Math.max(1, draftSessionsNum - 1))
                  )
                }
                aria-label="Kurangi target sesi"
                className="h-7 w-7 rounded-full bg-white/[0.10] hover:bg-amber-500/25 text-amber-100 flex items-center justify-center transition-colors active:scale-90 shrink-0"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={subjectTargetSessions}
                  onChange={(e) => setSubjectTargetSessions(e.target.value)}
                  aria-label="Jumlah sesi materi"
                  className="w-10 bg-transparent text-center text-sm font-bold text-amber-200 tabular-nums focus:outline-none"
                />
                <span className="text-[11.5px] text-stone-300/90">sesi</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSubjectTargetSessions(
                    String(Math.min(20, draftSessionsNum + 1))
                  )
                }
                aria-label="Tambah target sesi"
                className="h-7 w-7 rounded-full bg-white/[0.10] hover:bg-amber-500/25 text-amber-100 flex items-center justify-center transition-colors active:scale-90 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="col-span-1 sm:col-span-2 space-y-1">
            <label className="text-[12px] font-medium text-stone-200/90">
              Prioritas
            </label>
            <select
              value={subjectPriority}
              onChange={(e) =>
                setSubjectPriority(e.target.value as TaskPriority)
              }
              className="w-full rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs text-white [color-scheme:dark]"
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

          <div className="col-span-1 sm:col-span-3 space-y-1">
            <label className="text-[12px] font-medium text-stone-200/90">
              Deadline (Opsional)
            </label>
            <input
              type="date"
              value={subjectDeadline}
              onChange={(e) => setSubjectDeadline(e.target.value)}
              className="w-full rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs text-white tabular-nums [color-scheme:dark]"
            />
          </div>

          <div className="col-span-1 sm:col-span-3 space-y-1">
            <label className="text-[12px] font-medium text-stone-200/90">
              Tipe
            </label>
            <select
              value={subjectCat}
              onChange={(e) => setSubjectCat(e.target.value as StudyCategory)}
              className="w-full rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs text-white [color-scheme:dark]"
            >
              <option value="course" className="bg-[#1C1410]">
                Kuliah
              </option>
              <option value="skill" className="bg-[#1C1410]">
                Skill
              </option>
            </select>
          </div>

          <div className="col-span-2 sm:col-span-6 flex flex-wrap items-center gap-3 pt-0.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] text-stone-300/85">Warna:</span>
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSubjectColor(c)}
                  className={`h-5 w-5 rounded-full border-2 transition-transform active:scale-95 ${
                    subjectColor === c
                      ? "border-white scale-115"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Pilih warna ${c}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] text-stone-300/85">Jam/mgg:</span>
              <input
                type="number"
                min={1}
                max={60}
                value={subjectTargetHours}
                onChange={(e) => setSubjectTargetHours(e.target.value)}
                className="w-14 rounded-full bg-black/45 border border-white/15 px-2.5 py-1 text-center text-xs text-white tabular-nums"
              />
            </div>
          </div>

          <div className="col-span-2 sm:col-span-3">
            <button
              type="submit"
              className="w-full rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 py-2 text-xs font-bold shadow-md shadow-amber-500/20 transition-all active:scale-[0.97]"
            >
              Simpan Materi ({draftSessionsNum} sesi)
            </button>
          </div>
        </form>
      )}

      {/* Serene Zen Glass Book-Spine Cards Grid (1 Col Mobile / 2 Col Desktop) */}
      {filteredSubjects.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-amber-200/25 bg-black/30 px-5 py-10 flex flex-col items-center justify-center text-center gap-2">
          <p className="text-sm font-semibold text-white">
            Rak materi masih kosong untuk filter ini
          </p>
          <p className="text-[13px] text-stone-200/85 max-w-[300px] leading-relaxed">
            Klik tombol <strong className="text-amber-200">+ Materi</strong> di
            atas untuk menambah mata kuliah atau skill barumu.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSubjects.map(({ sub, meta }) => {
            const topics = studyTopics.filter((t) => t.subject_id === sub.id);
            const doneCount = topics.filter((t) => t.is_completed).length;
            const progressPct =
              topics.length > 0
                ? Math.round((doneCount / topics.length) * 100)
                : 0;
            const deadlineInfo = getDeadlineBadge(meta.deadline);
            const subjectSessions = getSubjectTargetSessions(
              subjectMetaMap,
              sub
            );
            const topicDraftSessions =
              topicSessionDrafts[sub.id] ?? String(subjectSessions);
            const isEditingSubSessions = editingSubjectSessionsId === sub.id;

            // Mini circular progress ring geometry (matches Zen Chronograph!)
            const r = 16;
            const circ = 2 * Math.PI * r;
            const dashOffset = circ * (1 - progressPct / 100);

            return (
              <article
                key={sub.id}
                style={{
                  backgroundImage: `linear-gradient(148deg, ${sub.color}1C 0%, rgba(12, 10, 16, 0.56) 54%, rgba(6, 7, 12, 0.72) 100%)`,
                }}
                className="relative overflow-hidden rounded-tl-[10px] rounded-bl-[10px] rounded-tr-[26px] rounded-br-[26px] border border-white/15 border-t-amber-200/32 shadow-[0_18px_46px_-20px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.12)] p-4 sm:p-5 pl-5 sm:pl-6 flex flex-col justify-between gap-4"
              >
                {/* Delicate Gilded Corner Filigree Brackets */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 border-t border-r border-amber-200/50"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r border-sky-200/45"
                />

                {/* Luminous Book-Spine Colored Foil Edge */}
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{
                    background: `linear-gradient(180deg, ${sub.color} 0%, ${sub.color}70 100%)`,
                    boxShadow: `0 0 16px ${sub.color}88`,
                  }}
                />

                {/* Top: Zen Progress Ring + Subject Title + Smart Badges */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Bespoke Mini Zen Circular Progress Ring */}
                      <div className="relative h-11 w-11 shrink-0 flex items-center justify-center">
                        <svg
                          className="h-11 w-11 -rotate-90"
                          viewBox="0 0 40 40"
                        >
                          <circle
                            cx="20"
                            cy="20"
                            r={r}
                            fill="rgba(10,10,16,0.58)"
                            stroke="rgba(255,255,255,0.14)"
                            strokeWidth="2.8"
                          />
                          <circle
                            cx="20"
                            cy="20"
                            r={r}
                            fill="none"
                            stroke={sub.color}
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={dashOffset}
                            className="transition-all duration-500"
                          />
                        </svg>
                        <span className="absolute text-[10.5px] font-extrabold text-amber-50 tabular-nums">
                          {progressPct}%
                        </span>
                      </div>

                      <div className="min-w-0">
                        <h3 className="font-display text-[17px] font-bold bg-gradient-to-r from-white via-amber-50 to-sky-100 bg-clip-text text-transparent drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] truncate leading-snug">
                          {sub.name}
                        </h3>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span className="rounded-full bg-sky-400/14 border border-sky-300/30 px-2 py-0.5 text-[11px] font-semibold text-sky-100">
                            {sub.category === "course" ? "Kuliah" : "Skill"}
                          </span>

                          {/* Interactive Subject Default Sessions Pill */}
                          {isEditingSubSessions ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-300/50 px-1.5 py-0.5 text-[11px] font-bold text-amber-100 tabular-nums">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSubjectSessions(
                                    sub,
                                    Math.max(1, subjectSessions - 1)
                                  )
                                }
                                aria-label="Kurangi sesi materi"
                                className="h-4 w-4 rounded-full bg-black/45 flex items-center justify-center hover:bg-amber-400 hover:text-stone-950"
                              >
                                <Minus className="h-2.5 w-2.5" />
                              </button>
                              <span className="px-0.5">
                                {subjectSessions} sesi
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSubjectSessions(
                                    sub,
                                    Math.min(20, subjectSessions + 1)
                                  )
                                }
                                aria-label="Tambah sesi materi"
                                className="h-4 w-4 rounded-full bg-black/45 flex items-center justify-center hover:bg-amber-400 hover:text-stone-950"
                              >
                                <Plus className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSubjectSessionsId(null)}
                                aria-label="Selesai ubah sesi materi"
                                className="h-4 w-4 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center ml-0.5"
                              >
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                hapticTap();
                                setEditingSubjectSessionsId(sub.id);
                              }}
                              title="Ketuk untuk ubah target sesi materi"
                              className="inline-flex items-center gap-1 rounded-full bg-amber-400/18 hover:bg-amber-400/30 border border-amber-300/45 px-2 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums transition-colors active:scale-95"
                            >
                              <Timer className="h-3 w-3 text-amber-300" />
                              <span>{subjectSessions} sesi</span>
                            </button>
                          )}

                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                              meta.priority === "high"
                                ? "bg-rose-400/18 text-rose-200 border-rose-300/45"
                                : meta.priority === "medium"
                                  ? "bg-orange-400/18 text-orange-200 border-orange-300/45"
                                  : "bg-emerald-400/14 text-emerald-200 border-emerald-300/35"
                            }`}
                          >
                            {meta.priority === "high"
                              ? "Tinggi"
                              : meta.priority === "medium"
                                ? "Sedang"
                                : "Santai"}
                          </span>

                          {deadlineInfo && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold border tabular-nums ${
                                deadlineInfo.urgent
                                  ? "bg-rose-500/22 text-rose-200 border-rose-300/50"
                                  : "bg-violet-400/14 text-violet-200 border-violet-300/35"
                              }`}
                            >
                              {deadlineInfo.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          sendTopicToMission(
                            `Belajar ${sub.name}`,
                            sub.id,
                            undefined,
                            subjectSessions
                          );
                        }}
                        className="h-8 px-2.5 rounded-full bg-gradient-to-b from-amber-200 via-amber-300 to-orange-400 hover:brightness-110 text-[11.5px] font-bold text-stone-950 inline-flex items-center gap-1 shadow-[0_4px_14px_-4px_rgba(251,191,36,0.6)] transition-all active:scale-[0.94]"
                        title={`Kirim "${sub.name}" (${subjectSessions} sesi) ke Antrean Misi & Fokus`}
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                        <span>Fokus</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteStudySubject(sub.id);
                          toast(`"${sub.name}" dihapus.`, "info");
                        }}
                        className="h-8 w-8 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 hover:bg-rose-500/15 transition-colors shrink-0"
                        aria-label="Hapus materi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Translucent Sub-Topics List */}
                  {topics.length > 0 && (
                    <div className="space-y-1.5 pt-1 max-h-[210px] overflow-y-auto pr-1">
                      {topics.map((topic) => {
                        const topicSessions = getTopicTargetSessions(
                          subjectMetaMap,
                          sub,
                          topic
                        );
                        const isEditingTopic =
                          editingTopicSessionsId === topic.id;

                        return (
                          <div
                            key={topic.id}
                            className="flex items-center justify-between gap-1.5 rounded-full bg-black/30 hover:bg-black/45 border border-white/10 pl-3 pr-1.5 py-1.5 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => toggleStudyTopic(topic.id)}
                              className="flex items-center gap-2 text-left flex-1 min-w-0"
                            >
                              {topic.is_completed ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                              ) : (
                                <Circle className="h-4 w-4 text-stone-400 shrink-0" />
                              )}
                              <span
                                className={`text-xs truncate ${
                                  topic.is_completed
                                    ? "line-through text-stone-400"
                                    : "text-white"
                                }`}
                              >
                                {topic.title}
                              </span>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              {topic.is_completed ? (
                                <span className="h-7 px-2.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10.5px] font-semibold text-emerald-300 inline-flex items-center gap-1 select-none">
                                  <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                                  <span>Selesai</span>
                                </span>
                              ) : (
                                <>
                                  {isEditingTopic ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-300/50 px-1.5 py-0.5 text-[11px] font-bold text-amber-100 tabular-nums">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateTopicSessions(
                                            sub,
                                            topic,
                                            Math.max(1, topicSessions - 1)
                                          )
                                        }
                                        aria-label="Kurangi sesi bab"
                                        className="h-4 w-4 rounded-full bg-black/45 flex items-center justify-center hover:bg-amber-400 hover:text-stone-950"
                                      >
                                        <Minus className="h-2.5 w-2.5" />
                                      </button>
                                      <span className="px-0.5">
                                        {topicSessions}s
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateTopicSessions(
                                            sub,
                                            topic,
                                            Math.min(20, topicSessions + 1)
                                          )
                                        }
                                        aria-label="Tambah sesi bab"
                                        className="h-4 w-4 rounded-full bg-black/45 flex items-center justify-center hover:bg-amber-400 hover:text-stone-950"
                                      >
                                        <Plus className="h-2.5 w-2.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setEditingTopicSessionsId(null)
                                        }
                                        aria-label="Selesai ubah sesi bab"
                                        className="h-4 w-4 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center"
                                      >
                                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingTopicSessionsId(topic.id)
                                      }
                                      title="Ketuk untuk ubah jumlah sesi bab ini"
                                      className="h-7 px-2 rounded-full bg-white/[0.06] hover:bg-amber-500/20 border border-white/12 hover:border-amber-300/40 text-[11px] font-semibold text-amber-200/95 tabular-nums transition-colors active:scale-95"
                                    >
                                      {topicSessions} sesi
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => {
                                      sendTopicToMission(
                                        topic.title,
                                        sub.id,
                                        topic.id,
                                        topicSessions
                                      );
                                    }}
                                    className="h-7 px-2.5 rounded-full bg-black/45 hover:bg-[#F59E0B] border border-amber-300/35 text-[11px] font-bold text-amber-200 hover:text-stone-950 flex items-center gap-1 transition-all active:scale-[0.94]"
                                    title={`Kirim "${topic.title}" (${topicSessions} sesi) ke Antrean Misi & Fokus`}
                                  >
                                    <Play className="h-2.5 w-2.5 fill-current" />
                                    Fokus
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => deleteStudyTopic(topic.id)}
                                className="h-7 w-6 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 transition-colors"
                                aria-label="Hapus sub-topik"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Inline Translucent Zen Sub-Topic Composer + Mobile-Friendly Sesi Stepper */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const val = (topicDrafts[sub.id] ?? "").trim();
                    if (!val) return;
                    const sessions = clampTargetSessions(
                      topicSessionDrafts[sub.id] ?? subjectSessions,
                      subjectSessions
                    );
                    const ok = await addStudyTopic(sub.id, val);
                    if (ok) {
                      const current = resolveSubjectMeta(subjectMetaMap, sub);
                      const updatedMeta: SubjectMeta = {
                        ...current,
                        targetSessions: subjectSessions,
                        topicSessions: {
                          ...(current.topicSessions ?? {}),
                          [val.toLowerCase()]: sessions,
                        },
                      };
                      const nameKey = sub.name.trim().toLowerCase();
                      commitMetaMap({
                        ...subjectMetaMap,
                        [sub.id]: updatedMeta,
                        [nameKey]: updatedMeta,
                      });
                      setTopicDrafts((prev) => ({ ...prev, [sub.id]: "" }));
                    }
                  }}
                  className="rounded-2xl bg-black/38 border border-white/12 p-2 space-y-2 focus-within:border-amber-300/45 transition-colors"
                >
                  <input
                    type="text"
                    value={topicDrafts[sub.id] ?? ""}
                    onChange={(e) =>
                      setTopicDrafts((prev) => ({
                        ...prev,
                        [sub.id]: e.target.value,
                      }))
                    }
                    placeholder="Pecah bab / sub-materi..."
                    className="w-full bg-transparent px-2 py-0.5 text-xs text-white placeholder:text-stone-400 focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-white/[0.07]">
                    <div className="flex items-center gap-1 rounded-full bg-black/50 border border-white/12 px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          const cur = clampTargetSessions(
                            topicDraftSessions,
                            subjectSessions
                          );
                          setTopicSessionDrafts((prev) => ({
                            ...prev,
                            [sub.id]: String(Math.max(1, cur - 1)),
                          }));
                        }}
                        aria-label={`Kurangi sesi bab ${sub.name}`}
                        className="h-5 w-5 rounded-full bg-white/[0.08] hover:bg-amber-500/25 text-amber-100 flex items-center justify-center active:scale-90"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={topicDraftSessions}
                        onChange={(e) =>
                          setTopicSessionDrafts((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                        aria-label={`Target sesi bab untuk ${sub.name}`}
                        className="w-7 bg-transparent text-center text-[11.5px] font-bold text-amber-200 tabular-nums focus:outline-none"
                      />
                      <span className="text-[10.5px] text-stone-300/80 pr-0.5">
                        sesi
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const cur = clampTargetSessions(
                            topicDraftSessions,
                            subjectSessions
                          );
                          setTopicSessionDrafts((prev) => ({
                            ...prev,
                            [sub.id]: String(Math.min(20, cur + 1)),
                          }));
                        }}
                        aria-label={`Tambah sesi bab ${sub.name}`}
                        className="h-5 w-5 rounded-full bg-white/[0.08] hover:bg-amber-500/25 text-amber-100 flex items-center justify-center active:scale-90"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                    </div>
                    <button
                      type="submit"
                      aria-label="Tambah sub-materi"
                      className="h-7 px-3 rounded-full bg-white/[0.12] hover:bg-[#F59E0B] text-[11.5px] font-semibold text-amber-50 hover:text-stone-950 transition-colors shrink-0 active:scale-95"
                    >
                      + Tambah Bab
                    </button>
                  </div>
                </form>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
