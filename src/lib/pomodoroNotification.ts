import type { PomodoroPhase } from "./pomodoro";

const POMODORO_NOTIF_TAG = "snaapy-pomodoro-live";

export function formatClockHHMM(timestampMs: number): string {
  const dt = new Date(timestampMs);
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function ensurePomodoroNotificationPermission(): Promise<boolean> {
  if (!isNotificationSupported()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const result = await Notification.requestPermission();
    return result === "granted";
  } catch {
    return false;
  }
}

async function dispatchSystemNotification(
  title: string,
  options: NotificationOptions & { vibrate?: number[]; renotify?: boolean }
): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== "granted") {
    return;
  }

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fallback ke Notification constructor jika SW belum siap
  }

  try {
    new Notification(title, options);
  } catch {
    // Beberapa browser mobile hanya mendukung via Service Worker
  }
}

/**
 * Menampilkan & memperbarui notifikasi sisa waktu di panel atas HP (diam-diam tiap menit):
 * "⏱️ Sisa 24 menit • [Misi]" + "Selesai pukul 08:50 • Tetap fokus!"
 */
export async function showPomodoroRunningNotification(params: {
  phase: PomodoroPhase;
  missionTitle?: string;
  targetEndAtMs: number;
  remainingSeconds?: number;
}): Promise<void> {
  const endClock = formatClockHHMM(params.targetEndAtMs);
  const isStudy = params.phase === "study";
  const label = params.missionTitle?.trim();
  const remSec =
    typeof params.remainingSeconds === "number"
      ? Math.max(0, params.remainingSeconds)
      : Math.max(0, Math.ceil((params.targetEndAtMs - Date.now()) / 1000));
  const minsLeft = Math.max(1, Math.ceil(remSec / 60));
  const remLabel = remSec < 60 ? "< 1 menit" : `${minsLeft} menit`;

  const title = isStudy
    ? label
      ? `⏱️ Sisa ${remLabel} • ${label}`
      : `⏱️ Sisa ${remLabel} • Fokus Snaapy`
    : `☕ Sisa ${remLabel} • Istirahat`;

  const body = isStudy
    ? `Selesai pukul ${endClock} • Tetap fokus, kamu pasti bisa!`
    : `Istirahat sampai pukul ${endClock} • Regangkan badan sebentar.`;

  await dispatchSystemNotification(title, {
    body,
    tag: POMODORO_NOTIF_TAG,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    silent: true,
    renotify: false,
    requireInteraction: false,
    data: { url: "/study" },
  });
}

/**
 * Menampilkan notifikasi bunyi & getar saat fase Fokus selesai atau 1 siklus penuh tuntas
 */
export async function showPomodoroCompleteNotification(params: {
  completedPhase: PomodoroPhase;
  missionTitle?: string;
  breakMins?: number;
  breakEndAtMs?: number;
}): Promise<void> {
  const label = params.missionTitle?.trim();

  if (params.completedPhase === "study") {
    const endClock = params.breakEndAtMs
      ? formatClockHHMM(params.breakEndAtMs)
      : "";
    await dispatchSystemNotification("☕ Fase Fokus Selesai!", {
      body: endClock
        ? `Waktunya istirahat ${params.breakMins ?? 5} menit (s/d ${endClock}).`
        : `Waktunya istirahat ${params.breakMins ?? 5} menit untuk menuntaskan 1 sesi.`,
      tag: POMODORO_NOTIF_TAG,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      renotify: true,
      silent: false,
      vibrate: [180, 90, 180],
      data: { url: "/study" },
    });
    return;
  }

  await dispatchSystemNotification("🎉 1 Sesi Pomodoro Tuntas!", {
    body: label
      ? `Misi "${label}" +1 sesi tercatat! Progres & streak sudah diperbarui.`
      : "1 siklus penuh selesai! Progres belajar & streak sudah tercatat.",
    tag: POMODORO_NOTIF_TAG,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    renotify: true,
    silent: false,
    vibrate: [200, 100, 200, 100, 250],
    data: { url: "/study" },
  });
}

/** Menutup notifikasi timer aktif di panel atas HP saat dijeda atau di-reset */
export async function clearPomodoroNotification(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const active = await reg.getNotifications({ tag: POMODORO_NOTIF_TAG });
    active.forEach((n) => n.close());
  } catch {
    // Abaikan
  }
}
