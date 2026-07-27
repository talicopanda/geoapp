import type { DailyPlayPacket } from "@geoapp/contracts";

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";

export async function fetchTodayDailyPlayPacket(): Promise<DailyPlayPacket> {
  const response = await fetch(`${apiBaseUrl}/api/daily-puzzle/today`);

  if (!response.ok) {
    throw new Error("Unable to load today's Daily Puzzle.");
  }

  return (await response.json()) as DailyPlayPacket;
}
