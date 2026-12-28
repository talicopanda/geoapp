/** The app hands its time zone to the bot through Telegram's /start payload, which allows 64 URL-safe characters. */
export type Reminder = { timeZone: string; hour: number };

export function encodeReminder({ timeZone, hour }: Reminder): string {
  return btoa(`${hour}|${timeZone}`).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeReminder(payload: string): Reminder | null {
  try {
    const [hour, timeZone] = atob(payload.replace(/-/g, "+").replace(/_/g, "/")).split("|");
    return isHour(hour) && isTimeZone(timeZone) ? { timeZone, hour: Number(hour) } : null;
  } catch {
    return null;
  }
}

export const isHour = (text: string) => /^\d{1,2}$/.test(text) && Number(text) < 24;

export function isTimeZone(name: string | undefined): name is string {
  if (!name) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

/** The next time the clock in this zone reads `hour`:00, as a UTC timestamp. Handles daylight saving. */
export function nextReminder({ timeZone, hour }: Reminder, after: number): number {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"
  });
  const offsetAt = (time: number) => {
    const p = Object.fromEntries(format.formatToParts(time).map((part) => [part.type, Number(part.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(time / 1000) * 1000;
  };
  const local = new Date(after + offsetAt(after));
  for (let day = 0; ; day++) {
    const wall = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + day, hour);
    const guess = wall - offsetAt(wall);
    const time = wall - offsetAt(guess);
    if (time > after) return time;
  }
}

export const formatHour = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
