import { country, crossingsBetween } from "./countries";
import { dailyPuzzle, dateKey } from "./daily";

/** The channel post for the day it is in `timeZone`. Never mentions flags, since those are questions. */
export function reminderPost(channel: string, url: string, timeZone: string, now = new Date()) {
  const { from, to, number } = dailyPuzzle(dateKey(now, timeZone));
  return {
    chat_id: channel.startsWith("@") ? channel : `@${channel}`,
    text: [
      `🧭 Overland #${number}`,
      `${country(from).name} → ${country(to).name}`,
      `Can you make it in ${crossingsBetween(from, to)} border crossings?`
    ].join("\n"),
    reply_markup: { inline_keyboard: [[{ text: "Start the trip", url }]] }
  };
}
