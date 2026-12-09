"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Circle,
  Maximize2,
  Minimize2,
  Plus,
  Target,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePomodoro } from "@/lib/store/PomodoroProvider";

interface MissionAmbientCardProps {
  minimized: boolean;
  onToggleMinimize: () => void;
}

export function MissionAmbientCard({
  minimized,
  onToggleMinimize,
}: MissionAmbientCardProps) {
  const {
    missions,
    activeMissionId,
    setActiveMissionId,
    addMission,
    incrementMissionSession,
    deleteMission,
    ambientPlaying,
    ambientPreset,
    ambientVolume,
    toggleAmbientSound,
    changeAmbientPreset,
    setAmbientVolume,
  } = usePomodoro();

  const [missionTitle, setMissionTitle] = useState("");
  const [missionSessions, setMissionSessions] = useState("2");

  const activeMission = missions.find((m) => m.id === activeMissionId);

  function handleAddMission(e: React.FormEvent) {
    e.preventDefault();
    const target = Number.parseInt(missionSessions, 10) || 1;
    if (addMission(missionTitle, target)) {
      setMissionTitle("");
    }
  }

  return (
    <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 flex flex-col justify-between gap-4 h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 flex items-center justify-center shrink-0">
            <Target className="h-4 w-4" />
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-amber-50 leading-snug">
              Mission List &amp; Suara Latar
            </h2>
            <p className="text-[13px] text-stone-400 tabular-nums leading-relaxed">
              {missions.filter((m) => m.completedSessions >= m.targetSessions).length}/
              {missions.length} misi selesai
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMinimize}
          className="rounded-xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97] shrink-0"
        >
          {minimized ? (
            <Maximize2 className="h-3.5 w-3.5" />
          ) : (
            <Minimize2 className="h-3.5 w-3.5" />
          )}
          <span>{minimized ? "Perbesar" : "Kecilkan"}</span>
        </button>
      </div>

      {minimized ? (
        <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-stone-200 tabular-nums">
            {activeMission ? (
              <span>
                Aktif: <strong className="text-amber-200">{activeMission.title}</strong> (
                {activeMission.completedSessions}/{activeMission.targetSessions} sesi)
              </span>
            ) : (
              <span>{missions.length} misi antre</span>
            )}
          </div>
          <button
            type="button"
            onClick={toggleAmbientSound}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 border transition-all duration-150 active:scale-[0.97] ${
              ambientPlaying
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                : "bg-white/[0.06] border-white/10 text-stone-200 hover:border-amber-400/30"
            }`}
          >
            {ambientPlaying ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            {ambientPlaying ? "Suara Aktif" : "Suara Mati"}
          </button>
        </div>
      ) : (
        <>
          {/* Ambient Sound Control Bar */}
          <div className="rounded-xl bg-black/30 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={toggleAmbientSound}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
                  ambientPlaying
                    ? "bg-emerald-500 text-stone-950 font-bold shadow-xs"
                    : "bg-white/[0.06] border border-white/10 text-stone-200 hover:bg-white/10 hover:border-amber-400/30"
                }`}
              >
                {ambientPlaying ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                {ambientPlaying ? "Diputar" : "Suara Latar"}
              </button>

              {(
                [
                  { id: "rain", label: "Hujan Halus" },
                  { id: "brown", label: "Fokus Dalam" },
                  { id: "wind", label: "Angin Tenang" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => changeAmbientPreset(p.id)}
                  className={`rounded-xl px-2.5 py-1 text-[13px] font-medium border transition-all duration-150 active:scale-[0.97] ${
                    ambientPreset === p.id
                      ? "bg-[#F59E0B]/20 border-[#F59E0B]/60 text-amber-200 font-semibold"
                      : "bg-white/[0.04] border-white/10 text-stone-300 hover:text-amber-100 hover:border-amber-400/30"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[12px] text-stone-400">Vol</span>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={ambientVolume}
                onChange={(e) => setAmbientVolume(Number(e.target.value))}
                aria-label="Volume suara latar"
                className="w-20 accent-[#F59E0B]"
              />
            </div>
          </div>

          {/* Add Mission Form */}
          <form onSubmit={handleAddMission} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={missionTitle}
              onChange={(e) => setMissionTitle(e.target.value)}
              placeholder="Tambah misi belajar (cth. Selesaikan Bab 3)..."
              className="flex-1 rounded-xl bg-black/30 border border-white/15 px-3.5 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl bg-black/30 border border-white/15 px-2.5 py-1.5">
                <span className="text-[13px] text-stone-400">Sesi:</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={missionSessions}
                  onChange={(e) => setMissionSessions(e.target.value)}
                  aria-label="Target sesi"
                  className="w-11 bg-transparent text-xs font-bold text-amber-50 tabular-nums focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 px-3.5 py-2 text-xs font-bold flex items-center gap-1 shadow-lg shadow-amber-500/20 shrink-0 transition-all duration-150 active:scale-[0.97]"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                Tambah
              </button>
            </div>
          </form>

          {/* Mission Queue */}
          {missions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-7 flex flex-col items-center justify-center text-center gap-2 flex-1">
              <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                <Target className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-stone-300">
                  Belum ada misi belajar aktif
                </p>
                <p className="text-[13px] text-stone-500 max-w-[260px] leading-relaxed">
                  Tambahkan misi baru di atas atau kirim sub-materi dari Daftar Tugas Belajar di bawah.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {missions.map((m) => {
                const isActive = m.id === activeMissionId;
                const isDone = m.completedSessions >= m.targetSessions;
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 transition-colors duration-200 ${
                      isActive
                        ? "bg-[#F59E0B]/15 border-[#F59E0B]/50"
                        : "bg-white/[0.04] border-white/10 hover:border-amber-400/30"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveMissionId(m.id)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-[#F59E0B] shrink-0" />
                      ) : (
                        <Circle
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-[#F59E0B]" : "text-stone-500"
                          }`}
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold truncate ${
                            isDone ? "line-through text-stone-500" : "text-stone-100"
                          }`}
                        >
                          {m.title}
                        </p>
                        <p className="text-[12px] text-stone-400 tabular-nums">
                          {m.completedSessions}/{m.targetSessions} sesi{" "}
                          {isActive && "• Fokus Aktif"}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => incrementMissionSession(m.id)}
                        className="rounded-lg bg-white/[0.06] hover:bg-[#F59E0B]/20 border border-white/10 hover:border-amber-400/30 px-2 py-1 text-[12px] font-semibold text-stone-200 hover:text-amber-200 tabular-nums transition-all duration-150 active:scale-[0.97]"
                        title="Tandai +1 sesi selesai"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMission(m.id)}
                        className="p-1 text-stone-400 hover:text-rose-400 transition-colors duration-150"
                        aria-label="Hapus misi"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
