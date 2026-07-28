import { describe, expect, it } from "vitest";
import { gameDataVersion } from "@geoapp/game-data";
import { getTodayDailyPlayPacket } from "./dailyPuzzleApi";

describe("Daily Puzzle API", () => {
  it("serves one offline Daily Play Packet for mobile clients", () => {
    const packet = getTodayDailyPlayPacket(new Date("2026-07-28T12:00:00.000Z"));

    expect(packet.puzzle.startCountryId).toBe("france");
    expect(packet.puzzle.destinationCountryId).toBe("turkey");
    expect(packet.puzzle.guessLimit).toBe(7);
    expect(packet.requiredDataVersion).toEqual(gameDataVersion);
    expect(packet.scoring.perfectScore).toBe(100);
  });

  it("serves the UTC scheduled puzzle for the requested day", () => {
    const packet = getTodayDailyPlayPacket(new Date("2026-07-29T00:30:00.000Z"));

    expect(packet.puzzle).toMatchObject({
      id: "daily-2026-07-29-02",
      utcDate: "2026-07-29",
      startCountryId: "spain",
      destinationCountryId: "turkey",
      shortestRouteLength: 6,
      guessLimit: 9
    });
  });

  it("fails clearly when the schedule has no puzzle for the UTC day", () => {
    expect(() => getTodayDailyPlayPacket(new Date("2027-01-01T00:00:00.000Z"))).toThrow("No Daily Puzzle is bundled for 2027-01-01.");
  });
});
