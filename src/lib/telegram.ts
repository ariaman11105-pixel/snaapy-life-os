import { formatHourSlot, type TimeBlockItem } from "@/lib/planner";

export const SUPPORTED_TIMEZONES = [
  { value: "Asia/Jakarta", label: "WIB (Jakarta / Jawa / Sumatra)" },
  { value: "Asia/Makassar", label: "WITA (Bali / Kalimantan / Sulawesi)" },
  { value: "Asia/Jayapura", label: "WIT (Maluku / Papua)" },
] as const;

export type SupportedTimezone = (typeof SUPPORTED_TIMEZONES)[number]["value"];

export function isValidTelegramChatId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  return /^-?\d{5,20}$/.test(value.trim());
}

export function normalizeTimezone(tz: unknown): SupportedTimezone {
  if (
    tz === "Asia/Jakarta" ||
    tz === "Asia/Makassar" ||
    tz === "Asia/Jayapura"
  ) {
    return tz;
  }
  return "Asia/Jakarta";
}

export function getTimezoneShortLabel(tz: string): string {
  if (tz === "Asia/Makassar") return "WITA";
  if (tz === "Asia/Jayapura") return "WIT";
  return "WIB";
}

/** Returns local YYYY-MM-DD and integer hour (0..23) in the user's IANA timezone */
export function getLocalDateAndHour(
  timeZone: string,
  now: Date = new Date()
): { dateISO: string; hour: number; minute: number } {
  const safeTz = normalizeTimezone(timeZone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const rawHour = Number.parseInt(get("hour"), 10);
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 0;
  const minute = Number.parseInt(get("minute"), 10) || 0;

  return {
    dateISO: `${year}-${month}-${day}`,
    hour,
    minute,
  };
}

/** Escapes special HTML characters for Telegram HTML parse_mode */
export function escapeTelegramHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Builds a clean Telegram reminder message for scheduled Time-Blocks (and optional morning tasks) */
export function buildScheduleReminderMessage(params: {
  hour: number;
  timeZone: string;
  blocks: TimeBlockItem[];
  top3Titles?: string[];
  appUrl?: string;
}): string | null {
  const pendingBlocks = params.blocks.filter((b) => !b.completed);
  const pendingTop3 = (params.top3Titles ?? []).filter((t) => t.trim().length > 0);
  const isMorningBriefing = params.hour === 7 && pendingTop3.length > 0;

  if (pendingBlocks.length === 0 && !isMorningBriefing) {
    return null;
  }

  const tzLabel = getTimezoneShortLabel(params.timeZone);
  const hourLabel = formatHourSlot(params.hour);
  const lines: string[] = [];

  if (pendingBlocks.length > 0) {
    lines.push(
      `⏰ <b>Pengingat Jadwal Snaapy (${hourLabel} ${tzLabel})</b>`,
      ""
    );
    for (const block of pendingBlocks) {
      const emoji = block.category === "study" ? "📚" : "☕";
      const catLabel = block.category === "study" ? "Belajar" : "Pribadi";
      lines.push(
        `${emoji} <b>${catLabel}:</b> ${escapeTelegramHtml(block.title)}`
      );
    }
  } else {
    lines.push(`☀️ <b>Ringkasan Pagi Snaapy (${hourLabel} ${tzLabel})</b>`);
  }

  if (isMorningBriefing) {
    lines.push("", "🎯 <b>Prioritas Utama Hari Ini:</b>");
    pendingTop3.slice(0, 3).forEach((title, idx) => {
      lines.push(`${idx + 1}. ${escapeTelegramHtml(title)}`);
    });
  }

  const cleanUrl = (params.appUrl || "https://snaapy-life-os.vercel.app").replace(
    /\/+$/,
    ""
  );
  lines.push("", `👉 <a href="${cleanUrl}/planner">Buka Planner Snaapy</a>`);

  return lines.join("\n");
}

/** Sends a Telegram Bot API HTML message */
export async function sendTelegramMessage(
  chatId: string,
  htmlText: string,
  botToken: string | undefined = process.env.TELEGRAM_BOT_TOKEN
): Promise<{ ok: boolean; error?: string }> {
  if (!botToken) {
    return {
      ok: false,
      error: "TELEGRAM_BOT_TOKEN belum diatur di environment server.",
    };
  }
  if (!isValidTelegramChatId(chatId)) {
    return {
      ok: false,
      error: "Format Telegram Chat ID tidak valid (harus berupa angka).",
    };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text: htmlText,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      }
    );

    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as {
        description?: string;
      };
      return {
        ok: false,
        error:
          payload.description ||
          `Gagal mengirim pesan Telegram (HTTP ${res.status}).`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Tidak dapat menghubungi server Telegram. Coba lagi.",
    };
  }
}
