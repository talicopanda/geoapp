import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodeReminder, encodeReminder, nextReminder } from "../src/game/reminder";
import worker, { handleCommand, sendDue, webhookSecret, type Env } from "../worker/index";

const NOW = Date.parse("2026-12-28T15:00:00Z");

/** Just enough of D1, backed by real SQLite and the real migration. */
function fakeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0001_subscribers.sql", import.meta.url), "utf8"));
  const prepare = (sql: string) => {
    let args: number[] = [];
    const statement = {
      bind: (...values: number[]) => ((args = values), { ...statement, run: bound(args).run, first: bound(args).first, all: bound(args).all }),
      ...bound(args)
    };
    function bound(values: number[]) {
      return {
        run: async () => db.prepare(sql).run(...values),
        first: async () => db.prepare(sql).get(...values) ?? null,
        all: async () => ({ results: db.prepare(sql).all(...values) })
      };
    }
    return statement;
  };
  return { prepare, batch: async (list: { run: () => Promise<unknown> }[]) => Promise.all(list.map((s) => s.run())), rows: () => db.prepare("SELECT * FROM subscribers ORDER BY chat_id").all() };
}

let db: ReturnType<typeof fakeD1>;
let env: Env;
const fetchMock = vi.fn();
beforeEach(() => {
  db = fakeD1();
  env = { DB: db as never, ASSETS: {} as never, TELEGRAM_BOT_TOKEN: "t", APP_URL: "https://app.test" };
  fetchMock.mockReset().mockImplementation(async () => Response.json({ ok: true, result: { username: "bot" } }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("reminder times", () => {
  it("round-trips every time zone within Telegram's limit", () => {
    for (const timeZone of Intl.supportedValuesOf("timeZone")) {
      const payload = encodeReminder({ timeZone, hour: 21 });
      expect(payload).toMatch(/^[\w-]{1,64}$/);
      expect(decodeReminder(payload)).toEqual({ timeZone, hour: 21 });
    }
    expect(decodeReminder("nonsense")).toBeNull();
    expect(decodeReminder(btoa("99|UTC"))).toBeNull();
  });

  it("finds the next local hour, including across daylight saving", () => {
    const at = (timeZone: string, hour: number, after: string) => new Date(nextReminder({ timeZone, hour }, Date.parse(after))).toISOString();
    expect(at("America/Denver", 8, "2026-12-28T15:00:00Z")).toBe("2026-12-29T15:00:00.000Z");
    expect(at("Asia/Kolkata", 8, "2026-12-28T15:00:00Z")).toBe("2026-12-29T02:30:00.000Z");
    expect(at("America/New_York", 8, "2027-03-13T14:00:00Z")).toBe("2027-03-14T12:00:00.000Z");
    expect(at("Europe/Paris", 8, "2027-10-30T12:00:00Z")).toBe("2027-10-31T07:00:00.000Z");
  });
});

describe("bot", () => {
  it("subscribes with the zone from the app, changes hour, and unsubscribes", async () => {
    const payload = encodeReminder({ timeZone: "America/Denver", hour: 8 });
    expect(await handleCommand(env, 7, `/start ${payload}`, NOW)).toContain("8 am");
    expect(db.rows()).toMatchObject([{ chat_id: 7, time_zone: "America/Denver", hour: 8 }]);
    expect(await handleCommand(env, 7, "/time 20", NOW)).toContain("8 pm");
    expect(db.rows()).toMatchObject([{ time_zone: "America/Denver", hour: 20 }]);
    expect(await handleCommand(env, 7, "/time soon", NOW)).toContain("0 to 23");
    await handleCommand(env, 7, "/start", NOW);
    expect(db.rows()).toMatchObject([{ time_zone: "America/Denver", hour: 20 }]);
    await handleCommand(env, 7, "/stop", NOW);
    expect(db.rows()).toEqual([]);
  });

  it("rejects webhook calls without the secret", async () => {
    const call = (secret: string) => worker.fetch!(new Request("https://app.test/api/telegram", {
      method: "POST", headers: { "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ message: { chat: { id: 1 }, text: "/start" } })
    }) as never, env);
    expect((await call("wrong")).status).toBe(403);
    expect(db.rows()).toEqual([]);
    expect((await call(await webhookSecret("t"))).status).toBe(200);
    expect(db.rows()).toHaveLength(1);
  });

  it("sends each due reminder once, in batches", async () => {
    for (let id = 1; id <= 45; id++) await handleCommand(env, id, "/start", NOW);
    const due = nextReminder({ timeZone: "UTC", hour: 9 }, NOW);
    await sendDue(env, due - 1);
    expect(fetchMock).toHaveBeenCalledTimes(0);
    await sendDue(env, due);
    expect(fetchMock).toHaveBeenCalledTimes(40);
    await sendDue(env, due + 300_000);
    await sendDue(env, due + 600_000);
    expect(fetchMock).toHaveBeenCalledTimes(45);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.text).toContain("Overland #2");
    expect(body.reply_markup.inline_keyboard[0][0].url).toBe("https://app.test");
  });

  it("drops people who blocked the bot and retries when Telegram is down", async () => {
    await handleCommand(env, 1, "/start", NOW);
    await handleCommand(env, 2, "/start", NOW);
    const due = nextReminder({ timeZone: "UTC", hour: 9 }, NOW);
    fetchMock.mockImplementation(async (_url, init) => new Response("{}", { status: JSON.parse(init.body).chat_id === 1 ? 403 : 500 }));
    await sendDue(env, due);
    expect(db.rows()).toMatchObject([{ chat_id: 2, next_send_at: due + 600_000 }]);
  });

  it("keeps subscribers when our own request is wrong, but drops deleted chats", async () => {
    await handleCommand(env, 1, "/start", NOW);
    await handleCommand(env, 2, "/start", NOW);
    const due = nextReminder({ timeZone: "UTC", hour: 9 }, NOW);
    fetchMock.mockImplementation(async (_url, init) =>
      Response.json({ description: JSON.parse(init.body).chat_id === 1 ? "Bad Request: chat not found" : "Bad Request: BUTTON_URL_INVALID" }, { status: 400 }));
    await sendDue(env, due);
    expect(db.rows()).toMatchObject([{ chat_id: 2 }]);
  });
});
