"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, Check, Link2, Plus, Trash2 } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";

export function MissionAmbientCard() {
  const { studySubjects } = useLifeOS();
  const {
    missions,
    activeMissionId,
    setActiveMissionId,
    addMission,
    incrementMissionSession,
    deleteMission,
  } = usePomodoro();

  const [missionTitle, setMissionTitle] = useState("");
  const [missionSessions, setMissionSessions] = useState("2");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  useEffect(() => {
    if (studySubjects.length === 0) {
      setSelectedSubjectId("");
      return;
    }
    if (
      !selectedSubjectId ||
      !studySubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(studySubjects[0].id);
    }
  }, [studySubjects, selectedSubjectId]);

  const subjectMap = useMemo(
    () => new Map(studySubjects.map((s) => [s.id, s])),
    [studySubjects]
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

  function handleAddMission(e: React.FormEvent) {
    e.preventDefault();
    const target = Number.parseInt(missionSessions, 10) || 1;
    const targetSubId = selectedSubjectId || studySubjects[0]?.id;
    if (addMission(missionTitle, target, targetSubId)) {
      setMissionTitle("");
    }
  }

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
        <span className="rounded-full bg-black/45 border border-white/15 px-3 py-1 text-[12px] font-semibold text-amber-100 tabular-nums">
          {doneCount}/{missions.length} selesai
        </span>
      </div>

      {/* Step-1 Guard: Guide user to add a Subject first in Rak Materi Belajar */}
      {!hasSubjects ? (
        <div className="rounded-[30px] bg-black/40 border border-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-6 text-center space-y-3">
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
          {/* Linked Subject Selector + Floating Zen Capsule Mission Composer */}
          <form onSubmit={handleAddMission} className="space-y-2.5">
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
                    onClick={() => setSelectedSubjectId(sub.id)}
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

            <div className="rounded-full bg-black/45 border border-white/15 border-t-amber-200/25 focus-within:border-amber-300/45 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85)] p-1.5 pl-4 flex items-center gap-2 transition-colors">
              <input
                type="text"
                value={missionTitle}
                onChange={(e) => setMissionTitle(e.target.value)}
                placeholder="Tulis target fokus (cth. Bab 2)..."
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

          {/* Floating Serene Zen Focus Tickets */}
          {missions.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-amber-200/25 bg-black/35 px-5 py-8 flex flex-col items-center justify-center text-center gap-2">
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
                Ketik misi di atas atau klik tombol{" "}
                <strong className="text-amber-200">▶ Fokus</strong> dari tab
                Materi — bab yang selesai otomatis tercentang!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {missions.map((m, idx) => {
                const isActive = m.id === activeMissionId;
                const isDone = m.completedSessions >= m.targetSessions;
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
                      isActive
                        ? "bg-black/50 border-amber-300/50 shadow-[0_12px_32px_-12px_rgba(245,158,11,0.35)]"
                        : "bg-black/40 border-white/14 hover:border-amber-200/35 shadow-[0_14px_34px_-18px_rgba(0,0,0,0.8)]"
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
                        onClick={() => setActiveMissionId(m.id)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0"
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
                        <button
                          type="button"
                          onClick={() => incrementMissionSession(m.id)}
                          className="h-8 px-2.5 rounded-full bg-black/45 hover:bg-[#F59E0B] border border-white/15 hover:border-[#F59E0B] text-[12px] font-bold text-amber-100 hover:text-stone-950 tabular-nums transition-all active:scale-[0.94]"
                          title="Tandai +1 sesi selesai"
                        >
                          +1
                        </button>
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
