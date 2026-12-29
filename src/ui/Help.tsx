import { reachable } from "../game/countries";
import { TICKETS } from "../game/journey";
import { Sheet } from "./Sheet";

export function Help({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="How to play" onClose={onClose}>
      <ol className="steps">
        <li><b>Cross a border.</b> Name any country next to the one you're in. Lighter shapes on the map are next door.</li>
        <li><b>Get your stamp.</b> Pick the country's flag, then its capital.</li>
        <li><b>Reach the pennant.</b> Once you're next door, you cross the last border automatically. Any route works. Shorter ones score more.</li>
      </ol>
      <h3>Scoring</h3>
      <p>Your route is worth 40 points, and flags and capitals 60. Each wrong border costs 4 points and one of your {TICKETS} tickets. A hint costs 4, or 8 if you ask for the name.</p>
      <h3>What counts</h3>
      <p>Countries are the UN member states, and {reachable.length} of them can be reached by land. Only land borders count, so no bridges, ferries or overseas territories. The map shows disputed areas without naming them.</p>
      <p className="quiet">Map: Natural Earth. Country data: mledoze/countries. Flags: flag-icons.</p>
    </Sheet>
  );
}
