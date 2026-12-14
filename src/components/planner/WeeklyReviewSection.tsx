"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookHeart,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { isMonthlySavingsCategory } from "@/lib/finance";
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
    financeCategories,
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

    // Hanya hitung tugas yang masuk minggu aktif (bukan tugas lama dari minggu-minggu lalu)
    const thisWeekTasks = tasks.filter((t) => {
      if (t.is_weekly_goal) {
        return !t.week_start_date || t.week_start_date.slice(0, 10) >= weekStartKey;
      }
      const dueKey = t.due_date?.slice(0, 10);
      const doneKey = t.completed_at?.slice(0, 10);
      return (
        !dueKey ||
        dueKey >= weekStartKey ||
        (Boolean(doneKey) && (doneKey as string) >= weekStartKey)
      );
    });
    const completedTasks = thisWeekTasks.filter((t) => t.status === "done").length;

    // Kecualikan setoran Tabungan Bulanan dari pengeluaran minggu ini (konsisten dengan tab Keuangan!)
    const savingsCatIds = new Set(
      financeCategories
        .filter((c) => isMonthlySavingsCategory(c.name))
        .map((c) => c.id)
    );

    const weeklyExpense = transactions
      .filter(
        (tx) =>
          tx.type === "expense" &&
          tx.transaction_date.slice(0, 10) >= weekStartKey &&
          (!tx.category_id || !savingsCatIds.has(tx.category_id))
      )
      .reduce((sum, tx) => sum + tx.amount, 0);

    return {
      studyMinutes,
      completedTasks,
      totalTasks: thisWeekTasks.length,
      weeklyExpense,
    };
  }, [studySessions, tasks, transactions, financeCategories, weekStartKey]);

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
      {/* Left: Featherlight Zen Reflection Diary */}
      <section className="lg:col-span-7 relative overflow-hidden rounded-tl-[12px] rounded-bl-[12px] rounded-tr-[28px] rounded-br-[28px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 pl-5 sm:pl-6 space-y-4">
        {/* Soft Champagne Diary Spine */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-200 via-[#F59E0B] to-amber-600/70 shadow-[0_0_12px_rgba(245,158,11,0.5)]"
        />

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
              <BookHeart className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">
                Jurnal Mingguan
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-tight truncate">
                Refleksi Minggu Ini
              </h2>
              <p className="text-[11.5px] text-stone-300/80 tabular-nums">
                Mulai {formatDateID(weekStart)}
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold border inline-flex items-center gap-1 shrink-0 ${
              currentReview
                ? "bg-emerald-500/18 border-emerald-300/40 text-emerald-200"
                : "bg-black/35 border-white/14 text-stone-200"
            }`}
          >
            {currentReview && <CheckCircle2 className="h-3.5 w-3.5" />}
            {currentReview ? "Tersimpan" : "Belum diisi"}
          </span>
        </div>

        {/* Clean 3-Column Auto-Summary Hairline Strip */}
        <div className="grid grid-cols-3 divide-x divide-white/10 rounded-[18px] bg-black/30 border border-white/10 py-2.5 px-1 text-center">
          <div className="px-1.5 min-w-0">
            <p className="text-[10.5px] text-stone-300/80">Belajar</p>
            <p className="text-xs sm:text-sm font-bold text-amber-200 tabular-nums mt-0.5 truncate">
              {formatDuration(weeklyStats.studyMinutes)}
            </p>
          </div>
          <div className="px-1.5 min-w-0">
            <p className="text-[10.5px] text-stone-300/80">Tugas</p>
            <p className="text-xs sm:text-sm font-bold text-emerald-300 tabular-nums mt-0.5 truncate">
              {weeklyStats.completedTasks}/{weeklyStats.totalTasks}
            </p>
          </div>
          <div className="px-1.5 min-w-0">
            <p className="text-[10.5px] text-stone-300/80">Keluar</p>
            <p className="text-xs sm:text-sm font-bold text-rose-300 tabular-nums mt-0.5 truncate">
              {formatMoney(weeklyStats.weeklyExpense, hideBalances)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Star Rating Orbs */}
          <div className="rounded-[20px] bg-black/30 border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-white">
                Skor Minggu Ini
              </span>
              <span className="text-[12px] font-semibold text-amber-200 tabular-nums">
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
                    className={`h-10 w-10 rounded-full border flex items-center justify-center transition-all active:scale-[0.92] ${
                      active
                        ? "bg-amber-500/22 border-amber-300/60 text-[#F59E0B] shadow-[0_0_14px_-3px_rgba(245,158,11,0.55)]"
                        : "bg-black/35 border-white/12 text-stone-400 hover:text-amber-300"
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
              className="w-full rounded-[20px] bg-black/32 border border-white/14 px-3.5 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B] resize-y"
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
              className="w-full rounded-[20px] bg-black/32 border border-white/14 px-3.5 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B] resize-y"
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
              className="w-full rounded-[20px] bg-black/32 border border-white/14 px-3.5 py-2.5 text-sm text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B] resize-y"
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

      {/* Right: Featherlight Zen Book-Spine Reflection Archive */}
      <section className="lg:col-span-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">
                Arsip Jurnal
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] leading-tight truncate">
                Arsip Refleksi
              </h2>
            </div>
          </div>
          <span className="rounded-full bg-black/40 border border-white/14 px-3 py-0.5 text-[11.5px] font-semibold text-stone-200 tabular-nums shrink-0">
            {sortedReviews.length} catatan
          </span>
        </div>

        {sortedReviews.length === 0 ? (
          <div className="rounded-[26px] border border-dashed border-amber-200/25 bg-black/25 px-5 py-9 flex flex-col items-center justify-center text-center gap-1.5">
            <p className="text-sm font-semibold text-white">
              Belum ada arsip refleksi
            </p>
            <p className="text-[12.5px] text-stone-300/80 max-w-[240px] leading-relaxed">
              Luangkan 3 menit di akhir pekan untuk mencatat progres &amp; arah minggu depan.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
            {sortedReviews.map((review) => {
              const isCurrent =
                review.week_start_date.slice(0, 10) === weekStart.slice(0, 10);
              const score = review.rating ?? 0;
              return (
                <article
                  key={review.id}
                  className={`relative overflow-hidden rounded-tl-[10px] rounded-bl-[10px] rounded-tr-[24px] rounded-br-[24px] bg-black/28 border shadow-[0_14px_34px_-18px_rgba(0,0,0,0.8)] p-4 pl-5 space-y-2 ${
                    isCurrent ? "border-amber-300/45" : "border-white/14"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 w-1.5 ${
                      isCurrent ? "bg-[#F59E0B]" : "bg-amber-200/35"
                    }`}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white tabular-nums">
                        {formatDateID(review.week_start_date)}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-amber-500/20 border border-amber-300/45 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase tracking-wider">
                          Minggu Ini
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {score > 0 && (
                        <span className="rounded-full bg-black/35 border border-amber-300/35 px-2 py-0.5 text-[11px] font-bold text-[#F59E0B] inline-flex items-center gap-1 tabular-nums">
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
                        className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs leading-relaxed">
                    {review.wins && (
                      <div>
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300/90">
                          Wins
                        </p>
                        <p className="text-stone-100 whitespace-pre-line mt-0.5">
                          {review.wins}
                        </p>
                      </div>
                    )}
                    {review.blockers && (
                      <div>
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-rose-300/90">
                          Kendala
                        </p>
                        <p className="text-stone-200 whitespace-pre-line mt-0.5">
                          {review.blockers}
                        </p>
                      </div>
                    )}
                    {review.next_focus && (
                      <div>
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-300/90">
                          Fokus Berikutnya
                        </p>
                        <p className="text-stone-100 whitespace-pre-line mt-0.5">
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
