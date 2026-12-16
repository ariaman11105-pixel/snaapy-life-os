"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Layers,
  Link2,
  Minus,
  PenLine,
  Plus,
  Trash2,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import {
  SUBJECT_META_UPDATED_EVENT,
  clampTargetSessions,
  getSubjectTargetSessions,
  getTopicTargetSessions,
  loadSubjectMetaMap,
} from "@/lib/localExtras";
import type { SubjectMeta } from "@/types/database";

type ComposerMode = "materi" | "manual";

export function MissionAmbientCard() {
  const { studySubjects, studyTopics } = useLifeOS();
  const {
    missions,
    activeMissionId,
    setActiveMissionId,
    addMission,
    addMissionsBatch,
    incrementMissionSession,
    deleteMission,
    clearCompletedMissions,
  } = usePomodoro();

  const [composerMode, setComposerMode] = useState<ComposerMode>("materi");
  const [subjectMetaMap, setSubjectMetaMap] = useState<
    Record<string, SubjectMeta>
  >({});

  // Shared subject selector
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  // Mode 1: Ambil dari Materi
  const [selectedTopicId, setSelectedTopicId] = useState<string>(""); // "" = seluruh materi
  const [pickerSessions, setPickerSessions] = useState("2");

  // Mode 2: Isi Sendiri (manual)
  const [missionTitle, setMissionTitle] = useState("");
  const [missionSessions, setMissionSessions] = useState("2");

  const reloadMeta = useCallback(() => {
    setSubjectMetaMap(loadSubjectMetaMap());
  }, []);

  useEffect(() => {
    reloadMeta();
    window.addEventListener("snaapy:extras-restored", reloadMeta);
    window.addEventListener(SUBJECT_META_UPDATED_EVENT, reloadMeta);
    return () => {
      window.removeEventListener("snaapy:extras-restored", reloadMeta);
      window.removeEventListener(SUBJECT_META_UPDATED_EVENT, reloadMeta);
    };
  }, [reloadMeta]);

  useEffect(() => {
    if (studySubjects.length === 0) {
      setSelectedSubjectId("");
      setSelectedTopicId("");
      return;
    }
    if (
      !selectedSubjectId ||
      !studySubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(studySubjects[0].id);
      setSelectedTopicId("");
    }
  }, [studySubjects, selectedSubjectId]);

  const subjectMap = useMemo(
    () => new Map(studySubjects.map((s) => [s.id, s])),
    [studySubjects]
  );

  const selectedSubject = useMemo(
    () =>
      studySubjects.find((s) => s.id === selectedSubjectId) ??
      studySubjects[0] ??
      null,
    [studySubjects, selectedSubjectId]
  );

  const selectedSubjectTopics = useMemo(
    () =>
      selectedSubject
        ? studyTopics.filter((t) => t.subject_id === selectedSubject.id)
        : [],
    [studyTopics, selectedSubject]
  );

  const queuedTopicMap = useMemo(() => {
    const map = new Map<
      string,
      { id: string; targetSessions: number; isDone: boolean }
    >();
    for (const m of missions) {
      if (m.topicId) {
        map.set(m.topicId, {
          id: m.id,
          targetSessions: m.targetSessions,
          isDone: m.completedSessions >= m.targetSessions,
        });
      }
    }
    return map;
  }, [missions]);

  // Reset selectedTopicId if it doesn't belong to the active selectedSubject or is already completed
  useEffect(() => {
    if (!selectedTopicId) return;
    const matched = selectedSubjectTopics.find((t) => t.id === selectedTopicId);
    const queued = queuedTopicMap.get(selectedTopicId);
    if (!matched || matched.is_completed || queued?.isDone) {
      setSelectedTopicId("");
    }
  }, [selectedSubjectTopics, selectedTopicId, queuedTopicMap]);

  // Auto-sync pickerSessions whenever selectedSubject / selectedTopic / meta changes
  useEffect(() => {
    if (!selectedSubject) return;
    if (selectedTopicId) {
      const topic = selectedSubjectTopics.find((t) => t.id === selectedTopicId);
      if (topic) {
        const s = getTopicTargetSessions(subjectMetaMap, selectedSubject, topic);
        setPickerSessions(String(s));
        return;
      }
    }
    const subSessions = getSubjectTargetSessions(
      subjectMetaMap,
      selectedSubject
    );
    setPickerSessions(String(subSessions));
  }, [selectedSubject, selectedTopicId, selectedSubjectTopics, subjectMetaMap]);

  const unqueuedUnfinishedTopics = useMemo(
    () =>
      selectedSubjectTopics.filter(
        (t) => !t.is_completed && !queuedTopicMap.has(t.id)
      ),
    [selectedSubjectTopics, queuedTopicMap]
  );

  const doneCount = missions.filter(
    (m) => m.completedSessions >= m.targetSessions
  ).length;
  const hasSubjects = studySubjects.length > 0;

  function handleJumpToAddSubject() {
    window.dispatchEvent(new Event("snaapy:open-add-subject"));
    document
      .getElementById("study-syllabus")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleSelectSubject(subjectId: string) {
    setSelectedSubjectId(subjectId);
    setSelectedTopicId("");
    const sub = subjectMap.get(subjectId);
    if (sub) {
      const defSessions = getSubjectTargetSessions(subjectMetaMap, sub);
      setPickerSessions(String(defSessions));
      setMissionSessions(String(defSessions));
    }
  }

  function handleAddFromMateri(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSubject) return;
    const target = clampTargetSessions(pickerSessions, 2);

    if (selectedTopicId) {
      const topic = selectedSubjectTopics.find((t) => t.id === selectedTopicId);
      if (!topic) return;
      addMission(topic.title, target, selectedSubject.id, topic.id);
      return;
    }

    addMission(`Belajar ${selectedSubject.name}`, target, selectedSubject.id);
  }

  function handleAddAllUnfinishedTopics() {
    if (!selectedSubject || unqueuedUnfinishedTopics.length === 0) return;
    addMissionsBatch(
      unqueuedUnfinishedTopics.map((topic) => ({
        title: topic.title,
        targetSessions: getTopicTargetSessions(
          subjectMetaMap,
          selectedSubject,
          topic
        ),
        subjectId: selectedSubject.id,
        topicId: topic.id,
      }))
    );
  }

  function handleAddManualMission(e: React.FormEvent) {
    e.preventDefault();
    const target = clampTargetSessions(missionSessions, 2);
    const targetSubId = selectedSubjectId || studySubjects[0]?.id;
    if (addMission(missionTitle, target, targetSubId)) {
      setMissionTitle("");
    }
  }

  const pickerSessionsNum = clampTargetSessions(pickerSessions, 2);
  const selectedTopicObj = selectedTopicId
    ? selectedSubjectTopics.find((t) => t.id === selectedTopicId) ?? null
    : null;
  const existingSelectedTopicQueue = selectedTopicObj
    ? queuedTopicMap.get(selectedTopicObj.id)
    : undefined;
  const pickerCtaLabel = existingSelectedTopicQueue
    ? existingSelectedTopicQueue.targetSessions === pickerSessionsNum
      ? "Aktifkan"
      : "Perbarui"
    : "Antrean";

  return (
    <section className="space-y-4">
      {/* Open Zen Header — No Heavy Box */}
      <div className="flex items-end justify-between gap-2 px-1">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
            Fokus Hari Ini
          </p>
          <h2 className="font-display text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
            Antrean Misi
          </h2>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {doneCount > 0 && (
            <button
              type="button"
              onClick={() => clearCompletedMissions()}
              className="rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-200 transition-all active:scale-[0.95]"
              title="Hapus semua misi yang sudah selesai dari antrean"
            >
              Bersihkan ({doneCount})
            </button>
          )}
          <span className="rounded-full bg-black/45 border border-white/15 px-3 py-1 text-[12px] font-semibold text-amber-100 tabular-nums">
            {doneCount}/{missions.length} selesai
          </span>
        </div>
      </div>

      {/* Step-1 Guard: Guide user to add a Subject first in Rak Materi Belajar */}
      {!hasSubjects ? (
        <div className="rounded-[28px] bg-black/35 border border-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-6 text-center space-y-3">
          <div className="mx-auto h-11 w-11 rounded-full bg-amber-500/15 border border-amber-300/35 flex items-center justify-center text-[#F59E0B]">
            <ArrowDown className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-white">
              Langkah 1: Isi Rak Materi Belajar dulu
            </p>
            <p className="text-[12.5px] text-stone-200/85 max-w-[290px] mx-auto leading-relaxed">
              Tambahkan minimal 1 mata kuliah atau skill di tab{" "}
              <strong className="text-amber-200">Materi</strong>, supaya setiap
              misi &amp; sesi Pomodoro otomatis tersambung ke materinya.
            </p>
          </div>
          <button
            type="button"
            onClick={handleJumpToAddSubject}
            className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_6px_18px_-6px_rgba(245,158,11,0.6)] transition-all active:scale-[0.96]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
            <span>Tambah Materi Pertama</span>
          </button>
        </div>
      ) : (
        <>
          {/* Hybrid Composer Mode Switcher: Ambil dari Materi <-> Isi Sendiri */}
          <div className="grid grid-cols-2 gap-1 rounded-full bg-black/45 border border-white/15 p-1">
            <button
              type="button"
              onClick={() => setComposerMode("materi")}
              className={`rounded-full py-1.5 px-3 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] ${
                composerMode === "materi"
                  ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold shadow-[0_4px_14px_-4px_rgba(245,158,11,0.55)]"
                  : "text-stone-300 hover:text-amber-50"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Ambil dari Materi</span>
            </button>
            <button
              type="button"
              onClick={() => setComposerMode("manual")}
              className={`rounded-full py-1.5 px-3 text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] ${
                composerMode === "manual"
                  ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold shadow-[0_4px_14px_-4px_rgba(245,158,11,0.55)]"
                  : "text-stone-300 hover:text-amber-50"
              }`}
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>Isi Sendiri</span>
            </button>
          </div>

          {composerMode === "materi" && selectedSubject ? (
            /* MODE A: Pick Directly from Rak Materi & Bab (Zen Glass Hybrid Picker) */
            <form
              onSubmit={handleAddFromMateri}
              className="rounded-[26px] bg-black/32 border border-white/14 border-t-amber-200/25 shadow-[0_16px_40px_-18px_rgba(0,0,0,0.85)] p-3.5 sm:p-4 space-y-3 animate-tab-enter"
            >
              {/* Step 1: Pilih Materi */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80 block px-0.5">
                  1. Pilih Materi
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {studySubjects.map((sub) => {
                    const active = selectedSubject.id === sub.id;
                    const subSessions = getSubjectTargetSessions(
                      subjectMetaMap,
                      sub
                    );
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSelectSubject(sub.id)}
                        className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold border whitespace-nowrap inline-flex items-center gap-1.5 transition-all active:scale-[0.96] shrink-0 ${
                          active
                            ? "bg-amber-500/25 border-amber-300/55 text-amber-100"
                            : "bg-black/40 border-white/12 text-stone-200/90 hover:border-amber-200/35"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: sub.color }}
                        />
                        <span className="max-w-[120px] truncate">{sub.name}</span>
                        <span className="text-[10.5px] text-amber-200/80 tabular-nums">
                          {subSessions}s
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Pilih Target (Seluruh Materi atau Bab spesifik) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-300/85">
                    2. Pilih Target (Materi / Bab)
                  </span>
                  {unqueuedUnfinishedTopics.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleAddAllUnfinishedTopics}
                      className="text-[11px] font-semibold text-amber-200 hover:text-amber-100 underline underline-offset-2 transition-colors"
                    >
                      + Semua Bab ({unqueuedUnfinishedTopics.length})
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 max-h-[188px] overflow-y-auto pr-0.5">
                  {/* Option: Whole Subject */}
                  {(() => {
                    const isSelected = selectedTopicId === "";
                    const subSessions = getSubjectTargetSessions(
                      subjectMetaMap,
                      selectedSubject
                    );
                    return (
                      <button
                        type="button"
                        onClick={() => setSelectedTopicId("")}
                        className={`w-full rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition-all active:scale-[0.99] ${
                          isSelected
                            ? "bg-amber-500/20 border-amber-300/55 text-white"
                            : "bg-black/30 border-white/10 text-stone-200 hover:border-white/25"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Layers
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? "text-amber-300" : "text-stone-400"
                            }`}
                          />
                          <span className="text-xs font-semibold truncate">
                            Belajar {selectedSubject.name}
                          </span>
                          <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-stone-300 shrink-0">
                            Umum
                          </span>
                        </span>
                        <span className="rounded-full bg-black/45 border border-white/12 px-2 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
                          {subSessions} sesi
                        </span>
                      </button>
                    );
                  })()}

                  {/* Options: Individual Topics / Babs */}
                  {selectedSubjectTopics.map((topic) => {
                    const queuedInfo = queuedTopicMap.get(topic.id);
                    const isLockedDone =
                      topic.is_completed || Boolean(queuedInfo?.isDone);
                    const isSelected =
                      !isLockedDone && selectedTopicId === topic.id;
                    const topicSessions = getTopicTargetSessions(
                      subjectMetaMap,
                      selectedSubject,
                      topic
                    );
                    const isQueuedActive =
                      Boolean(queuedInfo) && !queuedInfo?.isDone;

                    return (
                      <button
                        key={topic.id}
                        type="button"
                        disabled={isLockedDone}
                        onClick={() => {
                          if (!isLockedDone) setSelectedTopicId(topic.id);
                        }}
                        className={`w-full rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition-all ${
                          isLockedDone
                            ? "bg-black/22 border-white/8 text-stone-400 opacity-60 cursor-not-allowed"
                            : isSelected
                              ? "bg-amber-500/20 border-amber-300/55 text-white active:scale-[0.99]"
                              : "bg-black/30 border-white/10 text-stone-200 hover:border-white/25 active:scale-[0.99]"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {isLockedDone ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isSelected ? "text-amber-300" : "text-stone-400"
                              }`}
                            />
                          )}
                          <span
                            className={`text-xs truncate ${
                              isLockedDone
                                ? "line-through text-stone-400"
                                : "font-medium"
                            }`}
                          >
                            {topic.title}
                          </span>
                          {isQueuedActive && (
                            <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 shrink-0">
                              Di antrean
                            </span>
                          )}
                        </span>
                        {isLockedDone ? (
                          <span className="rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-300 shrink-0">
                            Selesai
                          </span>
                        ) : (
                          <span className="rounded-full bg-black/45 border border-white/12 px-2 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
                            {topicSessions} sesi
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Sesuaikan Sesi & Masukkan ke Antrean */}
              <div className="flex items-center justify-between gap-2 rounded-full bg-black/45 border border-white/12 p-1.5 pl-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPickerSessions(
                        String(Math.max(1, pickerSessionsNum - 1))
                      )
                    }
                    aria-label="Kurangi sesi misi"
                    className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-amber-500/25 text-amber-100 flex items-center justify-center transition-colors active:scale-90"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={pickerSessions}
                      onChange={(e) => setPickerSessions(e.target.value)}
                      aria-label="Target sesi dari materi"
                      className="w-7 bg-transparent text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                    />
                    <span className="text-[11.5px] text-stone-300/85">sesi</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPickerSessions(
                        String(Math.min(20, pickerSessionsNum + 1))
                      )
                    }
                    aria-label="Tambah sesi misi"
                    className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-amber-500/25 text-amber-100 flex items-center justify-center transition-colors active:scale-90"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="submit"
                  className="h-8 px-4 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_4px_14px_-4px_rgba(245,158,11,0.65)] transition-transform active:scale-[0.96] shrink-0"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                  <span>{pickerCtaLabel}</span>
                </button>
              </div>
            </form>
          ) : (
            /* MODE B: Isi Sendiri — Manual Zen Capsule Mission Composer */
            <form
              onSubmit={handleAddManualMission}
              className="space-y-2.5 animate-tab-enter"
            >
              {/* Subject Link Pills (Horizontal Scroll) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 px-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-300/80 shrink-0 mr-0.5">
                  Materi:
                </span>
                {studySubjects.map((sub) => {
                  const active = selectedSubjectId === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSelectSubject(sub.id)}
                      className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold border whitespace-nowrap inline-flex items-center gap-1.5 transition-all active:scale-[0.96] shrink-0 ${
                        active
                          ? "bg-amber-500/25 border-amber-300/55 text-amber-100"
                          : "bg-black/40 border-white/12 text-stone-200/90 hover:border-amber-200/35"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: sub.color }}
                      />
                      <span className="max-w-[120px] truncate">{sub.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-full bg-black/40 border border-white/15 border-t-amber-200/25 focus-within:border-amber-300/45 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85)] p-1.5 pl-4 flex items-center gap-2 transition-colors">
                <input
                  type="text"
                  value={missionTitle}
                  onChange={(e) => setMissionTitle(e.target.value)}
                  placeholder="Tulis target fokus sendiri (cth. Latihan UTS)..."
                  className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-stone-400 focus:outline-none"
                />
                <div className="flex items-center gap-1 rounded-full bg-black/50 border border-white/12 px-2.5 py-1 shrink-0">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={missionSessions}
                    onChange={(e) => setMissionSessions(e.target.value)}
                    aria-label="Target sesi"
                    className="w-7 bg-transparent text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                  />
                  <span className="text-[11.5px] text-stone-300/80">sesi</span>
                </div>
                <button
                  type="submit"
                  aria-label="Tambah misi belajar"
                  className="h-9 w-9 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 flex items-center justify-center shadow-[0_4px_14px_-4px_rgba(245,158,11,0.65)] shrink-0 transition-transform active:scale-[0.93]"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" />
                </button>
              </div>
            </form>
          )}

          {/* Floating Serene Zen Focus Tickets */}
          {missions.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-amber-200/25 bg-black/30 px-5 py-8 flex flex-col items-center justify-center text-center gap-2">
              <svg
                className="h-10 w-10 text-amber-300/70"
                viewBox="0 0 44 44"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeDasharray="3 4"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="11"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  opacity="0.7"
                />
                <circle cx="22" cy="22" r="3.5" fill="#F59E0B" />
              </svg>
              <p className="text-xs font-semibold text-white">
                Belum ada tiket misi aktif
              </p>
              <p className="text-[12.5px] text-stone-200/85 max-w-[270px] leading-relaxed">
                Ambil langsung dari{" "}
                <strong className="text-amber-200">Materi</strong> di atas atau
                pilih <strong className="text-amber-200">Isi Sendiri</strong> —
                bab yang tuntas otomatis tercentang!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {missions.map((m, idx) => {
                const isDone = m.completedSessions >= m.targetSessions;
                const isActive = !isDone && m.id === activeMissionId;
                const linkedSub = m.subjectId
                  ? subjectMap.get(m.subjectId)
                  : studySubjects[0];
                const pct = Math.min(
                  100,
                  Math.round(
                    (m.completedSessions / Math.max(1, m.targetSessions)) * 100
                  )
                );

                return (
                  <div
                    key={m.id}
                    className={`relative overflow-hidden rounded-[24px] border px-4 py-3.5 transition-all duration-200 ${
                      isDone
                        ? "bg-black/24 border-emerald-400/20 opacity-75"
                        : isActive
                          ? "bg-black/45 border-amber-300/50 shadow-[0_12px_32px_-12px_rgba(245,158,11,0.35)]"
                          : "bg-black/32 border-white/14 hover:border-amber-200/35 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.8)]"
                    }`}
                  >
                    {/* Delicate Bottom Luminous Progress Hairline */}
                    <div className="pointer-events-none absolute bottom-0 left-4 right-4 h-[2px] rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          isDone
                            ? "bg-emerald-400"
                            : isActive
                              ? "bg-gradient-to-r from-amber-200 to-[#F59E0B]"
                              : "bg-amber-200/45"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        disabled={isDone}
                        onClick={() => {
                          if (!isDone) setActiveMissionId(m.id);
                        }}
                        className={`flex items-center gap-3 text-left flex-1 min-w-0 ${
                          isDone ? "cursor-default" : "cursor-pointer"
                        }`}
                      >
                        <span
                          className={`h-8 w-8 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 border transition-all ${
                            isDone
                              ? "bg-emerald-500/20 border-emerald-300/50 text-emerald-300"
                              : isActive
                                ? "bg-gradient-to-b from-amber-300 to-[#F59E0B] border-amber-200 text-stone-950 shadow-[0_0_14px_-2px_rgba(245,158,11,0.7)]"
                                : "bg-black/45 border-white/15 text-stone-200"
                          }`}
                        >
                          {isDone ? (
                            <Check className="h-4 w-4 stroke-[2.75]" />
                          ) : (
                            idx + 1
                          )}
                        </span>

                        <div className="min-w-0 space-y-1">
                          <p
                            className={`text-sm font-semibold truncate leading-snug ${
                              isDone
                                ? "line-through text-stone-400"
                                : "text-white"
                            }`}
                          >
                            {m.title}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap text-[11.5px] tabular-nums">
                            {linkedSub && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold border"
                                style={{
                                  backgroundColor: `${linkedSub.color}22`,
                                  borderColor: `${linkedSub.color}55`,
                                  color: linkedSub.color,
                                }}
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: linkedSub.color }}
                                />
                                <span className="max-w-[110px] truncate">
                                  {linkedSub.name}
                                </span>
                              </span>
                            )}
                            {m.topicId && (
                              <span
                                className="inline-flex items-center gap-0.5 text-emerald-300/90"
                                title="Terhubung otomatis dengan bab di Rak Materi"
                              >
                                <Link2 className="h-3 w-3" />
                              </span>
                            )}
                            <span className="text-stone-300/85">
                              {m.completedSessions}/{m.targetSessions} sesi
                            </span>
                            {isActive && !isDone && (
                              <span className="text-amber-300 font-semibold">
                                • Aktif
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {isDone ? (
                          <span className="h-7 px-2.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1 select-none">
                            <Check className="h-3 w-3 stroke-[2.75]" />
                            <span>Selesai</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => incrementMissionSession(m.id)}
                            className="h-8 px-2.5 rounded-full bg-black/45 hover:bg-[#F59E0B] border border-white/15 hover:border-[#F59E0B] text-[12px] font-bold text-amber-100 hover:text-stone-950 tabular-nums transition-all active:scale-[0.94]"
                            title="Tandai +1 sesi selesai"
                          >
                            +1
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteMission(m.id)}
                          className="h-8 w-8 rounded-full flex items-center justify-center text-stone-300/80 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                          aria-label="Hapus misi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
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
