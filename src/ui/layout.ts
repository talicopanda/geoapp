import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import type { Inset } from "../globe/renderer";

type Ref = RefObject<HTMLElement | null>;

/** Follows the visible area, so the on-screen keyboard shrinks the globe instead of covering the input. */
export function useViewport(ref: Ref) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const element = ref.current;
      if (!element) return;
      const keyboard = viewport.scale === 1 && window.innerHeight - viewport.height > 120;
      element.style.height = keyboard ? `${viewport.height}px` : "";
      element.style.top = keyboard ? `${viewport.offsetTop}px` : "";
      element.toggleAttribute("data-short", viewport.height < 520);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
}

/** The part of the screen covered by the header and panel, so the globe can centre itself in the rest. */
export function useInset(root: Ref, header: Ref, panel: Ref): Inset {
  const [inset, setInset] = useState<Inset>({ top: 0, right: 0, bottom: 0, left: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const box = panel.current!.getBoundingClientRect();
      const frame = root.current!.getBoundingClientRect();
      const top = header.current!.getBoundingClientRect().bottom - frame.top;
      const beside = matchMedia("(min-width: 860px)").matches;
      const next = beside
        ? { top: 24, right: 24, bottom: 24, left: Math.round(box.right - frame.left) }
        : { top: Math.round(top), right: 0, bottom: Math.round(frame.bottom - box.top), left: 0 };
      setInset((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    const observer = new ResizeObserver(measure);
    [panel.current!, header.current!, root.current!].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  return inset;
}
