import type { DailyPlayPacket } from "@geoapp/contracts";
import { getBundledDailyPlayPacket } from "@geoapp/game-data";

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";

type Fetcher = typeof fetch;

export async function fetchTodayDailyPlayPacket(options: { fetcher?: Fetcher; now?: Date } = {}): Promise<DailyPlayPacket> {
  const fetcher = options.fetcher ?? fetch;

  try {
    const response = await fetcher(`${apiBaseUrl}/api/daily-puzzle/today`);

    if (!response.ok) {
      throw new Error("Unable to load today's Daily Puzzle.");
    }

    return (await response.json()) as DailyPlayPacket;
  } catch (error) {
    if (isNetworkFailure(error)) {
      return getBundledDailyPlayPacket(options.now);
    }

    throw error;
  }
}

function isNetworkFailure(error: unknown): boolean {
  return error instanceof TypeError || (error instanceof Error && error.message.toLowerCase().includes("fetch failed"));
}
