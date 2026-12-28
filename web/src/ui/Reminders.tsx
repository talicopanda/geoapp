import { useState } from "react";
import { encodeReminder, formatHour } from "../game/reminder";
import { Sheet } from "./Sheet";

export function Reminders({ bot, onClose }: { bot: string; onClose: () => void }) {
  const [hour, setHour] = useState(8);
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return (
    <Sheet title="Daily reminder" onClose={onClose}>
      <p>Get each day's trip as a Telegram message, with a button that opens it here.</p>
      <label className="field">
        <span>Send it at</span>
        <select value={hour} onChange={(event) => setHour(Number(event.target.value))}>
          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{formatHour(h)}</option>)}
        </select>
      </label>
      <a className="button primary" href={`https://t.me/${bot}?start=${encodeReminder({ timeZone, hour })}`} target="_blank" rel="noreferrer" onClick={onClose}>
        Open Telegram
      </a>
      <p className="quiet">Press Start in the chat to confirm. Times follow {timeZone.replace(/_/g, " ")}. Send /stop to turn it off.</p>
    </Sheet>
  );
}
