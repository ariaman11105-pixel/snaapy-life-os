import { NextResponse, type NextRequest } from "next/server";
import { escapeTelegramHtml, sendTelegramMessage } from "@/lib/telegram";

export const dynamic = "force-dynamic";

interface TelegramWebhookUpdate {
  message?: {
    text?: string;
    chat?: {
      id?: number | string;
      first_name?: string;
    };
  };
}

export async function POST(request: NextRequest) {
  const configuredSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (configuredSecret) {
    const incoming = request.headers.get("x-telegram-bot-api-secret-token");
    if (incoming !== configuredSecret) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
  }

  let update: TelegramWebhookUpdate = {};
  try {
    update = (await request.json()) as TelegramWebhookUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const chatId = update.message?.chat?.id;
  const text = (update.message?.text ?? "").trim();
  const firstName = update.message?.chat?.first_name?.trim() || "Teman Snaapy";

  if (chatId !== undefined && chatId !== null) {
    const idStr = String(chatId);
    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL || "https://snaapy-life-os.vercel.app"
    ).replace(/\/+$/, "");

    if (text.startsWith("/start") || text.toLowerCase().includes("id")) {
      const reply = [
        `✨ <b>Selamat datang di Bot Pengingat Snaapy, ${escapeTelegramHtml(firstName)}!</b>`,
        ``,
        `Telegram Chat ID kamu adalah:`,
        `<code>${escapeTelegramHtml(idStr)}</code>`,
        ``,
        `<b>Cara mengaktifkan notifikasi jadwal HP:</b>`,
        `1. Salin angka Chat ID di atas (ketuk angkanya).`,
        `2. Buka <a href="${appUrl}/settings">Profil &amp; Pengaturan Snaapy</a>.`,
        `3. Tempel di bagian <b>Notifikasi Jadwal (Telegram HP)</b>, nyalakan tombol aktif, lalu klik <b>Simpan</b> &amp; <b>Kirim Tes</b>!`,
      ].join("\n");

      await sendTelegramMessage(idStr, reply);
    }
  }

  return NextResponse.json({ ok: true });
}
