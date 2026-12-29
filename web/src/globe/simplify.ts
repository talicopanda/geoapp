import type { Topology } from "topojson-specification";

type Point = [number, number];

/** Longest gap in degrees that still looks curved when drawn as a straight line on the globe. */
export const MAX_GAP = 3;

/**
 * Thins shared border lines rather than whole countries, so neighbours still meet exactly.
 * Douglas-Peucker with `tolerance` in degrees, allowing for longitude narrowing towards the poles.
 */
export function simplifyTopology<T extends Topology>(topology: T, tolerance: number): T {
  const { scale, translate } = topology.transform!;
  const arcs = topology.arcs.map((arc) => {
    let [x, y] = [0, 0];
    const points = arc.map(([dx, dy]): Point => [(x += dx), (y += dy)]);
    const degrees = points.map(([px, py]): Point => {
      const lat = py * scale[1] + translate[1];
      return [(px * scale[0] + translate[0]) * Math.cos((lat * Math.PI) / 180), lat];
    });
    const kept = keep(degrees, tolerance);
    let [lastX, lastY] = [0, 0];
    return points.filter((_, i) => kept[i]).map(([px, py]): Point => {
      const step: Point = [px - lastX, py - lastY];
      [lastX, lastY] = [px, py];
      return step;
    });
  });
  return { ...topology, arcs };
}

function keep(points: Point[], tolerance: number): Uint8Array {
  const kept = new Uint8Array(points.length);
  const last = points.length - 1;
  kept[0] = kept[last] = 1;
  const stack: [number, number][] = [[0, last]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    let worst = 0;
    let index = -1;
    for (let i = from + 1; i < to; i++) {
      const distance = distanceToSegment(points[i], points[from], points[to]);
      if (distance > worst) [worst, index] = [distance, i];
    }
    if (worst <= tolerance && to - from > 1 && Math.hypot(points[to][0] - points[from][0], points[to][1] - points[from][1]) > MAX_GAP) {
      index = (from + to) >> 1;
      worst = Infinity;
    }
    if (worst > tolerance) {
      kept[index] = 1;
      stack.push([from, index], [index, to]);
    }
  }
  return kept;
}

function distanceToSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
