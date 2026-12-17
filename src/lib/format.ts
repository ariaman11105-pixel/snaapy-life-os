export function formatIDR(amount: number, withSign = false): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(abs);

  if (amount < 0) return `-Rp ${formatted}`;
  if (withSign && amount > 0) return `+Rp ${formatted}`;
  return `Rp ${formatted}`;
}

export function formatMoney(
  amount: number,
  hideBalances: boolean,
  withSign = false
): string {
  if (!hideBalances) return formatIDR(amount, withSign);
  if (amount < 0) return "-Rp ••••••";
  if (withSign && amount > 0) return "+Rp ••••••";
  return "Rp ••••••";
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (rem === 0) return `${hours}j`;
  return `${hours}j ${rem}m`;
}

export function getTodayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Returns Monday (YYYY-MM-DD) of the current week */
export function getWeekStartISO(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = Sunday, 1 = Monday
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return getTodayISO(d);
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function formatDateID(isoDate: string): string {
  const d = isoDate.length === 10 ? new Date(`${isoDate}T00:00:00`) : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

export function formatLongDateID(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function getGreetingID(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return "Selamat Pagi";
  if (hour >= 11 && hour < 15) return "Selamat Siang";
  if (hour >= 15 && hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}

export function getDayOfWeekNumber(date: Date = new Date()): number {
  const d = date.getDay();
  return d === 0 ? 7 : d; // 1 = Monday ... 7 = Sunday
}
