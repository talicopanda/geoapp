import { describe, expect, it } from "vitest";
import { getTodayDailyPuzzlePayload } from "./dailyPuzzleApi";

describe("Daily Puzzle API", () => {
  it("serves today's Daily Puzzle contract for web and mobile clients", () => {
    const payload = getTodayDailyPuzzlePayload();

    expect(payload.puzzle.startCountryId).toBe("france");
    expect(payload.puzzle.destinationCountryId).toBe("turkey");
    expect(payload.countries.some((country) => country.id === "germany")).toBe(true);
    expect(payload.adjacency.france).toContain("germany");
  });
});
