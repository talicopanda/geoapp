import type { DailyPlayPacket } from "@geoapp/contracts";
import { getBundledDailyPlayPacket } from "@geoapp/game-data";

export function getTodayDailyPlayPacket(now = new Date()): DailyPlayPacket {
  return getBundledDailyPlayPacket(now);
}
