import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAllowedUserEmail } from "@/lib/supabase/config";
import {
  buildFullJSONBackup,
  buildStudySessionsCSV,
  buildTasksCSV,
  buildTransactionsCSV,
} from "@/lib/export";
import { getTodayISO } from "@/lib/format";
import type { LifeOSDataBundle } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi. Gunakan tombol Export lokal di halaman Pengaturan." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedUserEmail(user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = request.nextUrl.searchParams.get("format") ?? "json";
  const moduleName = request.nextUrl.searchParams.get("module") ?? "transactions";
  const today = getTodayISO();

  const [
    subjectsRes,
    topicsRes,
    sessionsRes,
    reviewsRes,
    walletsRes,
    categoriesRes,
    transactionsRes,
    tasksRes,
    routinesRes,
    routineLogsRes,
  ] = await Promise.all([
    supabase.from("study_subjects").select("*").order("created_at", { ascending: false }),
    supabase.from("study_topics").select("*").order("sort_order", { ascending: true }),
    supabase.from("study_sessions").select("*").order("session_date", { ascending: false }),
    supabase.from("weekly_reviews").select("*").order("week_start_date", { ascending: false }),
    supabase.from("wallets").select("*").order("created_at", { ascending: true }),
    supabase.from("finance_categories").select("*").order("name", { ascending: true }),
    supabase.from("transactions").select("*").order("transaction_date", { ascending: false }),
    supabase.from("tasks").select("*").order("created_at", { ascending: false }),
    supabase.from("routines").select("*").order("created_at", { ascending: true }),
    supabase.from("routine_logs").select("*").order("log_date", { ascending: false }),
  ]);

  const bundle: LifeOSDataBundle = {
    version: "1.0.0",
    exportedAt: new Date().toISOString(),
    mode: "supabase",
    studySubjects: subjectsRes.data ?? [],
    studyTopics: topicsRes.data ?? [],
    studySessions: sessionsRes.data ?? [],
    weeklyReviews: reviewsRes.data ?? [],
    wallets: walletsRes.data ?? [],
    financeCategories: categoriesRes.data ?? [],
    transactions: transactionsRes.data ?? [],
    tasks: tasksRes.data ?? [],
    routines: routinesRes.data ?? [],
    routineLogs: routineLogsRes.data ?? [],
  };

  if (format === "csv") {
    let csv = "";
    let filename = `life-os-${moduleName}-${today}.csv`;

    if (moduleName === "study") {
      csv = buildStudySessionsCSV(bundle.studySessions, bundle.studySubjects);
    } else if (moduleName === "tasks") {
      csv = buildTasksCSV(bundle.tasks);
    } else {
      csv = buildTransactionsCSV(
        bundle.transactions,
        bundle.wallets,
        bundle.financeCategories
      );
      filename = `life-os-transaksi-${today}.csv`;
    }

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const jsonContent = buildFullJSONBackup(bundle);
  return new NextResponse(jsonContent, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="life-os-backup-${today}.json"`,
    },
  });
}
