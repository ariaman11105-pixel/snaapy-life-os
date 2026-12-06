"use client";

import { useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { PomodoroCard } from "@/components/study/PomodoroCard";
import { MissionAmbientCard } from "@/components/study/MissionAmbientCard";
import { StudySubjectsCard } from "@/components/study/StudySubjectsCard";
import { MotivationCard } from "@/components/study/MotivationCard";
import { StudyProgressCard } from "@/components/study/StudyProgressCard";

export function StudyView() {
  const [minPomodoro, setMinPomodoro] = useState(false);
  const [minMissions, setMinMissions] = useState(false);
  const [minTasks, setMinTasks] = useState(false);

  const allMinimized = minPomodoro && minMissions && minTasks;

  return (
    <div className="space-y-5">
      {/* Hero Header */}
      <div className="hero-header-glass backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent pb-0.5">
            Yuuk Belajar!
          </h1>
          <p className="text-xs text-stone-300/85 mt-0.5">
            From Curiosity to Clarity
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !allMinimized;
              setMinPomodoro(next);
              setMinMissions(next);
              setMinTasks(next);
            }}
            className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] px-3.5 py-2 text-xs font-bold text-stone-950 flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
          >
            {allMinimized ? (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Perbesar Panel Belajar
              </>
            ) : (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Mode Fokus
              </>
            )}
          </button>
        </div>
      </div>

      {/* Top Workspace: Pomodoro + Mission List & Ambient + Full-Width Subjects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <PomodoroCard
          minimized={minPomodoro}
          onToggleMinimize={() => setMinPomodoro((m) => !m)}
        />
        <MissionAmbientCard
          minimized={minMissions}
          onToggleMinimize={() => setMinMissions((m) => !m)}
        />
        <StudySubjectsCard
          minimized={minTasks}
          onToggleMinimize={() => setMinTasks((m) => !m)}
          onTopicSentToMission={() => setMinMissions(false)}
        />
      </div>

      {/* Middle: Motivation Section */}
      <MotivationCard />

      {/* Bottom: Study Progress & Self-Reward */}
      <StudyProgressCard />
    </div>
  );
}
