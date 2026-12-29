import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { GlobeRenderer, loadWorld, type Camera, type Inset, type Scene } from "./renderer";

export type GlobeHandle = { recentre: () => void; zoom: (factor: number) => void };

type Props = {
  ref?: Ref<GlobeHandle>;
  scene: Scene;
  camera: Camera;
  inset: Inset;
  label: string;
  onTap: (id: string | null) => void;
  onMoved: (moved: boolean) => void;
};

export function Globe({ ref, scene, camera, inset, label, onTap, onMoved }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<GlobeRenderer>(null);
  const handlers = useRef({ onTap, onMoved });
  const latestInset = useRef(inset);
  const [failed, setFailed] = useState(false);
  handlers.current = { onTap, onMoved };
  latestInset.current = inset;

  const load = () => {
    setFailed(false);
    loadWorld().then((land) => globe.current?.setLand(land), () => setFailed(true));
  };

  useEffect(() => {
    const element = canvas.current!;
    const renderer = new GlobeRenderer(element, {
      onTap: (id) => handlers.current.onTap(id),
      onMoved: (moved) => handlers.current.onMoved(moved)
    });
    globe.current = renderer;
    const observer = new ResizeObserver(() => renderer.resize(element.clientWidth, element.clientHeight, latestInset.current));
    observer.observe(element);
    load();
    return () => {
      observer.disconnect();
      renderer.destroy();
      globe.current = null;
    };
  }, []);

  const sceneKey = JSON.stringify([scene, camera]);
  useEffect(() => globe.current?.setScene(scene, camera), [sceneKey]);
  useEffect(() => {
    const element = canvas.current!;
    globe.current?.resize(element.clientWidth, element.clientHeight, inset);
  }, [inset.top, inset.right, inset.bottom, inset.left]);

  useImperativeHandle(ref, () => ({
    recentre: () => globe.current?.recentre(),
    zoom: (factor) => globe.current?.zoom(factor)
  }));

  return (
    <>
      <canvas ref={canvas} className="globe" role="img" aria-label={label} />
      {failed && (
        <div className="map-error" role="alert">
          <p>The map didn't load.</p>
          <button className="button" onClick={load}>Try again</button>
        </div>
      )}
    </>
  );
}
