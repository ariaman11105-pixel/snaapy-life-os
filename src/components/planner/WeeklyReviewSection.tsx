"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ClipboardCheck,
  Star,
  Sparkles,
  AlertCircle,
  Compass,
  Save,
  Trash2,
  History,
  CheckCircle2,
  BookOpen,
  Wallet,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateID, formatDuration, formatMoney } from "@/lib/format";

interface WeeklyReviewSectionProps {
  weekStart: string;
}

const RATING_LABELS: Record<number, string> = {
  1: "Berat & perlu istirahat",
  2: "Kurang optimal",
  3: "Cukup stabil",
  4: "Produktif & terarah",
  5: "Luar biasa konsisten",
};

export function WeeklyReviewSection({ weekStart }: WeeklyReviewSectionProps) {
  const {
    weeklyReviews,
    studySessions,
    tasks,
    transactions,
    hideBalances,
    saveWeeklyReview,
    deleteWeeklyReview,
  } = useLifeOS();
  const { toast } = useToast();

  const weekStartKey = weekStart.slice(0, 10);

  const weeklyStats = useMemo(() => {
    const studyMinutes = studySessions
      .filter((s) => s.session_date.slice(0, 10) >= weekStartKey)
      .reduce((sum, s) => sum + s.duration_minutes, 0);

    const completedTasks = tasks.filter((t) => t.status === "done").length;

    const weeklyExpense = transactions
      .filter(
        (tx) =>
          tx.type === "expense" &&
          tx.transaction_date.slice(0, 10) >= weekStartKey
      )
      .reduce((sum, tx) => sum + tx.amount, 0);

    return {
      studyMinutes,
      completedTasks,
      totalTasks: tasks.length,
      weeklyExpense,
    };
  }, [studySessions, tasks, transactions, weekStartKey]);

  const currentReview = useMemo(
    () =>
      weeklyReviews.find(
        (r) => r.week_start_date.slice(0, 10) === weekStart.slice(0, 10)
      ) ?? null,
    [weeklyReviews, weekStart]
  );

  const [rating, setRating] = useState<number>(currentReview?.rating ?? 4);
  const [wins, setWins] = useState<string>(currentReview?.wins ?? "");
  const [blockers, setBlockers] = useState<string>(
    currentReview?.blockers ?? ""
  );
  const [nextFocus, setNextFocus] = useState<string>(
    currentReview?.next_focus ?? ""
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRating(currentReview?.rating ?? 4);
    setWins(currentReview?.wins ?? "");
    setBlockers(currentReview?.blockers ?? "");
    setNextFocus(currentReview?.next_focus ?? "");
  }, [
    currentReview?.id,
    currentReview?.rating,
    currentReview?.wins,
    currentReview?.blockers,
    currentReview?.next_focus,
  ]);

  const sortedReviews = useMemo(
    () =>
      [...weeklyReviews].sort((a, b) =>
        b.week_start_date.localeCompare(a.week_start_date)
      ),
    [weeklyReviews]
  );

  const hasContent = Boolean(
    wins.trim() || blockers.trim() || nextFocus.trim()
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hasContent) {
      toast("Isi minimal satu kolom refleksi sebelum menyimpan.", "error");
      return;
    }
    setSaving(true);
    const ok = await saveWeeklyReview({
      week_start_date: weekStart,
      wins,
      blockers,
      next_focus: nextFocus,
      rating,
    });
    setSaving(false);
    if (ok) {
      toast(
        currentReview
          ? "Evaluasi mingguan diperbarui."
          : "Evaluasi mingguan tersimpan.",
        "success"
      );
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Form Evaluasi Minggu Ini */}
      <section className="lg:col-span-7 night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-[28px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
              <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                <ClipboardCheck className="h-4 w-4" />
              </span>
              Refleksi Minggu Ini
            </h2>
            <p className="text-[11px] text-stone-400 mt-1 tabular-nums">
              Periode mulai {formatDateID(weekStart)} ({weekStart})
            </p>
          </div>
          <span
            className={`self-start sm:self-auto rounded-full px-2.5 py-1 text-[10px] font-semibold border flex items-center gap-1 ${
              currentReview
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                : "bg-white/[0.06] border-white/15 text-stone-300"
            }`}
          >
            {currentReview && <CheckCircle2 className="h-3 w-3" />}
            {currentReview ? "Tersimpan" : "Belum diisi"}
          </span>
        </div>

        {/* Auto-Ringkasan Data Minggu Ini */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-black/30 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] text-stone-400">Belajar Minggu Ini</p>
              <p className="text-xs font-bold text-amber-100 tabular-nums truncate">
                {formatDuration(weeklyStats.studyMinutes)}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/30 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] text-stone-400">Tugas Selesai</p>
              <p className="text-xs font-bold text-amber-100 tabular-nums truncate">
                {weeklyStats.completedTasks} / {weeklyStats.totalTasks}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/30 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-300 flex items-center justify-center shrink-0">
              <Wallet className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] text-stone-400">Pengeluaran Minggu Ini</p>
              <p className="text-xs font-bold text-amber-100 tabular-nums truncate">
                {formatMoney(weeklyStats.weeklyExpense, hideBalances)}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Rating 1-5 */}
          <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-amber-100">
                Skor Mingguan
              </span>
              <span className="text-[11px] font-medium text-[#F59E0B] tabular-nums">
                {rating}/5 • {RATING_LABELS[rating]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= rating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Beri nilai ${star} dari 5`}
                    className={`h-10 w-10 rounded-full border flex items-center justify-center transition-all duration-150 active:scale-[0.92] ${
                      active
                        ? "bg-amber-500/20 border-[#F59E0B]/55 text-[#F59E0B] shadow-[0_0_14px_-3px_rgba(245,158,11,0.5)]"
                        : "bg-white/[0.04] border-white/10 text-stone-500 hover:text-amber-300 hover:border-white/20"
                    }`}
                  >
                    <Star
                      className={`h-4 w-4 ${active ? "fill-[#F59E0B]" : ""}`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wins */}
          <div className="space-y-1.5">
            <label
              htmlFor="weekly-wins"
              className="text-xs font-semibold text-amber-100 flex items-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
              Pencapaian &amp; Hal Baik (Wins)
            </label>
            <textarea
              id="weekly-wins"
              rows={3}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="Apa hal yang berhasil dicapai, dipelajari, atau patut disyukuri minggu ini?"
              className="w-full rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] resize-y"
            />
          </div>

          {/* Blockers */}
          <div className="space-y-1.5">
            <label
              htmlFor="weekly-blockers"
              className="text-xs font-semibold text-amber-100 flex items-center gap-1.5"
            >
              <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
              Kendala &amp; Evaluasi (Blockers)
            </label>
            <textarea
              id="weekly-blockers"
              rows={2}
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Apa yang sempat menghambat fokus, jadwal, atau konsistensimu?"
              className="w-full rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] resize-y"
            />
          </div>

          {/* Next Focus */}
          <div className="space-y-1.5">
            <label
              htmlFor="weekly-next-focus"
              className="text-xs font-semibold text-amber-100 flex items-center gap-1.5"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-400" />
              Fokus Utama Minggu Depan
            </label>
            <textarea
              id="weekly-next-focus"
              rows={2}
              value={nextFocus}
              onChange={(e) => setNextFocus(e.target.value)}
              placeholder="Tulis 1–2 langkah perbaikan atau prioritas utama minggu depan..."
              className="w-full rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] resize-y"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving || !hasContent}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
            >
              <Save className="h-3.5 w-3.5 stroke-[2.3]" />
              {saving
                ? "Menyimpan..."
                : currentReview
                  ? "Perbarui Evaluasi"
                  : "Simpan Evaluasi"}
            </button>
          </div>
        </form>
      </section>

      {/* Riwayat Evaluasi Mingguan */}
      <section className="lg:col-span-5 night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-[28px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
              <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                <History className="h-4 w-4" />
              </span>
              Arsip Refleksi
            </h2>
            <p className="text-[11px] text-stone-400 mt-1 tabular-nums">
              {sortedReviews.length} catatan evaluasi tersimpan
            </p>
          </div>
        </div>

        {sortedReviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-10 flex flex-col items-center justify-center text-center gap-2">
            <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
              <ClipboardCheck className="h-5 w-5" strokeWidth={1.5} />
            </span>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-stone-300">
                Belum ada arsip evaluasi
              </p>
              <p className="text-[11px] text-stone-400 max-w-[230px] leading-relaxed">
                Luangkan 3 menit di akhir pekan untuk mencatat progres &amp; arah minggu depan.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {sortedReviews.map((review) => {
              const isCurrent =
                review.week_start_date.slice(0, 10) === weekStart.slice(0, 10);
              const score = review.rating ?? 0;
              return (
                <article
                  key={review.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 group transition-colors duration-200 ${
                    isCurrent
                      ? "bg-amber-500/10 border-[#F59E0B]/35"
                      : "bg-white/[0.04] border-white/10 hover:border-amber-400/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-amber-50 tabular-nums">
                        {formatDateID(review.week_start_date)}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase tracking-wider">
                          Minggu Ini
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {score > 0 && (
                        <span className="rounded-lg bg-black/35 border border-amber-400/25 px-2 py-0.5 text-[10px] font-bold text-[#F59E0B] flex items-center gap-1 tabular-nums">
                          <Star className="h-3 w-3 fill-[#F59E0B]" />
                          {score}/5
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          deleteWeeklyReview(review.id);
                          toast("Evaluasi mingguan dihapus.", "info");
                        }}
                        aria-label="Hapus evaluasi mingguan"
                        className="p-1 text-stone-400 hover:text-rose-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-colors duration-150"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs leading-relaxed">
                    {review.wins && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
                          Wins
                        </p>
                        <p className="text-stone-200 whitespace-pre-line mt-0.5">
                          {review.wins}
                        </p>
                      </div>
                    )}
                    {review.blockers && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-300/90">
                          Kendala
                        </p>
                        <p className="text-stone-300 whitespace-pre-line mt-0.5">
                          {review.blockers}
                        </p>
                      </div>
                    )}
                    {review.next_focus && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/90">
                          Fokus Berikutnya
                        </p>
                        <p className="text-stone-200 whitespace-pre-line mt-0.5">
                          {review.next_focus}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
