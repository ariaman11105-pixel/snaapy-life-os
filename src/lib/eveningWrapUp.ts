export interface EveningWrapUpMetrics {
  completedMissions: number;
  totalMissions: number;
  todayStudyMinutes: number;
  spentToday: number;
  dailySafeLimit: number;
  dailyFocusScore: number;
}

/**
 * Mengembalikan true pada jendela malam (20:00 – 03:59) saat kartu "Tutup Hari"
 * otomatis terbuka untuk merangkum hari dan membersihkan misi selesai.
 */
export function isEveningWrapUpWindow(hour: number): boolean {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return normalized >= 20 || normalized < 4;
}

export function getEveningClosingMessage(
  metrics: EveningWrapUpMetrics
): { headline: string; subtext: string } {
  const allMissionsDone =
    metrics.totalMissions > 0 &&
    metrics.completedMissions >= metrics.totalMissions;
  const spendingSafe =
    metrics.dailySafeLimit <= 0 || metrics.spentToday <= metrics.dailySafeLimit;

  if (allMissionsDone && spendingSafe) {
    return {
      headline: "Hari yang tuntas & terkendali",
      subtext:
        "Semua misi selesai dan pengeluaran aman — waktunya istirahat dengan tenang.",
    };
  }
  if (allMissionsDone) {
    return {
      headline: "Semua misi hari ini beres!",
      subtext:
        "Fokusmu luar biasa. Besok tinggal jaga ritme pengeluaran biar makin seimbang.",
    };
  }
  if (metrics.dailyFocusScore >= 60 || metrics.todayStudyMinutes >= 25) {
    return {
      headline: "Progres hari ini patut diapresiasi",
      subtext:
        "Langkah kecil yang konsisten jauh lebih kuat dari sempurna. Istirahat cukup untuk besok.",
    };
  }
  return {
    headline: "Tutup hari dengan ringan",
    subtext:
      "Hari baru selalu membawa energi baru. Siapkan prioritas singkat untuk besok lalu istirahat.",
  };
}
