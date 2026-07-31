import type { DailyPlayPacket } from "@geoapp/contracts";
import { getBundledDailyPlayPacket } from "@geoapp/game-data";

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const dailyPacketSource = process.env.EXPO_PUBLIC_DAILY_PACKET_SOURCE ?? "network";

type FetchResponse = {
  ok: boolean;
  json: () => Promise<unknown>;
};

type Fetcher = (url: string) => Promise<FetchResponse>;

export async function fetchTodayDailyPlayPacket(options: { fetcher?: Fetcher; now?: Date } = {}): Promise<DailyPlayPacket> {
  const fetcher = options.fetcher ?? (dailyPacketSource === "bundled" ? bundledDailyPlayPacketFetcher(options.now) : fetch);

  try {
    return await fetchDailyPlayPacket(fetcher);
  } catch (error) {
    if (isNetworkFailure(error)) {
      return fetchDailyPlayPacket(bundledDailyPlayPacketFetcher(options.now));
    }

    throw error;
  }
}

export function bundledDailyPlayPacketFetcher(now?: Date): Fetcher {
  return async (url) => {
    if (!url.endsWith("/api/daily-puzzle/today")) {
      return jsonResponse({ error: "Not found" }, false);
    }
    return jsonResponse(getBundledDailyPlayPacket(now), true);
  };
}

async function fetchDailyPlayPacket(fetcher: Fetcher): Promise<DailyPlayPacket> {
  const response = await fetcher(`${apiBaseUrl}/api/daily-puzzle/today`);

  if (!response.ok) {
    throw new Error("Unable to load today's Daily Puzzle.");
  }

  return (await response.json()) as DailyPlayPacket;
}

function jsonResponse(body: unknown, ok: boolean): FetchResponse {
  return {
    ok,
    json: async () => body
  };
}

function isNetworkFailure(error: unknown): boolean {
  return error instanceof TypeError || (error instanceof Error && error.message.toLowerCase().includes("fetch failed"));
}
