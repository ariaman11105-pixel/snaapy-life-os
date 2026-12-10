import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  escapeTelegramHtml,
  getLocalDateAndHour,
  getTimezoneShortLabel,
  isValidTelegramChatId,
  normalizeTimezone,
  sendTelegramMessage,
} from "@/lib/telegram";
import { formatHourSlot } from "@/lib/planner";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Notifikasi Telegram aktif saat mode Cloud Supabase." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Koneksi Supabase tidak tersedia." },
      { status: 500 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  let body: { chatId?: string; timezone?: string } = {};
  try {
    body = (await request.json()) as { chatId?: string; timezone?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload permintaan tidak valid." },
      { status: 400 }
    );
  }

  const chatId = (body.chatId ?? "").trim();
  if (!isValidTelegramChatId(chatId)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Masukkan Telegram Chat ID berupa angka yang valid (cth. 123456789).",
      },
      { status: 400 }
    );
  }

  const tz = normalizeTimezone(body.timezone);
  const { hour } = getLocalDateAndHour(tz);
  const tzLabel = getTimezoneShortLabel(tz);
  const displayName =
    typeof user.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : "Pampam";

  const message = [
    `✅ <b>Notifikasi Snaapy Terhubung!</b>`,
    ``,
    `Hai <b>${escapeTelegramHtml(displayName)}</b>, pengingat jadwal HP-mu sudah aktif.`,
    `Zona waktu: <b>${tzLabel}</b> (sekarang sekitar ${formatHourSlot(hour)} ${tzLabel}).`,
    ``,
    `Setiap kali ada jadwal di <b>Time-Blocking (04:00–23:00)</b> atau ringkasan pagi <b>07:00</b>, Snaapy akan otomatis mengirim pengingat ke sini.`,
  ].join("\n");

  const result = await sendTelegramMessage(chatId, message);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          result.error ||
          "Gagal mengirim pesan tes. Pastikan kamu sudah menekan Start di Bot Telegram Snaapy.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
