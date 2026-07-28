import { describe, expect, it } from "vitest";
import { fetchTodayDailyPlayPacket } from "./dailyPuzzleClient";

describe("Daily Puzzle mobile client", () => {
  it("falls back to bundled game data when the dev API cannot be reached", async () => {
    const packet = await fetchTodayDailyPlayPacket({
      fetcher: async () => {
        throw new TypeError("fetch failed");
      },
      now: new Date("2026-07-28T12:00:00.000Z")
    });

    expect(packet.puzzle).toMatchObject({
      id: "daily-2026-07-28-01",
      utcDate: "2026-07-28",
      startCountryId: "france",
      destinationCountryId: "turkey"
    });
  });
});
