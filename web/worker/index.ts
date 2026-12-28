import { country, crossingsBetween } from "../src/game/countries";
import { dailyPuzzle, dateKey } from "../src/game/daily";
import { decodeReminder, formatHour, isHour, nextReminder, type Reminder } from "../src/game/reminder";

export type Env = {
  ASSETS: Fetcher;
  DB: D1Database;
  /** Set with `wrangler secret put TELEGRAM_BOT_TOKEN`. Reminders stay hidden in the app without it. */
  TELEGRAM_BOT_TOKEN?: string;
  /** Public address of the app, saved by `npm run telegram`. */
  APP_URL?: string;
  /** Overridden in tests. */
  TELEGRAM_API?: string;
};

type Subscriber = { chat_id: number; time_zone: string; hour: number };
type Update = { message?: { chat: { id: number }; text?: string } };

/** The free plan allows 50 outgoing requests per run. Anyone left over goes out five minutes later. */
const BATCH = 40;
const DEFAULT: Reminder = { timeZone: "UTC", hour: 9 };
const RETRY_AFTER = 10 * 60_000;

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (pathname === "/api/bot" && request.method === "GET") return botInfo(env);
    if (pathname === "/api/telegram" && request.method === "POST") return webhook(request, env, env.APP_URL ?? origin);
    if (pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env) {
    await sendDue(env, event.scheduledTime);
  }
} satisfies ExportedHandler<Env>;

function telegram(env: Env, method: string, body: object = {}) {
  return fetch(`${env.TELEGRAM_API ?? "https://api.telegram.org"}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

async function botInfo(env: Env): Promise<Response> {
  let username: string | null = null;
  if (env.TELEGRAM_BOT_TOKEN) {
    const response = await telegram(env, "getMe").catch(() => null);
    if (response?.ok) username = ((await response.json()) as { result: { username: string } }).result.username;
  }
  return Response.json({ username }, { headers: { "cache-control": `public, max-age=${username ? 86400 : 60}` } });
}

/** Derived from the token, so there is only one secret to manage. `scripts/telegram-setup.mjs` does the same. */
export async function webhookSecret(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`overland:${token}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function webhook(request: Request, env: Env, appUrl: string): Promise<Response> {
  if (!env.TELEGRAM_BOT_TOKEN) return new Response("Not configured", { status: 503 });
  const given = request.headers.get("x-telegram-bot-api-secret-token");
  if (given !== (await webhookSecret(env.TELEGRAM_BOT_TOKEN))) return new Response("Forbidden", { status: 403 });

  const { message } = (await request.json()) as Update;
  if (message?.text) {
    const reply = await handleCommand(env, message.chat.id, message.text, Date.now());
    await telegram(env, "sendMessage", { chat_id: message.chat.id, text: reply, ...playButton(appUrl, "Play today's trip") });
  }
  return new Response("ok");
}

export async function handleCommand(env: Env, chatId: number, text: string, now: number): Promise<string> {
  const [rawCommand, argument = ""] = text.trim().split(/\s+/);
  const command = rawCommand.toLowerCase().replace(/@.*/, "");

  if (command === "/stop") {
    await env.DB.prepare("DELETE FROM subscribers WHERE chat_id = ?").bind(chatId).run();
    return "Reminders are off. Send /start whenever you'd like them back.";
  }

  const existing = await env.DB.prepare("SELECT * FROM subscribers WHERE chat_id = ?").bind(chatId).first<Subscriber>();
  const current: Reminder = existing ? { timeZone: existing.time_zone, hour: existing.hour } : DEFAULT;

  if (command === "/start") {
    const reminder = decodeReminder(argument) ?? current;
    await subscribe(env, chatId, reminder, now);
    const zoneTip = reminder.timeZone === "UTC" ? "\n\nThat's UTC. To use your own time zone, turn on reminders from inside the game." : "";
    return `You're in! A new trip will arrive every day at ${formatHour(reminder.hour)}.${zoneTip}\n\nChange the hour with /time 8, or stop with /stop.`;
  }
  if (command === "/time") {
    if (!isHour(argument)) return "Send an hour from 0 to 23, like /time 8 for 8 am or /time 20 for 8 pm.";
    await subscribe(env, chatId, { ...current, hour: Number(argument) }, now);
    return `Done. Your trip will arrive at ${formatHour(Number(argument))}${current.timeZone === "UTC" ? " UTC" : ""} every day.`;
  }
  return "I send one overland trip a day.\n\n/start turns reminders on\n/time 8 changes the hour\n/stop turns them off";
}

async function subscribe(env: Env, chatId: number, reminder: Reminder, now: number) {
  await env.DB.prepare("INSERT OR REPLACE INTO subscribers (chat_id, time_zone, hour, next_send_at) VALUES (?, ?, ?, ?)")
    .bind(chatId, reminder.timeZone, reminder.hour, nextReminder(reminder, now))
    .run();
}

export function reminderText(timeZone: string, now: number): string {
  const { from, to, number } = dailyPuzzle(dateKey(new Date(now), timeZone));
  return [
    `🧭 Overland #${number}`,
    `${country(from).name} → ${country(to).name}`,
    `Can you make it in ${crossingsBetween(from, to)} border crossings?`
  ].join("\n");
}

const playButton = (url: string, text: string) => ({ reply_markup: { inline_keyboard: [[{ text, url }]] } });

export async function sendDue(env: Env, now: number): Promise<void> {
  if (!env.TELEGRAM_BOT_TOKEN || !env.APP_URL) return;
  const { results } = await env.DB.prepare("SELECT chat_id, time_zone, hour FROM subscribers WHERE next_send_at <= ? ORDER BY next_send_at LIMIT ?")
    .bind(now, BATCH)
    .all<Subscriber>();
  if (results.length === 0) return;

  // Reschedule before sending: if this run dies halfway, nobody gets the same message twice.
  const reschedule = env.DB.prepare("UPDATE subscribers SET next_send_at = ? WHERE chat_id = ?");
  await env.DB.batch(results.map((s) => reschedule.bind(nextReminder({ timeZone: s.time_zone, hour: s.hour }, now), s.chat_id)));

  const followUps = await Promise.all(
    results.map(async (s) => {
      const response = await telegram(env, "sendMessage", {
        chat_id: s.chat_id,
        text: reminderText(s.time_zone, now),
        ...playButton(env.APP_URL!, "Start the trip")
      }).catch(() => null);
      if (response?.ok) return null;
      // Only drop people who left. Other rejections are our mistake, and must not cost us subscribers.
      const reason = response ? await response.text() : "network error";
      if (response?.status === 403 || reason.includes("chat not found")) return env.DB.prepare("DELETE FROM subscribers WHERE chat_id = ?").bind(s.chat_id);
      console.error("Reminder failed", response?.status, reason);
      return reschedule.bind(now + RETRY_AFTER, s.chat_id);
    })
  );
  const statements = followUps.filter((statement) => statement !== null);
  if (statements.length) await env.DB.batch(statements);
}
