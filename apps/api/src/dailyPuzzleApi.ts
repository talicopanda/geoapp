import type { DailyPlayPacket } from "@geoapp/contracts";
import { fixtureDailyPuzzle, fixtureHintConfig, fixtureScoringConfig, gameDataVersion } from "@geoapp/game-data";

export function getTodayDailyPlayPacket(now = new Date()): DailyPlayPacket {
  return {
    puzzle: {
      ...fixtureDailyPuzzle,
      utcDate: now.toISOString().slice(0, 10)
    },
    requiredDataVersion: gameDataVersion,
    scoring: fixtureScoringConfig,
    hints: fixtureHintConfig,
    publishedAt: now.toISOString()
  };
}
