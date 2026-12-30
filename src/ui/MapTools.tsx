import type { RefObject } from "react";
import type { GlobeHandle } from "../globe/Globe";
import type { Inset } from "../globe/renderer";
import { MinusIcon, PlusIcon, TargetIcon } from "./icons";

export function MapTools({ globe, inset, moved }: { globe: RefObject<GlobeHandle | null>; inset: Inset; moved: boolean }) {
  return (
    <div className="map-tools" style={{ bottom: inset.left ? 24 : inset.bottom + 12 }}>
      {moved && <button className="icon-button" onClick={() => globe.current?.recentre()} aria-label="Recentre map"><TargetIcon /></button>}
      <button className="icon-button zoom" onClick={() => globe.current?.zoom(1.6)} aria-label="Zoom in"><PlusIcon /></button>
      <button className="icon-button zoom" onClick={() => globe.current?.zoom(1 / 1.6)} aria-label="Zoom out"><MinusIcon /></button>
    </div>
  );
}
