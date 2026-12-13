"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Compass,
  Sparkles,
  Star,
  Trash2,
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Sculptural Reflection Journal Pod */}
      <section className="lg:col-span-7 night-glass-card rounded-[34px] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
              Weekly Journal
            </p>
            <h2 className="font-display text-xl font-bold text-amber-50 mt-0.5">
              Refleksi Minggu Ini
            </h2>
            <p className="text-[12.5px] text-stone-400 mt-0.5 tabular-nums">
              Mulai {formatDateID(weekStart)}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-[12px] font-semibold border inline-flex items-center gap-1 shrink-0 ${
              currentReview
                ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
                : "bg-white/[0.05] border-white/15 text-stone-300"
            }`}
          >
            {currentReview && <CheckCircle2 className="h-3.5 w-3.5" />}
            {currentReview ? "Tersimpan" : "Belum diisi"}
          </span>
        </div>

        {/* Clean 3-Column Auto-Summary Hairline Strip */}
        <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-[22px] bg-black/35 border border-white/[0.08] py-3 px-1 text-center">
          <div className="px-1.5 min-w-0">
            <p className="text-[11px] text-stone-400">Belajar</p>
            <p className="text-xs sm:text-sm font-bold text-amber-200 tabular-nums mt-0.5 truncate">
              {formatDuration(weeklyStats.studyMinutes)}
            </p>
          </div>
          <div className="px-1.5 min-w-0">
            <p className="text-[11px] text-stone-400">Tugas</p>
            <p className="text-xs sm:text-sm font-bold text-emerald-300 tabular-nums mt-0.5 truncate">
              {weeklyStats.completedTasks}/{weeklyStats.totalTasks}
            </p>
          </div>
          <div className="px-1.5 min-w-0">
            <p className="text-[11px] text-stone-400">Keluar</p>
            <p className="text-xs sm:text-sm font-bold text-rose-300 tabular-nums mt-0.5 truncate">
              {formatMoney(weeklyStats.weeklyExpense, hideBalances)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Star Rating Orbs */}
          <div className="rounded-[24px] bg-black/35 border border-white/[0.08] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-amber-100">
                Skor Minggu Ini
              </span>
              <span className="text-[12.5px] font-semibold text-[#F59E0B] tabular-nums">
                {rating}/5 • {RATING_LABELS[rating]}
              </span>
            </div>
            <div className="flex items-center justify-between sm:justify-start sm:gap-2.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= rating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Beri nilai ${star} dari 5`}
                    className={`h-11 w-11 rounded-full border flex items-center justify-center transition-all active:scale-[0.92] ${
                      active
                        ? "bg-amber-500/20 border-[#F59E0B]/60 text-[#F59E0B] shadow-[0_0_14px_-3px_rgba(245,158,11,0.5)]"
                        : "bg-white/[0.04] border-white/10 text-stone-500 hover:text-amber-300"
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
              className="w-full rounded-[22px] bg-black/35 border border-white/15 px-4 py-3 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="weekly-blockers"
              className="text-xs font-semibold text-amber-100 flex items-center gap-1.5"
            >
              <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
              Kendala &amp; Evaluasi
            </label>
            <textarea
              id="weekly-blockers"
              rows={2}
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Apa yang sempat menghambat fokus atau konsistensimu?"
              className="w-full rounded-[22px] bg-black/35 border border-white/15 px-4 py-3 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] resize-y"
            />
          </div>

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
              className="w-full rounded-[22px] bg-black/35 border border-white/15 px-4 py-3 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] resize-y"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !hasContent}
            className="w-full sm:w-auto rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 disabled:opacity-45 px-6 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_6px_20px_-6px_rgba(245,158,11,0.6)] transition-all active:scale-[0.97]"
          >
            <Check className="h-4 w-4 stroke-[2.5]" />
            <span>
              {saving
                ? "Menyimpan..."
                : currentReview
                  ? "Perbarui Evaluasi"
                  : "Simpan Evaluasi"}
            </span>
          </button>
        </form>
      </section>

      {/* Right: Open Editorial Book-Spine Reflection Archive */}
      <section className="lg:col-span-5 space-y-4">
        <div className="flex items-end justify-between gap-2 px-1">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
              Journal Archive
            </p>
            <h2 className="font-display text-xl font-bold text-amber-50 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)] mt-0.5">
              Arsip Refleksi
            </h2>
          </div>
          <span className="rounded-full bg-black/45 border border-white/12 px-3 py-1 text-[12px] font-semibold text-stone-300 tabular-nums">
            {sortedReviews.length} catatan
          </span>
        </div>

        {sortedReviews.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-amber-200/20 bg-black/30 px-5 py-10 flex flex-col items-center justify-center text-center gap-2">
            <p className="text-sm font-semibold text-amber-100">
              Belum ada arsip refleksi
            </p>
            <p className="text-[13px] text-stone-300/80 max-w-[240px] leading-relaxed">
              Luangkan 3 menit di akhir pekan untuk mencatat progres &amp; arah minggu depan.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
            {sortedReviews.map((review) => {
              const isCurrent =
                review.week_start_date.slice(0, 10) === weekStart.slice(0, 10);
              const score = review.rating ?? 0;
              return (
                <article
                  key={review.id}
                  className={`relative overflow-hidden night-glass-card rounded-tl-[10px] rounded-bl-[10px] rounded-tr-[26px] rounded-br-[26px] p-4 pl-5 space-y-2.5 ${
                    isCurrent ? "border-amber-300/45" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 w-1.5 ${
                      isCurrent ? "bg-[#F59E0B]" : "bg-amber-200/30"
                    }`}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-amber-50 tabular-nums">
                        {formatDateID(review.week_start_date)}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/40 px-2 py-0.5 text-[10.5px] font-bold text-amber-200 uppercase tracking-wider">
                          Minggu Ini
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {score > 0 && (
                        <span className="rounded-full bg-black/40 border border-amber-400/30 px-2.5 py-0.5 text-[11.5px] font-bold text-[#F59E0B] inline-flex items-center gap-1 tabular-nums">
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
                        className="h-7 w-7 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs leading-relaxed">
                    {review.wins && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
                          Wins
                        </p>
                        <p className="text-stone-200 whitespace-pre-line mt-0.5">
                          {review.wins}
                        </p>
                      </div>
                    )}
                    {review.blockers && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300/90">
                          Kendala
                        </p>
                        <p className="text-stone-300 whitespace-pre-line mt-0.5">
                          {review.blockers}
                        </p>
                      </div>
                    )}
                    {review.next_focus && (
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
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
