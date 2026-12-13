"use client";

import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { usePomodoro } from "@/lib/store/PomodoroProvider";

export function MissionAmbientCard() {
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

  const doneCount = missions.filter(
    (m) => m.completedSessions >= m.targetSessions
  ).length;

  function handleAddMission(e: React.FormEvent) {
    e.preventDefault();
    const target = Number.parseInt(missionSessions, 10) || 1;
    if (addMission(missionTitle, target)) {
      setMissionTitle("");
    }
  }

  return (
    <section className="space-y-4">
      {/* Open Editorial Header — No Heavy Box */}
      <div className="flex items-end justify-between gap-2 px-1">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
            Focus Queue
          </p>
          <h2 className="font-display text-xl font-bold text-amber-50 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)] mt-0.5">
            Antrean Misi
          </h2>
        </div>
        <span className="rounded-full bg-black/45 border border-amber-200/20 px-3 py-1 text-[12px] font-semibold text-amber-100 tabular-nums">
          {doneCount}/{missions.length} selesai
        </span>
      </div>

      {/* Floating Capsule Mission Composer */}
      <form
        onSubmit={handleAddMission}
        className="night-glass-card rounded-full p-1.5 pl-4 flex items-center gap-2 border-amber-200/20"
      >
        <input
          type="text"
          value={missionTitle}
          onChange={(e) => setMissionTitle(e.target.value)}
          placeholder="Tulis misi fokus baru..."
          className="flex-1 min-w-0 bg-transparent text-xs text-amber-50 placeholder:text-stone-400 focus:outline-none"
        />
        <div className="flex items-center gap-1 rounded-full bg-black/45 border border-white/10 px-2.5 py-1 shrink-0">
          <input
            type="number"
            min={1}
            max={20}
            value={missionSessions}
            onChange={(e) => setMissionSessions(e.target.value)}
            aria-label="Target sesi"
            className="w-7 bg-transparent text-center text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
          />
          <span className="text-[11.5px] text-stone-400">sesi</span>
        </div>
        <button
          type="submit"
          aria-label="Tambah misi belajar"
          className="h-9 w-9 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 flex items-center justify-center shadow-[0_4px_14px_-4px_rgba(245,158,11,0.65)] shrink-0 transition-transform active:scale-[0.93]"
        >
          <Plus className="h-4 w-4 stroke-[2.75]" />
        </button>
      </form>

      {/* Floating Sculpted Focus Tickets */}
      {missions.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-amber-200/20 bg-black/30 px-5 py-9 flex flex-col items-center justify-center text-center gap-2.5">
          {/* Custom Concentric Target SVG Mark */}
          <svg
            className="h-11 w-11 text-amber-300/65"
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
          <p className="text-xs font-semibold text-amber-100">
            Belum ada tiket misi aktif
          </p>
          <p className="text-[13px] text-stone-300/85 max-w-[260px] leading-relaxed">
            Ketik misi di atas atau klik tombol{" "}
            <strong className="text-amber-200">▶</strong> dari Rak Materi di
            bawah untuk langsung mulai fokus.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[390px] overflow-y-auto pr-1">
          {missions.map((m, idx) => {
            const isActive = m.id === activeMissionId;
            const isDone = m.completedSessions >= m.targetSessions;
            const pct = Math.min(
              100,
              Math.round(
                (m.completedSessions / Math.max(1, m.targetSessions)) * 100
              )
            );

            return (
              <div
                key={m.id}
                className={`relative overflow-hidden night-glass-card rounded-[24px] px-4 py-3.5 transition-all duration-200 ${
                  isActive
                    ? "border-amber-300/55 shadow-[0_10px_28px_-10px_rgba(245,158,11,0.4)]"
                    : "border-white/10 hover:border-amber-300/30"
                }`}
              >
                {/* Delicate Bottom Progress Hairline */}
                <div className="pointer-events-none absolute bottom-0 left-4 right-4 h-[2px] rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isDone
                        ? "bg-emerald-400"
                        : isActive
                          ? "bg-gradient-to-r from-amber-300 to-[#F59E0B]"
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
                    {/* Tactile Circular Step / Done Orb */}
                    <span
                      className={`h-8 w-8 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 border transition-all ${
                        isDone
                          ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-300"
                          : isActive
                            ? "bg-gradient-to-b from-amber-300 to-[#F59E0B] border-amber-200 text-stone-950 shadow-[0_0_12px_-2px_rgba(245,158,11,0.65)]"
                            : "bg-white/[0.05] border-white/15 text-stone-300"
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-4 w-4 stroke-[2.75]" />
                      ) : (
                        idx + 1
                      )}
                    </span>

                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate leading-snug ${
                          isDone
                            ? "line-through text-stone-500"
                            : "text-amber-50"
                        }`}
                      >
                        {m.title}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[12.5px] tabular-nums">
                        <span className="text-stone-400">
                          {m.completedSessions}/{m.targetSessions} sesi
                        </span>
                        {isActive && !isDone && (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                            Fokus Aktif
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => incrementMissionSession(m.id)}
                      className="h-8 px-2.5 rounded-full bg-white/[0.07] hover:bg-[#F59E0B] border border-white/15 hover:border-[#F59E0B] text-[12px] font-bold text-amber-100 hover:text-stone-950 tabular-nums transition-all active:scale-[0.94]"
                      title="Tandai +1 sesi selesai"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMission(m.id)}
                      className="h-8 w-8 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
    </section>
  );
}
