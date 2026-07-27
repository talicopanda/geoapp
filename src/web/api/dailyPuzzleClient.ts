import type { DailyPuzzlePayload } from "../../shared/domain/dailyPuzzle";

export async function fetchTodayDailyPuzzle(): Promise<DailyPuzzlePayload> {
  const response = await fetch("/api/daily-puzzle/today");

  if (!response.ok) {
    throw new Error("Unable to load today's Daily Puzzle.");
  }

  return (await response.json()) as DailyPuzzlePayload;
}
