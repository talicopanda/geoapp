/** Posts today's trip to the Telegram channel. Run daily by .github/workflows/reminder.yml. */
import { reminderPost } from "../src/game/reminder";

const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL, VITE_APP_URL, REMINDER_TIME_ZONE = "UTC", TELEGRAM_API = "https://api.telegram.org" } = process.env;
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHANNEL || !VITE_APP_URL) {
  console.error("Set TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL and VITE_APP_URL.");
  process.exit(1);
}

const response = await fetch(`${TELEGRAM_API}/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(reminderPost(TELEGRAM_CHANNEL, VITE_APP_URL, REMINDER_TIME_ZONE))
});
const result = (await response.json()) as { ok: boolean; description?: string };
if (!result.ok) {
  console.error(`Telegram refused the post: ${result.description}`);
  process.exit(1);
}
console.log("Posted.");
