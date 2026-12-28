/**
 * Connects the bot to the deployed app. Run once after deploying:
 *   TELEGRAM_BOT_TOKEN=... npm run telegram -- https://overland.<you>.workers.dev
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const token = process.env.TELEGRAM_BOT_TOKEN;
const url = process.argv[2]?.replace(/\/$/, "");
if (!token || !url?.startsWith("https://")) {
  console.error("Usage: TELEGRAM_BOT_TOKEN=... npm run telegram -- https://your-app-address");
  process.exit(1);
}

const api = process.env.TELEGRAM_API ?? "https://api.telegram.org";
async function call(method, body = {}) {
  const response = await fetch(`${api}/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!result.ok) throw new Error(`Telegram rejected ${method}: ${result.description}`);
  return result.result;
}

const bot = await call("getMe");

if (!process.env.SKIP_SECRETS) {
  const secrets = JSON.stringify({ TELEGRAM_BOT_TOKEN: token, APP_URL: url });
  const saved = spawnSync("npx", ["wrangler", "secret", "bulk"], { input: secrets, stdio: ["pipe", "inherit", "inherit"] });
  if (saved.status !== 0) process.exit(saved.status ?? 1);
}

await call("setWebhook", {
  url: `${url}/api/telegram`,
  secret_token: createHash("sha256").update(`overland:${token}`).digest("hex"),
  allowed_updates: ["message"]
});
await call("setMyCommands", {
  commands: [
    { command: "start", description: "Get a trip every day" },
    { command: "time", description: "Change the hour, like /time 8" },
    { command: "stop", description: "Turn reminders off" }
  ]
});
console.log(`Connected. Open https://t.me/${bot.username} and send /start.`);
