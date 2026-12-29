import { describe, expect, it } from "vitest";
import { reminderPost } from "../src/game/reminder";

describe("channel post", () => {
  const post = (now: string) => reminderPost("overland", "https://app.test", "America/Vancouver", new Date(now));

  it("announces the trip for the date in the channel's time zone", () => {
    expect(post("2026-12-29T15:07:00Z").text).toContain("Overland #2");
    expect(post("2026-12-29T05:00:00Z").text).toContain("Overland #1");
    expect(post("2026-12-28T15:07:00Z").text).toContain("Norway → Türkiye");
  });

  it("goes to the channel with a button to the app", () => {
    expect(post("2026-12-28T15:07:00Z")).toMatchObject({
      chat_id: "@overland",
      reply_markup: { inline_keyboard: [[{ url: "https://app.test" }]] }
    });
    expect(reminderPost("@overland", "https://app.test", "UTC").chat_id).toBe("@overland");
  });
});
