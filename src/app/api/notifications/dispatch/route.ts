import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { TimeBlockItem } from "@/lib/planner";
import {
  buildScheduleReminderMessage,
  getLocalDateAndHour,
  isValidTelegramChatId,
  normalizeTimezone,
  sendTelegramMessage,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

interface UserPrefRow {
  user_id: string;
  telegram_chat_id: string | null;
  telegram_notifications_enabled: boolean;
  timezone: string | null;
  last_notified_slot: string | null;
  time_blocks: Record<string, TimeBlockItem[]> | null;
}

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.KEEP_ALIVE_SECRET;
  if (!secret) return false;

  const headerSecret = request.headers.get("x-keep-alive-secret");
  const authHeader = request.headers.get("authorization");
  const bearerSecret = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  return headerSecret === secret || bearerSecret === secret;
}

async function handleDispatch(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        ok: false,
        error: "SUPABASE_SERVICE_ROLE_KEY belum diatur di environment server.",
      },
      { status: 500 }
    );
  }

  if (!botToken) {
    return NextResponse.json(
      { ok: false, error: "TELEGRAM_BOT_TOKEN belum diatur di environment server." },
      { status: 500 }
    );
  }

  const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: rows, error } = await adminSupabase
    .from("user_preferences")
    .select(
      "user_id, telegram_chat_id, telegram_notifications_enabled, timezone, last_notified_slot, time_blocks"
    )
    .eq("telegram_notifications_enabled", true)
    .not("telegram_chat_id", "is", null);

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Gagal membaca preferensi notifikasi pengguna." },
      { status: 500 }
    );
  }

  const now = new Date();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    request.nextUrl.origin ||
    "https://snaapy-life-os.vercel.app";

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of (rows ?? []) as UserPrefRow[]) {
    checked += 1;
    if (!isValidTelegramChatId(row.telegram_chat_id)) {
      skipped += 1;
      continue;
    }

    const tz = normalizeTimezone(row.timezone);
    const { dateISO, hour } = getLocalDateAndHour(tz, now);
    const slotKey = `${dateISO}-${String(hour).padStart(2, "0")}`;

    if (row.last_notified_slot === slotKey) {
      skipped += 1;
      continue;
    }

    const todayBlocks = Array.isArray(row.time_blocks?.[dateISO])
      ? row.time_blocks![dateISO]
      : [];
    const matchingBlocks = todayBlocks.filter(
      (b) => b.hour === hour && !b.completed
    );

    let top3Titles: string[] = [];
    if (hour === 7) {
      const { data: taskRows } = await adminSupabase
        .from("tasks")
        .select("title")
        .eq("user_id", row.user_id)
        .eq("is_weekly_goal", false)
        .eq("status", "todo")
        .limit(3);
      top3Titles = (taskRows ?? []).map((t) => String(t.title || ""));
    }

    const text = buildScheduleReminderMessage({
      hour,
      timeZone: tz,
      blocks: matchingBlocks,
      top3Titles,
      appUrl,
    });

    if (!text) {
      skipped += 1;
      continue;
    }

    const sendRes = await sendTelegramMessage(
      row.telegram_chat_id,
      text,
      botToken
    );

    if (sendRes.ok) {
      sent += 1;
      await adminSupabase
        .from("user_preferences")
        .update({ last_notified_slot: slotKey })
        .eq("user_id", row.user_id);
    } else {
      failed += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    checked,
    sent,
    skipped,
    failed,
    timestamp: now.toISOString(),
  });
}

export async function GET(request: NextRequest) {
  return handleDispatch(request);
}

export async function POST(request: NextRequest) {
  return handleDispatch(request);
}
