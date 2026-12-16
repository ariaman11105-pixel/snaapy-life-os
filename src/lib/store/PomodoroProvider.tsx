"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ambientAudio,
  playPomodoroChime,
  type AmbientPreset,
} from "@/lib/ambientAudio";
import {
  CHIME_MUTE_STORAGE_KEY,
  CUSTOM_POMO_STORAGE_KEY,
  MISSIONS_STORAGE_KEY,
  clampCustomPomodoro,
  computeElapsedStudyMinutes,
  computeRemainingSeconds,
  findNextUnfinishedMissionId,
  formatTimerMMSS,
  getActivePomodoroConfig,
  isMissionCompleted,
  type MissionItem,
  type PomodoroMode,
  type PomodoroPhase,
} from "@/lib/pomodoro";
import {
  clearPomodoroNotification,
  ensurePomodoroNotificationPermission,
  showPomodoroCompleteNotification,
  showPomodoroRunningNotification,
} from "@/lib/pomodoroNotification";
import { AMBIENT_ATMOSPHERE_EVENT } from "@/components/layout/LivingAtmosphereCanvas";
import { ZEN_CELEBRATE_EVENT } from "@/components/ui/ZenCelebrationOverlay";
import { hapticSuccess, hapticTap } from "@/lib/haptics";

interface PomodoroContextValue {
  pomoMode: PomodoroMode;
  pomoPhase: PomodoroPhase;
  secondsLeft: number;
  isRunning: boolean;
  customStudyMins: number;
  customBreakMins: number;
  unlinkedCyclesToday: number;
  chimeMuted: boolean;

  missions: MissionItem[];
  activeMissionId: string;
  setActiveMissionId: (id: string) => void;
  addMission: (
    title: string,
    targetSessions: number,
    subjectId?: string,
    topicId?: string
  ) => boolean;
  addMissionsBatch: (
    items: {
      title: string;
      targetSessions: number;
      subjectId: string;
      topicId?: string;
    }[]
  ) => number;
  sendTopicToMission: (
    title: string,
    subjectId: string,
    topicId?: string,
    targetSessions?: number
  ) => void;
  incrementMissionSession: (missionId: string) => void;
  deleteMission: (missionId: string) => void;
  clearCompletedMissions: () => number;

  toggleRunning: () => void;
  pauseTimer: () => void;
  skipCurrentPhase: () => void;
  switchPomodoroMode: (nextMode: PomodoroMode) => void;
  applyCustomPomodoro: (studyMins: number, breakMins: number) => void;
  toggleChimeMute: () => void;

  ambientPlaying: boolean;
  ambientPreset: AmbientPreset;
  ambientVolume: number;
  toggleAmbientSound: () => void;
  changeAmbientPreset: (preset: AmbientPreset) => void;
  setAmbientVolume: (vol: number) => void;
}

const PomodoroContext = createContext<PomodoroContextValue | null>(null);

const POMO_RUNTIME_STORAGE_KEY = "snaapy-pomodoro-runtime-v1";

interface PomodoroRuntimeSnapshot {
  pomoMode: PomodoroMode;
  pomoPhase: PomodoroPhase;
  isRunning: boolean;
  secondsLeft: number;
  targetEndAt: number | null;
  activeMissionId: string;
  pendingStudyMinutes: number | null;
  savedAt: number;
}

function writeRuntimeSnapshot(snapshot: PomodoroRuntimeSnapshot) {
  try {
    localStorage.setItem(POMO_RUNTIME_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Abaikan jika storage penuh
  }
}

export function PomodoroProvider({ children }: { children: React.ReactNode }) {
  const {
    studySubjects,
    studyTopics,
    toggleStudyTopic,
    addStudySession,
    syncCloudPreferences,
  } = useLifeOS();
  const { toast } = useToast();

  const [pomoMode, setPomoMode] = useState<PomodoroMode>("santai");
  const [pomoPhase, setPomoPhase] = useState<PomodoroPhase>("study");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [customStudyMins, setCustomStudyMins] = useState(30);
  const [customBreakMins, setCustomBreakMins] = useState(5);
  const [isRunning, setIsRunning] = useState(false);
  const [unlinkedCyclesToday, setUnlinkedCyclesToday] = useState(0);
  const [chimeMuted, setChimeMuted] = useState(false);

  const [missions, setMissions] = useState<MissionItem[]>([]);
  const [activeMissionId, setActiveMissionId] = useState<string>("");

  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [ambientPreset, setAmbientPreset] = useState<AmbientPreset>("rain");
  const [ambientVolume, setAmbientVolumeState] = useState(0.45);

  const targetEndAtRef = useRef<number | null>(null);
  const lastNotifiedMinuteRef = useRef<number | null>(null);
  const pendingStudyMinutesRef = useRef<number | null>(null);
  const chimeMutedRef = useRef(false);
  const defaultTitleRef = useRef<string>("Snaapy — Personal Life Organizer");
  const hasHydratedMissionsRef = useRef(false);
  const hasHydratedRuntimeRef = useRef(false);
  const [runtimeHydrated, setRuntimeHydrated] = useState(false);

  // Refs for latest values inside phase-complete handler
  const pomoModeRef = useRef(pomoMode);
  const pomoPhaseRef = useRef(pomoPhase);
  const customStudyRef = useRef(customStudyMins);
  const customBreakRef = useRef(customBreakMins);
  const missionsRef = useRef(missions);
  const activeMissionIdRef = useRef(activeMissionId);
  const studySubjectsRef = useRef(studySubjects);
  const studyTopicsRef = useRef(studyTopics);

  useEffect(() => {
    pomoModeRef.current = pomoMode;
  }, [pomoMode]);
  useEffect(() => {
    pomoPhaseRef.current = pomoPhase;
  }, [pomoPhase]);
  useEffect(() => {
    customStudyRef.current = customStudyMins;
  }, [customStudyMins]);
  useEffect(() => {
    customBreakRef.current = customBreakMins;
  }, [customBreakMins]);
  useEffect(() => {
    missionsRef.current = missions;
  }, [missions]);
  useEffect(() => {
    activeMissionIdRef.current = activeMissionId;
  }, [activeMissionId]);
  useEffect(() => {
    studySubjectsRef.current = studySubjects;
  }, [studySubjects]);
  useEffect(() => {
    studyTopicsRef.current = studyTopics;
  }, [studyTopics]);
  useEffect(() => {
    chimeMutedRef.current = chimeMuted;
  }, [chimeMuted]);

  const hydrateFromStorage = useCallback(() => {
    try {
      const mRaw = localStorage.getItem(MISSIONS_STORAGE_KEY);
      if (mRaw) {
        const parsed = JSON.parse(mRaw) as MissionItem[];
        if (Array.isArray(parsed)) {
          setMissions(parsed);
          setActiveMissionId((prev) => {
            const current = parsed.find((m) => m.id === prev);
            if (current && !isMissionCompleted(current)) return prev;
            return findNextUnfinishedMissionId(parsed);
          });
        }
      }
      const customRaw = localStorage.getItem(CUSTOM_POMO_STORAGE_KEY);
      if (customRaw) {
        const parsed = JSON.parse(customRaw) as {
          studyMins?: number;
          breakMins?: number;
        };
        const clamped = clampCustomPomodoro(parsed);
        setCustomStudyMins(clamped.studyMins);
        setCustomBreakMins(clamped.breakMins);
      }
      const muteRaw = localStorage.getItem(CHIME_MUTE_STORAGE_KEY);
      if (muteRaw === "true" || muteRaw === "false") {
        const muted = muteRaw === "true";
        setChimeMuted(muted);
        chimeMutedRef.current = muted;
      }
    } catch {
      // Abaikan error penyimpanan
    }
    hasHydratedMissionsRef.current = true;
  }, []);

  useEffect(() => {
    hydrateFromStorage();

    // Pulihkan state timer Pomodoro agar tidak ke-reset saat pull-to-refresh di HP / tutup-buka aplikasi
    if (!hasHydratedRuntimeRef.current) {
      hasHydratedRuntimeRef.current = true;
      try {
        const runtimeRaw = localStorage.getItem(POMO_RUNTIME_STORAGE_KEY);
        if (runtimeRaw) {
          const saved = JSON.parse(runtimeRaw) as Partial<PomodoroRuntimeSnapshot>;
          const modeValid: PomodoroMode =
            saved.pomoMode === "santai" ||
            saved.pomoMode === "bantai" ||
            saved.pomoMode === "custom"
              ? saved.pomoMode
              : "santai";
          const phaseValid: PomodoroPhase =
            saved.pomoPhase === "break" ? "break" : "study";

          pomoModeRef.current = modeValid;
          pomoPhaseRef.current = phaseValid;
          setPomoMode(modeValid);
          setPomoPhase(phaseValid);

          if (typeof saved.activeMissionId === "string" && saved.activeMissionId) {
            const matched = missionsRef.current.find(
              (m) => m.id === saved.activeMissionId
            );
            if (!matched || !isMissionCompleted(matched)) {
              activeMissionIdRef.current = saved.activeMissionId;
              setActiveMissionId(saved.activeMissionId);
            }
          }
          if (typeof saved.pendingStudyMinutes === "number") {
            pendingStudyMinutesRef.current = saved.pendingStudyMinutes;
          }

          const nowMs = Date.now();
          if (saved.isRunning && typeof saved.targetEndAt === "number") {
            const remaining = computeRemainingSeconds(saved.targetEndAt, nowMs);
            if (remaining > 0) {
              targetEndAtRef.current = saved.targetEndAt;
              setSecondsLeft(remaining);
              setIsRunning(true);
            } else if (nowMs - saved.targetEndAt < 4 * 60 * 60 * 1000) {
              // Selesai persis saat halaman sedang refresh -> biarkan ticker menuntaskan fase dengan rapi
              targetEndAtRef.current = saved.targetEndAt;
              setSecondsLeft(1);
              setIsRunning(true);
            }
          } else if (
            typeof saved.secondsLeft === "number" &&
            saved.secondsLeft > 0
          ) {
            setSecondsLeft(Math.round(saved.secondsLeft));
          }
        }
      } catch {
        // Abaikan jika snapshot rusak
      }
      setRuntimeHydrated(true);
    }

    if (typeof document !== "undefined" && document.title) {
      defaultTitleRef.current = document.title;
    }

    const onExtrasRestored = () => hydrateFromStorage();
    window.addEventListener("snaapy:extras-restored", onExtrasRestored);

    return () => {
      window.removeEventListener("snaapy:extras-restored", onExtrasRestored);
      ambientAudio.stop();
      if (typeof document !== "undefined") {
        document.title = defaultTitleRef.current;
      }
    };
  }, [hydrateFromStorage]);

  // Simpan snapshot timer otomatis ke localStorage setiap kali state penting berubah
  useEffect(() => {
    if (!runtimeHydrated) return;
    writeRuntimeSnapshot({
      pomoMode,
      pomoPhase,
      isRunning,
      secondsLeft,
      targetEndAt: isRunning ? targetEndAtRef.current : null,
      activeMissionId,
      pendingStudyMinutes: pendingStudyMinutesRef.current,
      savedAt: Date.now(),
    });
  }, [runtimeHydrated, pomoMode, pomoPhase, isRunning, activeMissionId, secondsLeft]);

  // Sinkronkan atmosfer visual hidup (rintik hujan / angin / bokeh) dengan suara latar aktif
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent(AMBIENT_ATMOSPHERE_EVENT, {
        detail: { playing: ambientPlaying, preset: ambientPreset },
      })
    );
  }, [ambientPlaying, ambientPreset]);

  useEffect(() => {
    if (!hasHydratedMissionsRef.current) return;
    try {
      localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(missions));
    } catch {
      // Abaikan
    }
  }, [missions]);

  const commitMissions = useCallback(
    (updater: (prev: MissionItem[]) => MissionItem[]) => {
      setMissions((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Abaikan
        }
        void syncCloudPreferences({ study_missions: next });
        return next;
      });
    },
    [syncCloudPreferences]
  );

  // Sinkronisasi 2-arah penuh: hapus materi / hapus bab / centang bab di Rak Materi -> Antrean Misi ikut sinkron
  useEffect(() => {
    const onSubjectDeleted = (e: Event) => {
      const subjectId = (e as CustomEvent<{ subjectId?: string }>).detail
        ?.subjectId;
      if (!subjectId) return;
      const filtered = missionsRef.current.filter(
        (m) => m.subjectId !== subjectId
      );
      if (filtered.length !== missionsRef.current.length) {
        commitMissions(() => filtered);
        const cur = filtered.find((m) => m.id === activeMissionIdRef.current);
        if (!cur || isMissionCompleted(cur)) {
          setActiveMissionId(findNextUnfinishedMissionId(filtered));
        }
      }
    };
    const onTopicDeleted = (e: Event) => {
      const topicId = (e as CustomEvent<{ topicId?: string }>).detail?.topicId;
      if (!topicId) return;
      const filtered = missionsRef.current.filter((m) => m.topicId !== topicId);
      if (filtered.length !== missionsRef.current.length) {
        commitMissions(() => filtered);
        const cur = filtered.find((m) => m.id === activeMissionIdRef.current);
        if (!cur || isMissionCompleted(cur)) {
          setActiveMissionId(findNextUnfinishedMissionId(filtered));
        }
      }
    };
    const onTopicToggled = (e: Event) => {
      const detail = (
        e as CustomEvent<{ topicId?: string; isCompleted?: boolean }>
      ).detail;
      if (!detail?.topicId) return;
      const hasLinked = missionsRef.current.some(
        (m) => m.topicId === detail.topicId
      );
      if (!hasLinked) return;
      const nextList = missionsRef.current.map((m) => {
        if (m.topicId !== detail.topicId) return m;
        if (detail.isCompleted) {
          return { ...m, completedSessions: m.targetSessions };
        }
        return {
          ...m,
          completedSessions:
            m.completedSessions >= m.targetSessions
              ? Math.max(0, m.targetSessions - 1)
              : m.completedSessions,
        };
      });
      commitMissions(() => nextList);
      if (detail.isCompleted) {
        const curActive = nextList.find(
          (m) => m.id === activeMissionIdRef.current
        );
        if (!curActive || isMissionCompleted(curActive)) {
          setActiveMissionId(findNextUnfinishedMissionId(nextList));
        }
      }
      if (
        detail.isCompleted &&
        nextList.length > 0 &&
        nextList.every((m) => m.completedSessions >= m.targetSessions)
      ) {
        window.dispatchEvent(new Event(ZEN_CELEBRATE_EVENT));
      }
    };

    window.addEventListener("snaapy:subject-deleted", onSubjectDeleted);
    window.addEventListener("snaapy:topic-deleted", onTopicDeleted);
    window.addEventListener("snaapy:topic-toggled", onTopicToggled);
    return () => {
      window.removeEventListener("snaapy:subject-deleted", onSubjectDeleted);
      window.removeEventListener("snaapy:topic-deleted", onTopicDeleted);
      window.removeEventListener("snaapy:topic-toggled", onTopicToggled);
    };
  }, [commitMissions]);

  const completeCurrentPhase = useCallback(() => {
    const cfg = getActivePomodoroConfig(pomoModeRef.current, {
      studyMins: customStudyRef.current,
      breakMins: customBreakRef.current,
    });

    if (pomoPhaseRef.current === "study") {
      if (!chimeMutedRef.current) {
        playPomodoroChime("study");
      }
      pendingStudyMinutesRef.current = cfg.studyMins;
      const breakSec = cfg.breakMins * 60;
      const breakEndAt = Date.now() + breakSec * 1000;
      pomoPhaseRef.current = "break";
      setPomoPhase("break");
      setSecondsLeft(breakSec);
      targetEndAtRef.current = breakEndAt;
      const activeMission = missionsRef.current.find(
        (m) => m.id === activeMissionIdRef.current
      );
      void showPomodoroCompleteNotification({
        completedPhase: "study",
        missionTitle: activeMission?.title,
        breakMins: cfg.breakMins,
        breakEndAtMs: breakEndAt,
      });
      toast(
        `${cfg.label} selesai! Mulai istirahat ${cfg.breakMins}m untuk menyelesaikan 1 sesi.`,
        "info"
      );
      return;
    }

    // Fase istirahat selesai -> 1 siklus penuh (Belajar + Istirahat) selesai!
    if (!chimeMutedRef.current) {
      playPomodoroChime("break");
    }
    const loggedMins = pendingStudyMinutesRef.current ?? cfg.studyMins;
    pendingStudyMinutesRef.current = null;
    targetEndAtRef.current = null;
    lastNotifiedMinuteRef.current = null;
    setIsRunning(false);
    pomoPhaseRef.current = "study";
    setPomoPhase("study");
    setSecondsLeft(cfg.studyMins * 60);

    const activeMission = missionsRef.current.find(
      (m) => m.id === activeMissionIdRef.current
    );
    const targetSubjectId =
      activeMission?.subjectId ?? studySubjectsRef.current[0]?.id ?? "";

    if (loggedMins > 0) {
      if (targetSubjectId) {
        void addStudySession({
          subject_id: targetSubjectId,
          duration_minutes: loggedMins,
          notes: activeMission
            ? `${cfg.label} • ${activeMission.title}`
            : `Sesi ${cfg.label}`,
        });
      } else {
        // Hanya tambah counter lokal jika belum ada subject agar tidak double-count
        setUnlinkedCyclesToday((c) => c + 1);
      }
    }

    if (activeMissionIdRef.current) {
      const targetMissionId = activeMissionIdRef.current;
      const before = missionsRef.current.find((m) => m.id === targetMissionId);
      const nextCompleted = before
        ? Math.min(before.targetSessions, before.completedSessions + 1)
        : 0;
      const nextList = missionsRef.current.map((m) =>
        m.id === targetMissionId
          ? {
              ...m,
              completedSessions: Math.min(
                m.targetSessions,
                m.completedSessions + 1
              ),
            }
          : m
      );
      commitMissions(() => nextList);

      // Jika misi yang baru saja dikerjakan sudah tuntas -> pindah otomatis ke misi belum selesai berikutnya
      if (before && nextCompleted >= before.targetSessions) {
        setActiveMissionId(findNextUnfinishedMissionId(nextList, targetMissionId));
      }

      // Auto-centang sub-bab di Rak Materi jika misi terhubung sudah tuntas
      if (
        before?.topicId &&
        nextCompleted >= before.targetSessions
      ) {
        const linkedTopic = studyTopicsRef.current.find(
          (t) => t.id === before.topicId
        );
        if (linkedTopic && !linkedTopic.is_completed) {
          void toggleStudyTopic(linkedTopic.id);
        }
      }
    }

    void showPomodoroCompleteNotification({
      completedPhase: "break",
      missionTitle: activeMission?.title,
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(ZEN_CELEBRATE_EVENT));
    }
    toast(`1 Sesi Penuh (${cfg.label}) selesai & tercatat!`, "success");
  }, [addStudySession, commitMissions, toggleStudyTopic, toast]);

  // Anti-drift wall-clock ticker (checks every 500ms + silent 1-min phone notification refresh)
  useEffect(() => {
    if (!isRunning) {
      targetEndAtRef.current = null;
      lastNotifiedMinuteRef.current = null;
      return;
    }

    if (targetEndAtRef.current === null) {
      targetEndAtRef.current = Date.now() + secondsLeft * 1000;
    }

    const syncClock = () => {
      if (targetEndAtRef.current === null) return;
      const remaining = computeRemainingSeconds(targetEndAtRef.current, Date.now());
      if (remaining <= 0) {
        lastNotifiedMinuteRef.current = null;
        completeCurrentPhase();
      } else {
        setSecondsLeft((prev) => (prev === remaining ? prev : remaining));
        const minsLeft = Math.ceil(remaining / 60);
        if (
          lastNotifiedMinuteRef.current !== null &&
          minsLeft !== lastNotifiedMinuteRef.current
        ) {
          lastNotifiedMinuteRef.current = minsLeft;
          const activeMission = missionsRef.current.find(
            (m) => m.id === activeMissionIdRef.current
          );
          void showPomodoroRunningNotification({
            phase: pomoPhaseRef.current,
            missionTitle: activeMission?.title,
            targetEndAtMs: targetEndAtRef.current,
            remainingSeconds: remaining,
          });
        } else if (lastNotifiedMinuteRef.current === null) {
          lastNotifiedMinuteRef.current = minsLeft;
        }
      }
    };

    const interval = window.setInterval(syncClock, 500);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncClock();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // Intentionally omit secondsLeft so targetEndAtRef isn't reset every tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, completeCurrentPhase]);

  // Global Dynamic Browser Tab Title across all tabs
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isRunning) {
      const { formatted } = formatTimerMMSS(secondsLeft);
      const phaseLabel = pomoPhase === "study" ? "Belajar" : "Istirahat";
      document.title = `(${formatted}) ${phaseLabel} — Snaapy`;
    } else {
      document.title = defaultTitleRef.current;
    }
  }, [isRunning, secondsLeft, pomoPhase]);

  const toggleRunning = useCallback(() => {
    if (!isRunning) {
      if (studySubjectsRef.current.length === 0) {
        toast(
          "Tambahkan minimal 1 Materi di Daftar Tugas Belajar dulu sebelum memulai Pomodoro.",
          "error"
        );
        return;
      }
      const activeMission = missionsRef.current.find(
        (m) => m.id === activeMissionIdRef.current
      );
      if (
        missionsRef.current.length === 0 ||
        !activeMission ||
        isMissionCompleted(activeMission)
      ) {
        toast(
          "Pilih atau tambah minimal 1 Misi yang belum selesai di Antrean Misi dulu sebelum mulai fokus.",
          "error"
        );
        return;
      }
      const nextEndAt = Date.now() + secondsLeft * 1000;
      targetEndAtRef.current = nextEndAt;
      lastNotifiedMinuteRef.current = Math.ceil(secondsLeft / 60);
      hapticTap();
      setIsRunning(true);
      void ensurePomodoroNotificationPermission().then((granted) => {
        if (granted) {
          void showPomodoroRunningNotification({
            phase: pomoPhaseRef.current,
            missionTitle: activeMission?.title,
            targetEndAtMs: nextEndAt,
            remainingSeconds: secondsLeft,
          });
        }
      });
      return;
    }

    if (targetEndAtRef.current !== null) {
      const remaining = computeRemainingSeconds(targetEndAtRef.current, Date.now());
      setSecondsLeft(Math.max(1, remaining));
    }
    targetEndAtRef.current = null;
    hapticTap();
    setIsRunning(false);
    void clearPomodoroNotification();
  }, [isRunning, secondsLeft, toast]);

  const pauseTimer = useCallback(() => {
    setIsRunning(false);
    if (targetEndAtRef.current !== null) {
      const remaining = computeRemainingSeconds(targetEndAtRef.current, Date.now());
      setSecondsLeft(Math.max(1, remaining));
      targetEndAtRef.current = null;
    }
    void clearPomodoroNotification();
  }, []);

  const skipCurrentPhase = useCallback(() => {
    const cfg = getActivePomodoroConfig(pomoModeRef.current, {
      studyMins: customStudyRef.current,
      breakMins: customBreakRef.current,
    });

    if (pomoPhaseRef.current === "study") {
      if (studySubjectsRef.current.length === 0) {
        toast("Tambahkan minimal 1 Materi di Rak Materi Belajar dulu ya.", "error");
        return;
      }
      const activeMission = missionsRef.current.find(
        (m) => m.id === activeMissionIdRef.current
      );
      if (!activeMission || isMissionCompleted(activeMission)) {
        toast(
          "Pilih minimal 1 Misi yang belum selesai di Antrean Misi dulu ya.",
          "error"
        );
        return;
      }

      const liveRemaining =
        targetEndAtRef.current !== null
          ? computeRemainingSeconds(targetEndAtRef.current, Date.now())
          : secondsLeft;
      const elapsedMins = computeElapsedStudyMinutes(cfg.studyMins, liveRemaining);
      pendingStudyMinutesRef.current = elapsedMins;

      const breakSec = cfg.breakMins * 60;
      pomoPhaseRef.current = "break";
      setPomoPhase("break");
      setSecondsLeft(breakSec);

      if (isRunning) {
        const nextEndAt = Date.now() + breakSec * 1000;
        targetEndAtRef.current = nextEndAt;
        lastNotifiedMinuteRef.current = Math.ceil(breakSec / 60);
        const activeMission = missionsRef.current.find(
          (m) => m.id === activeMissionIdRef.current
        );
        void showPomodoroRunningNotification({
          phase: "break",
          missionTitle: activeMission?.title,
          targetEndAtMs: nextEndAt,
          remainingSeconds: breakSec,
        });
      } else {
        targetEndAtRef.current = null;
        lastNotifiedMinuteRef.current = null;
        void clearPomodoroNotification();
      }

      toast(
        elapsedMins > 0
          ? `Fokus diselesaikan lebih awal (${elapsedMins} mnt asli)! Masuk fase istirahat — atau klik ⏭ lagi untuk tuntaskan sesi.`
          : "Pindah ke fase istirahat (belum ada menit tercatat). Klik ⏭ lagi untuk selesaikan misi.",
        "info"
      );
      return;
    }

    // Fase Istirahat -> Lewati istirahat & langsung tuntaskan siklus (+1 sesi & catat menit asli)!
    void clearPomodoroNotification();
    completeCurrentPhase();
  }, [isRunning, secondsLeft, completeCurrentPhase, toast]);

  const switchPomodoroMode = useCallback(
    (nextMode: PomodoroMode) => {
      targetEndAtRef.current = null;
      lastNotifiedMinuteRef.current = null;
      pendingStudyMinutesRef.current = null;
      setIsRunning(false);
      setPomoMode(nextMode);
      setPomoPhase("study");
      const cfg = getActivePomodoroConfig(nextMode, {
        studyMins: customStudyMins,
        breakMins: customBreakMins,
      });
      setSecondsLeft(cfg.studyMins * 60);
      void clearPomodoroNotification();
    },
    [customStudyMins, customBreakMins]
  );

  const applyCustomPomodoro = useCallback(
    (studyMins: number, breakMins: number) => {
      const clamped = clampCustomPomodoro({ studyMins, breakMins });
      setCustomStudyMins(clamped.studyMins);
      setCustomBreakMins(clamped.breakMins);
      try {
        localStorage.setItem(CUSTOM_POMO_STORAGE_KEY, JSON.stringify(clamped));
      } catch {
        // Abaikan
      }
      targetEndAtRef.current = null;
      setIsRunning(false);
      setPomoMode("custom");
      setPomoPhase("study");
      setSecondsLeft(clamped.studyMins * 60);
      toast(
        `Durasi kustom diterapkan: ${clamped.studyMins}m belajar • ${clamped.breakMins}m istirahat.`,
        "success"
      );
    },
    [toast]
  );

  const toggleChimeMute = useCallback(() => {
    setChimeMuted((prev) => {
      const next = !prev;
      chimeMutedRef.current = next;
      try {
        localStorage.setItem(CHIME_MUTE_STORAGE_KEY, String(next));
      } catch {
        // Abaikan
      }
      if (!next) {
        playPomodoroChime("study");
      }
      toast(
        next
          ? "Notifikasi suara Pomodoro dibisukan."
          : "Notifikasi suara Pomodoro diaktifkan.",
        "info"
      );
      return next;
    });
  }, [toast]);

  const toggleAmbientSound = useCallback(() => {
    if (ambientPlaying) {
      ambientAudio.stop();
      setAmbientPlaying(false);
    } else {
      ambientAudio.start(ambientPreset, ambientVolume);
      setAmbientPlaying(true);
    }
  }, [ambientPlaying, ambientPreset, ambientVolume]);

  const changeAmbientPreset = useCallback(
    (next: AmbientPreset) => {
      setAmbientPreset(next);
      if (ambientPlaying) {
        ambientAudio.start(next, ambientVolume);
      }
    },
    [ambientPlaying, ambientVolume]
  );

  const setAmbientVolume = useCallback((val: number) => {
    setAmbientVolumeState(val);
    ambientAudio.setVolume(val);
  }, []);

  const addMission = useCallback(
    (
      title: string,
      targetSessions: number,
      linkedSubjectId?: string,
      linkedTopicId?: string
    ): boolean => {
      const clean = title.trim();
      if (!clean) return false;
      if (studySubjectsRef.current.length === 0) {
        toast(
          "Tambahkan minimal 1 Materi di Rak Materi Belajar dulu ya sebelum membuat misi.",
          "error"
        );
        return false;
      }
      const safeTarget = Math.max(1, Math.min(20, Math.round(targetSessions) || 1));
      const resolvedSubjectId =
        linkedSubjectId &&
        studySubjectsRef.current.some((s) => s.id === linkedSubjectId)
          ? linkedSubjectId
          : studySubjectsRef.current[0]?.id;

      if (linkedTopicId) {
        const linkedTopic = studyTopicsRef.current.find(
          (t) => t.id === linkedTopicId
        );
        if (linkedTopic?.is_completed) {
          toast(
            `Bab "${linkedTopic.title}" sudah selesai & terkunci. Hapus centang di Rak Materi jika ingin mengulang.`,
            "info"
          );
          return false;
        }
        const existing = missionsRef.current.find(
          (m) => m.topicId === linkedTopicId
        );
        if (existing) {
          if (isMissionCompleted(existing)) {
            toast(
              `Misi "${existing.title}" sudah tuntas & tidak bisa dipakai lagi.`,
              "info"
            );
            return false;
          }
          if (existing.targetSessions !== safeTarget) {
            commitMissions((prev) =>
              prev.map((m) =>
                m.id === existing.id
                  ? {
                      ...m,
                      targetSessions: safeTarget,
                      completedSessions: Math.min(m.completedSessions, safeTarget),
                    }
                  : m
              )
            );
            setActiveMissionId(existing.id);
            toast(
              `"${existing.title}" diperbarui ke ${safeTarget} sesi & aktif di Stopwatch.`,
              "success"
            );
          } else {
            setActiveMissionId(existing.id);
            toast(`"${existing.title}" diaktifkan di Stopwatch.`, "info");
          }
          return true;
        }
      }

      const created: MissionItem = {
        id: `mis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        targetSessions: safeTarget,
        completedSessions: 0,
        subjectId: resolvedSubjectId,
        topicId: linkedTopicId,
      };
      commitMissions((prev) => [created, ...prev]);
      setActiveMissionId(created.id);
      toast(`Misi "${clean}" ditambahkan (${safeTarget} sesi).`, "success");
      return true;
    },
    [commitMissions, toast]
  );

  const addMissionsBatch = useCallback(
    (
      items: {
        title: string;
        targetSessions: number;
        subjectId: string;
        topicId?: string;
      }[]
    ): number => {
      if (studySubjectsRef.current.length === 0 || items.length === 0) return 0;
      const existingTopicIds = new Set(
        missionsRef.current.map((m) => m.topicId).filter(Boolean)
      );
      const createdList: MissionItem[] = [];
      const baseTs = Date.now();
      items.forEach((item, index) => {
        const clean = item.title.trim();
        if (!clean) return;
        if (item.topicId && existingTopicIds.has(item.topicId)) return;
        const safeTarget = Math.max(
          1,
          Math.min(20, Math.round(item.targetSessions) || 1)
        );
        if (item.topicId) existingTopicIds.add(item.topicId);
        createdList.push({
          id: `mis-${baseTs}-${index}-${Math.random().toString(36).slice(2, 6)}`,
          title: clean,
          targetSessions: safeTarget,
          completedSessions: 0,
          subjectId: item.subjectId,
          topicId: item.topicId,
        });
      });
      if (createdList.length === 0) return 0;
      commitMissions((prev) => [...createdList, ...prev]);
      setActiveMissionId(createdList[0].id);
      toast(
        `${createdList.length} target dari materi masuk Antrean Misi!`,
        "success"
      );
      return createdList.length;
    },
    [commitMissions, toast]
  );

  const sendTopicToMission = useCallback(
    (
      title: string,
      subjectId: string,
      topicId?: string,
      targetSessions?: number
    ) => {
      const safeTarget = Math.max(
        1,
        Math.min(20, Math.round(targetSessions ?? 2) || 2)
      );

      if (topicId) {
        const linkedTopic = studyTopicsRef.current.find((t) => t.id === topicId);
        if (linkedTopic?.is_completed) {
          toast(
            `Bab "${linkedTopic.title}" sudah selesai & terkunci. Hapus centang jika ingin mengulang.`,
            "info"
          );
          return;
        }
        const existing = missionsRef.current.find((m) => m.topicId === topicId);
        if (existing) {
          if (isMissionCompleted(existing)) {
            toast(
              `Misi "${existing.title}" sudah tuntas & tidak bisa dipakai lagi.`,
              "info"
            );
            return;
          }
          if (
            typeof targetSessions === "number" &&
            existing.completedSessions === 0 &&
            existing.targetSessions !== safeTarget
          ) {
            commitMissions((prev) =>
              prev.map((m) =>
                m.id === existing.id ? { ...m, targetSessions: safeTarget } : m
              )
            );
          }
          setActiveMissionId(existing.id);
          toast(`"${existing.title}" diaktifkan kembali di Stopwatch.`, "info");
          return;
        }
      }

      const created: MissionItem = {
        id: `mis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        targetSessions: safeTarget,
        completedSessions: 0,
        subjectId,
        topicId,
      };
      commitMissions((prev) => [created, ...prev]);
      setActiveMissionId(created.id);
      toast(
        `"${title}" masuk Antrean Misi (${safeTarget} sesi) & aktif di Stopwatch.`,
        "success"
      );
    },
    [commitMissions, toast]
  );

  const selectActiveMission = useCallback(
    (missionId: string) => {
      if (!missionId) {
        setActiveMissionId("");
        return;
      }
      const target = missionsRef.current.find((m) => m.id === missionId);
      if (target && isMissionCompleted(target)) {
        toast(
          `Misi "${target.title}" sudah tuntas & terkunci — pilih misi lain yang belum selesai ya.`,
          "info"
        );
        return;
      }
      setActiveMissionId(missionId);
    },
    [toast]
  );

  const incrementMissionSession = useCallback(
    (missionId: string) => {
      const before = missionsRef.current.find((m) => m.id === missionId);
      if (!before || isMissionCompleted(before)) return;

      const nextCompleted = Math.min(
        before.targetSessions,
        before.completedSessions + 1
      );

      const nextList = missionsRef.current.map((item) =>
        item.id === missionId
          ? {
              ...item,
              completedSessions: Math.min(
                item.targetSessions,
                item.completedSessions + 1
              ),
            }
          : item
      );
      const justFinishedThisMission =
        before.completedSessions < before.targetSessions &&
        nextCompleted >= before.targetSessions;
      const allMissionsDoneNow =
        nextList.length > 0 && nextList.every((m) => isMissionCompleted(m));

      commitMissions(() => nextList);
      if (!justFinishedThisMission) {
        hapticSuccess();
      }

      if (
        justFinishedThisMission &&
        activeMissionIdRef.current === missionId
      ) {
        setActiveMissionId(findNextUnfinishedMissionId(nextList, missionId));
      }

      if (justFinishedThisMission && typeof window !== "undefined") {
        window.dispatchEvent(new Event(ZEN_CELEBRATE_EVENT));
        if (allMissionsDoneNow) {
          toast(
            "Semua misi hari ini tuntas! Self-Reward terbuka — waktunya istirahat!",
            "success"
          );
        }
      }

      if (before.topicId && nextCompleted >= before.targetSessions) {
        const linkedTopic = studyTopicsRef.current.find(
          (t) => t.id === before.topicId
        );
        if (linkedTopic && !linkedTopic.is_completed) {
          void toggleStudyTopic(linkedTopic.id);
          toast(
            `Misi tuntas! Bab "${linkedTopic.title}" di Rak Materi ikut tercentang.`,
            "success"
          );
        }
      }
    },
    [commitMissions, toggleStudyTopic, toast]
  );

  const deleteMission = useCallback(
    (missionId: string) => {
      const remaining = missionsRef.current.filter(
        (item) => item.id !== missionId
      );
      commitMissions(() => remaining);
      if (activeMissionIdRef.current === missionId) {
        setActiveMissionId(findNextUnfinishedMissionId(remaining));
      }
    },
    [commitMissions]
  );

  const clearCompletedMissions = useCallback((): number => {
    const remaining = missionsRef.current.filter(
      (item) => !isMissionCompleted(item)
    );
    const removed = missionsRef.current.length - remaining.length;
    if (removed <= 0) return 0;
    commitMissions(() => remaining);
    const cur = remaining.find((m) => m.id === activeMissionIdRef.current);
    if (!cur) {
      setActiveMissionId(findNextUnfinishedMissionId(remaining));
    }
    hapticSuccess();
    toast(
      `${removed} misi selesai dibersihkan — antrean siap segar kembali!`,
      "success"
    );
    return removed;
  }, [commitMissions, toast]);

  const value = useMemo<PomodoroContextValue>(
    () => ({
      pomoMode,
      pomoPhase,
      secondsLeft,
      isRunning,
      customStudyMins,
      customBreakMins,
      unlinkedCyclesToday,
      chimeMuted,
      missions,
      activeMissionId,
      setActiveMissionId: selectActiveMission,
      addMission,
      addMissionsBatch,
      sendTopicToMission,
      incrementMissionSession,
      deleteMission,
      clearCompletedMissions,
      toggleRunning,
      pauseTimer,
      skipCurrentPhase,
      switchPomodoroMode,
      applyCustomPomodoro,
      toggleChimeMute,
      ambientPlaying,
      ambientPreset,
      ambientVolume,
      toggleAmbientSound,
      changeAmbientPreset,
      setAmbientVolume,
    }),
    [
      pomoMode,
      pomoPhase,
      secondsLeft,
      isRunning,
      customStudyMins,
      customBreakMins,
      unlinkedCyclesToday,
      chimeMuted,
      missions,
      activeMissionId,
      selectActiveMission,
      addMission,
      addMissionsBatch,
      sendTopicToMission,
      incrementMissionSession,
      deleteMission,
      clearCompletedMissions,
      toggleRunning,
      pauseTimer,
      skipCurrentPhase,
      switchPomodoroMode,
      applyCustomPomodoro,
      toggleChimeMute,
      ambientPlaying,
      ambientPreset,
      ambientVolume,
      toggleAmbientSound,
      changeAmbientPreset,
      setAmbientVolume,
    ]
  );

  return (
    <PomodoroContext.Provider value={value}>
      {children}
    </PomodoroContext.Provider>
  );
}

export function usePomodoro() {
  const ctx = useContext(PomodoroContext);
  if (!ctx) {
    throw new Error("usePomodoro harus dipanggil di dalam PomodoroProvider");
  }
  return ctx;
}
