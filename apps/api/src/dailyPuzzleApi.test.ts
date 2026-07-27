import { describe, expect, it } from "vitest";
import { gameDataVersion } from "@geoapp/game-data";
import { getTodayDailyPlayPacket } from "./dailyPuzzleApi";

describe("Daily Puzzle API", () => {
  it("serves one offline Daily Play Packet for mobile clients", () => {
    const packet = getTodayDailyPlayPacket();

    expect(packet.puzzle.startCountryId).toBe("france");
    expect(packet.puzzle.destinationCountryId).toBe("turkey");
    expect(packet.puzzle.guessLimit).toBe(7);
    expect(packet.requiredDataVersion).toEqual(gameDataVersion);
    expect(packet.scoring.perfectScore).toBe(100);
  });
});
