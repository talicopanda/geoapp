import { geoContains, geoDistance, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import worldUrl from "../data/world.json?url";
import { country, onMap } from "../game/countries";
import { DETAIL, gridLines, readLand, type Land, type WorldTopology } from "./land";

export type Scene = {
  /** Countries entered, in order. Colours follow this order. */
  path: string[];
  current?: string;
  destination?: string;
  /** Unnamed countries next door, drawn brighter as the available moves. */
  options: string[];
  misses: string[];
  hinted?: string;
  selected?: string;
  /** Best route to compare against once the trip is over. */
  bestRoute?: string[];
  /** For the practice games: a country to name, the right answer once given, ones to choose from, and ones already learned. */
  focus?: string;
  found?: string;
  targets?: string[];
  known?: string[];
  /** Names every country there's room for, and lets any of them be tapped. Only for finished trips, since names are answers. */
  names?: boolean;
};

export type Camera =
  | { kind: "trip" }
  | { kind: "local" }
  | { kind: "countries"; ids: string[] }
  | { kind: "view"; at: [number, number]; reach: number }
  | { kind: "stay" };
export type Inset = { top: number; right: number; bottom: number; left: number };

type View = { lon: number; lat: number; scale: number; x: number; y: number };

const DEG = Math.PI / 180;
const FONT = '"Gabarito Variable", system-ui, sans-serif';
const FILLS = ["--map-1", "--map-2", "--map-3", "--map-4", "--map-5"];
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Biggest first, so large countries get their name before the small ones around them. */
const BY_SIZE = [...onMap].sort((a, b) => b.area - a.area).map((c) => c.id);
/** Pixels per radian from which every country is named, however small. */
const NAME_ALL = 1500;
/**
 * Milliseconds a name takes to glide to a new place. Names don't fade, because Safari's engine keeps text
 * invisible once it has been drawn with `globalAlpha` at 0.
 */
const GLIDE = 350;
/** Pixels per radian from which a name moves to the part of its country on screen. Few enough countries are in view by then to check. */
const FOLLOW_VIEW = 600;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

let worldPromise: Promise<Land[]> | undefined;
export const loadWorld = () =>
  (worldPromise ??= fetch(worldUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`Map failed to load: ${response.status}`);
      return response.json() as Promise<WorldTopology>;
    })
    .then(readLand)
    .catch((error) => {
      worldPromise = undefined;
      throw error;
    }));

export class GlobeRenderer {
  private context: CanvasRenderingContext2D;
  private land: Land[] = [];
  private byId = new Map<string, Land[]>();
  private width = 0;
  private height = 0;
  private ratio = 1;
  private inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private view: View = { lon: 10, lat: 25, scale: 200, x: 0, y: 0 };
  private flight: { from: View; to: View; start: number; duration: number } | null = null;
  private hop: { from: [number, number]; to: [number, number]; start: number } | null = null;
  private spin = { lon: 0, lat: 0 };
  private scene: Scene | null = null;
  private camera: Exclude<Camera, { kind: "stay" }> = { kind: "trip" };
  private moved = false;
  private frame = 0;
  private colours: Record<string, string> = {};
  private pointers = new Map<number, { x: number; y: number }>();
  private pressed: { x: number; y: number } | null = null;
  private tapped: { x: number; y: number } | null = null;
  private badge: { x: number; y: number } | null = null;
  private grid = gridLines();
  private textWidths = new Map<string, number>();
  /** Where a name sits when its country's centre is out of view, as [longitude, latitude]. Kept while panning, so names move with the map. */
  private nameSpots = new Map<string, [number, number]>();
  /** Names on their way to a new place, and where each one set off from. */
  private glides = new Map<string, { from: [number, number]; since: number }>();
  /** Every name on screen, and where it was last drawn, as [longitude, latitude]. */
  private named = new Map<string, [number, number]>();
  private namedView = "";
  private namedScale = 0;
  private movedAt = 0;
  private settling = false;
  /** Precision 0 skips curve smoothing for speed, so everything drawn needs points at most MAX_GAP apart. */
  private projection = geoOrthographic().clipAngle(90).precision(0);
  private cleanup: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private events: { onTap: (ids: string[]) => void; onMoved: (moved: boolean) => void }
  ) {
    this.context = canvas.getContext("2d")!;
    const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(type, handler, { passive: false });
      this.cleanup.push(() => canvas.removeEventListener(type, handler));
    };
    listen("pointerdown", this.onDown);
    listen("pointermove", this.onMove);
    listen("pointerup", this.onUp);
    listen("pointercancel", this.onUp);
    listen("click", this.onClick);
    listen("wheel", this.onWheel);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", this.readColours);
    this.cleanup.push(() => scheme.removeEventListener("change", this.readColours));
    this.readColours();
    void document.fonts.load(`600 16px ${FONT}`).then(() => {
      this.textWidths.clear();
      this.draw();
    });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.cleanup.forEach((stop) => stop());
  }

  setLand(land: Land[]) {
    this.land = land;
    this.byId.clear();
    for (const piece of land) if (piece.id) this.byId.set(piece.id, [...(this.byId.get(piece.id) ?? []), piece]);
    this.draw();
  }

  resize(width: number, height: number, inset: Inset) {
    const first = this.width === 0;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (width !== this.width || height !== this.height || ratio !== this.ratio) {
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
    }
    Object.assign(this, { width, height, ratio, inset });
    if (this.moved) {
      this.fly({ ...this.target(), lon: this.view.lon, lat: this.view.lat, scale: this.view.scale }, 300);
    } else this.fly(this.target(), first ? 0 : 450);
  }

  setScene(scene: Scene, camera: Camera) {
    const before = this.scene;
    this.scene = scene;
    const travelled = before && before.path.length < scene.path.length && before.path[0] === scene.path[0];
    if (travelled && !reducedMotion()) {
      this.hop = { from: country(before.current!).at, to: country(scene.current!).at, start: performance.now() };
    } else if (!travelled) this.hop = null;
    if (camera.kind === "stay") {
      this.draw();
      return;
    }
    this.camera = camera;
    this.recentre(before ? 1000 : 0);
  }

  recentre(duration = 700) {
    this.setMoved(false);
    this.fly(this.target(), duration);
  }

  zoom(factor: number) {
    this.setMoved(true);
    this.fly({ ...this.view, scale: this.limitScale(this.view.scale * factor) }, 250);
  }

  private setMoved(moved: boolean) {
    if (moved !== this.moved) this.events.onMoved(moved);
    this.moved = moved;
  }

  private limitScale(scale: number) {
    const base = Math.min(this.width, this.height) / 2;
    return clamp(scale, base * 0.7, base * 22);
  }

  private get frameArea() {
    const { top, right, bottom, left } = this.inset;
    const width = Math.max(80, this.width - left - right);
    const height = Math.max(80, this.height - top - bottom);
    return { x: left + width / 2, y: top + height / 2, width, height };
  }

  private target(): View {
    const area = this.frameArea;
    const view = { ...this.view, x: area.x, y: area.y };
    if (!this.scene) return { ...view, scale: Math.min(area.width, area.height) / 2 };
    const { camera, scene } = this;

    let centre: [number, number];
    let reach: number;
    if (camera.kind === "view") {
      ({ at: centre, reach } = camera);
    } else if (camera.kind === "local") {
      const from = country(scene.current!);
      centre = from.at;
      // Show past the border into each neighbour, without zooming out to fit all of a giant like Russia.
      const nearby = from.borders.map((id) => Math.min(geoDistance(centre, country(id).at) / DEG + 1, from.span + 8));
      reach = clamp(Math.max(from.span + 1, ...nearby), 5, 36);
    } else {
      const ids = camera.kind === "trip" ? [scene.path[0], scene.destination!] : camera.ids;
      const points = ids.map((id) => country(id));
      let widest: [number, number, number] = [0, 0, -1];
      points.forEach((a, i) => points.forEach((b, j) => {
        const distance = geoDistance(a.at, b.at);
        if (distance > widest[2]) widest = [i, j, distance];
      }));
      centre = geoInterpolate(points[widest[0]].at, points[widest[1]].at)(0.5);
      reach = clamp(Math.max(...points.map((c) => geoDistance(centre, c.at) / DEG + Math.min(c.span, 10))) + 3, 9, 90);
    }
    const fit = Math.min(area.width, area.height * 1.15) / 2 - 14;
    const scale = this.limitScale(fit / Math.sin(reach * DEG));
    return { ...view, lon: centre[0], lat: clamp(centre[1], -75, 75), scale };
  }

  private fly(to: View, duration: number) {
    this.spin = { lon: 0, lat: 0 };
    if (duration === 0 || reducedMotion()) {
      this.flight = null;
      this.view = to;
    } else this.flight = { from: { ...this.view }, to, start: performance.now(), duration };
    this.draw();
  }

  private readColours = () => {
    const style = getComputedStyle(document.documentElement);
    for (const name of ["--space", "--sea", "--sea-line", "--land", "--land-near", "--land-line", "--ink", "--halo", "--miss", "--accent", "--hint", "--best", ...FILLS]) {
      this.colours[name] = style.getPropertyValue(name).trim();
    }
    this.draw();
  };

  draw = () => {
    if (!this.frame) this.frame = requestAnimationFrame(this.render);
  };

  private render = (now: number) => {
    this.frame = 0;
    if (!this.width) return;
    let busy = false;

    if (this.flight) {
      const { from, to, start, duration } = this.flight;
      const t = clamp((now - start) / duration, 0, 1);
      const k = ease(t);
      const [lon, lat] = geoInterpolate([from.lon, from.lat], [to.lon, to.lat])(k);
      this.view = {
        lon, lat,
        scale: from.scale * (to.scale / from.scale) ** k,
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k
      };
      if (t === 1) this.flight = null;
      else busy = true;
    } else if (Math.hypot(this.spin.lon, this.spin.lat) > 0.01) {
      this.rotate(this.spin.lon, this.spin.lat);
      this.spin.lon *= 0.93;
      this.spin.lat *= 0.93;
      busy = true;
    }
    if (this.hop && now - this.hop.start > 1000) this.hop = null;
    if (this.hop) busy = true;
    if (this.scene?.hinted && !reducedMotion()) busy = true;

    this.paint(now);
    if (this.settling) busy = true;
    if (busy) this.draw();
  };

  private rotate(lon: number, lat: number) {
    this.view.lon = ((this.view.lon + lon + 540) % 360) - 180;
    this.view.lat = clamp(this.view.lat + lat, -80, 80);
  }

  private paint(now: number) {
    const { context: c, view, colours, projection, scene } = this;
    projection.rotate([-view.lon, -view.lat]).scale(view.scale).translate([view.x, view.y]);
    const path = geoPath(projection, c);
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.fillStyle = colours["--space"];
    c.fillRect(0, 0, this.width, this.height);
    c.lineJoin = "round";
    c.lineCap = "round";

    c.beginPath();
    c.arc(view.x, view.y, view.scale, 0, Math.PI * 2);
    c.fillStyle = colours["--sea"];
    c.fill();

    c.beginPath();
    path(this.grid);
    c.strokeStyle = colours["--sea-line"];
    c.lineWidth = 1;
    c.stroke();

    const corner = Math.hypot(Math.max(view.x, this.width - view.x), Math.max(view.y, this.height - view.y));
    const seen = Math.min(Math.PI / 2, Math.asin(Math.min(1, corner / view.scale)));
    const eye: [number, number] = [view.lon, view.lat];
    const inView = (piece: Land) =>
      piece.radius * view.scale > 0.7 && geoDistance(eye, piece.centre) < seen + piece.radius;

    const wider = DETAIL.findIndex(({ upTo }) => view.scale < upTo);
    const detail = wider < 0 ? DETAIL.length : wider;

    c.beginPath();
    for (const piece of this.land) if (inView(piece)) path(piece.detail[detail]);
    c.fillStyle = colours["--land"];
    c.fill();
    c.strokeStyle = colours["--land-line"];
    c.lineWidth = view.scale > 700 ? 1.2 : 0.7;
    c.stroke();

    if (!scene) return;
    const trace = (id: string) => {
      c.beginPath();
      for (const piece of this.byId.get(id) ?? []) if (inView(piece)) path(piece.detail[detail]);
    };
    const paintCountry = (id: string, fill: string, alpha = 1) => {
      trace(id);
      c.globalAlpha = alpha;
      c.fillStyle = fill;
      c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = colours["--halo"];
      c.lineWidth = 1.4;
      c.stroke();
    };

    const visited = [...new Set(scene.path)];
    for (const id of scene.known ?? []) paintCountry(id, colours["--map-2"]);
    for (const id of scene.options) paintCountry(id, colours["--land-near"]);
    for (const id of scene.bestRoute ?? []) if (!visited.includes(id)) paintCountry(id, colours["--best"]);
    for (const id of scene.misses) if (!visited.includes(id)) paintCountry(id, colours["--miss"]);
    if (scene.focus) paintCountry(scene.focus, colours["--accent"]);
    if (scene.found) paintCountry(scene.found, colours["--map-2"]);
    if (scene.destination && !visited.includes(scene.destination)) paintCountry(scene.destination, colours["--accent"]);
    visited.forEach((id, i) => paintCountry(id, colours[FILLS[i % FILLS.length]]));
    if (scene.hinted) paintCountry(scene.hinted, colours["--hint"], reducedMotion() ? 0.8 : 0.72 + 0.26 * Math.sin(now / 260));
    if (scene.selected) {
      trace(scene.selected);
      c.strokeStyle = colours["--ink"];
      c.lineWidth = 2.5;
      c.stroke();
    }

    // Tiny countries get a ring so they can be seen and tapped.
    const ringed = [...visited, ...scene.options, ...scene.misses, ...(scene.bestRoute ?? []), ...(scene.targets ?? []), scene.destination, scene.focus, scene.found, scene.selected];
    for (const id of new Set(ringed)) {
      const at = id && this.isTiny(id) && this.project(country(id).at);
      if (!at) continue;
      c.beginPath();
      c.arc(at[0], at[1], 10, 0, Math.PI * 2);
      c.strokeStyle = colours["--ink"];
      c.lineWidth = 1.5;
      c.stroke();
    }

    this.paintRoute(now);
    this.paintLabels(visited, trace, now);
    this.paintDestination();
  }

  private isTiny = (id: string) => country(id).span * DEG * this.view.scale <= 7;

  /** Screen position, or null when the point is on the far side. */
  private project(point: [number, number]): [number, number] | null {
    if (geoDistance([this.view.lon, this.view.lat], point) > Math.PI / 2 - 0.02) return null;
    return this.projection(point);
  }

  private paintRoute(now: number) {
    const { context: c, scene, colours, hop } = this;
    if (!scene?.path.length) return;
    const progress = hop ? ease(clamp((now - hop.start) / 1000, 0, 1)) : 1;
    c.beginPath();
    let tip: [number, number] = country(scene.path[0]).at;
    for (let i = 1; i < scene.path.length; i++) {
      const along = geoInterpolate(country(scene.path[i - 1]).at, country(scene.path[i]).at);
      const end = i === scene.path.length - 1 ? progress : 1;
      let pen = false;
      for (let step = 0; step <= 16; step++) {
        tip = along((step / 16) * end);
        const at = this.project(tip);
        if (at) pen ? c.lineTo(...at) : c.moveTo(...at);
        pen = !!at;
      }
    }
    c.strokeStyle = colours["--halo"];
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = colours["--ink"];
    c.lineWidth = 2.5;
    c.setLineDash([1, 6]);
    c.stroke();
    c.setLineDash([]);

    const at = this.project(tip);
    if (!at) return;
    c.beginPath();
    c.arc(at[0], at[1], 8, 0, Math.PI * 2);
    c.fillStyle = colours["--ink"];
    c.fill();
    c.strokeStyle = colours["--halo"];
    c.lineWidth = 3;
    c.stroke();
  }

  /** The middle of the part of a country that's in view, or null when there isn't enough of it for a name. */
  private middleInView(id: string, trace: (id: string) => void): [number, number] | null {
    const { x, y, width, height } = this.frameArea;
    const inside: [number, number][] = [];
    trace(id);
    for (let row = 0.5; row < 12; row++) {
      for (let column = 0.5; column < 8; column++) {
        const point: [number, number] = [x + (column / 8 - 0.5) * width, y + (row / 12 - 0.5) * height];
        if (this.context.isPointInPath(point[0] * this.ratio, point[1] * this.ratio)) inside.push(point);
      }
    }
    if (inside.length < 3) return null;
    const middle = [0, 1].map((axis) => inside.reduce((sum, point) => sum + point[axis], 0) / inside.length);
    if (this.context.isPointInPath(middle[0] * this.ratio, middle[1] * this.ratio)) return [middle[0], middle[1]];
    const distance = (point: [number, number]) => Math.hypot(point[0] - middle[0], point[1] - middle[1]);
    return inside.reduce((best, point) => (distance(point) < distance(best) ? point : best));
  }

  private paintLabels(visited: string[], trace: (id: string) => void, now: number) {
    const { context: c, scene, colours } = this;
    if (!scene) return;
    const taken: [number, number, number, number][] = [];
    const area = this.frameArea;
    const follow = scene.names && this.view.scale > FOLLOW_VIEW;
    const view = `${this.view.lon},${this.view.lat},${this.view.scale},${area.height}`;
    if (view !== this.namedView) this.movedAt = now;
    this.namedView = view;
    const resting = this.pointers.size === 0 && now - this.movedAt > 160;
    // Names on screen keep their place while panning. Zooming changes what fits, so it starts again from the biggest.
    const before: typeof this.named = scene.names ? this.named : new Map();
    const settled = this.view.scale === this.namedScale ? [...before.keys()] : [];
    this.named = new Map();
    this.namedScale = this.view.scale;
    this.settling = !!follow && !resting && this.pointers.size === 0;
    const moveName = (id: string, to?: [number, number]) => {
      if (to) this.nameSpots.set(id, to);
      else this.nameSpots.delete(id);
      const from = before.get(id);
      if (from && !reducedMotion()) this.glides.set(id, { from, since: now });
      else this.glides.delete(id);
    };
    if (!scene.names) this.glides.clear();
    if (!follow) for (const id of this.nameSpots.keys()) moveName(id);
    const picked = scene.names ? scene.selected : undefined;
    const marked = new Set([picked, scene.current, scene.destination, scene.found, ...visited, ...scene.misses, ...(scene.bestRoute ?? [])]);
    const ids = [...new Set([picked, ...settled, ...marked, ...(scene.names ? BY_SIZE : [])])].filter((id) => id !== undefined);
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const id of ids) {
      const major = id === picked || id === scene.current || id === scene.destination || id === scene.found;
      c.font = `${major ? 700 : 600} ${major ? 16 : marked.has(id) ? 13 : 12}px ${FONT}`;
      const { name, span, at: centre } = country(id);
      const key = c.font + name;
      const width = this.textWidths.get(key) ?? c.measureText(name).width;
      this.textWidths.set(key, width);
      if (!marked.has(id) && this.view.scale < NAME_ALL && span * DEG * this.view.scale * 2.4 < width) continue;
      const half = width / 2 + 3;

      const boxAt = ([x, y]: [number, number]): [number, number, number, number] => [x - half, y - 9, x + half, y + 9];
      // A little give for names already showing, or two that only just fit would blink.
      const isBlocked = (box: [number, number, number, number], give = before.has(id) ? 4 : 0) =>
        taken.some((t) => box[0] + give < t[2] && box[2] - give > t[0] && box[1] + give < t[3] && box[3] - give > t[1]);
      const fitsWithin = (at: [number, number] | null, spareX: number, spareY: number) =>
        !!at && Math.abs(at[0] - area.x) < area.width / 2 - spareX && Math.abs(at[1] - area.y) < area.height / 2 - spareY;

      let home = this.project(centre);
      if (home) home = [home[0], home[1] + (scene.path.includes(id) || (marked.has(id) && this.isTiny(id)) ? 21 : this.isTiny(id) ? 10 : id === scene.destination ? 14 : 0)];
      let spot = this.nameSpots.get(id);
      // Needs more room to come back than to leave, so a name near the edge doesn't go back and forth.
      if (spot && home && fitsWithin(home, half + 8, 18) && !isBlocked(boxAt(home))) {
        moveName(id);
        spot = undefined;
      }
      let at = spot ? this.project(spot) : home;
      if (follow) {
        // A moving map carries its names to the very edge. At rest, each one has to fit.
        if (!(resting ? fitsWithin(at, half - 1, 9) : fitsWithin(at, 0, 0))) {
          const middle = this.middleInView(id, trace);
          const reach = { x: Math.max(0, area.width / 2 - half), y: area.height / 2 - 10 };
          at = middle && [clamp(middle[0], area.x - reach.x, area.x + reach.x), clamp(middle[1], area.y - reach.y, area.y + reach.y)];
          spot = (at && this.projection.invert?.(at)) ?? undefined;
          if (spot) moveName(id, spot);
        }
      }
      if (!at || at[0] < -80 || at[0] > this.width + 80 || at[1] < -20 || at[1] > this.height + 20) continue;
      const box = boxAt(at);
      if (isBlocked(box)) continue;
      taken.push(box);
      let [x, y] = at;
      const glide = this.glides.get(id);
      const from = glide && now - glide.since < GLIDE ? this.project(glide.from) : null;
      if (glide && from) {
        const k = ease((now - glide.since) / GLIDE);
        [x, y] = [from[0] + (x - from[0]) * k, from[1] + (y - from[1]) * k];
        this.settling = true;
      } else this.glides.delete(id);
      const drawnAt = scene.names && this.projection.invert?.([x, y]);
      if (drawnAt) this.named.set(id, drawnAt);
      c.strokeStyle = colours["--halo"];
      c.lineWidth = 4;
      c.strokeText(name, x, y);
      c.fillStyle = colours["--ink"];
      c.fillText(name, x, y);
    }
  }

  /** A pennant on the destination (never its flag, which is a question later), or a badge at the edge pointing towards it when it's out of sight. */
  private paintDestination() {
    const { context: c, scene, view, colours } = this;
    this.badge = null;
    if (!scene?.destination || scene.current === scene.destination) return;
    const goal = country(scene.destination);
    const area = this.frameArea;
    const edge = { x: area.width / 2 - 38, y: area.height / 2 - 30 };
    const at = this.project(goal.at);
    const visible = at && Math.abs(at[0] - area.x) < edge.x && Math.abs(at[1] - area.y) < edge.y;

    if (visible) {
      const [x, y] = at;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 30);
      c.strokeStyle = colours["--halo"];
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = colours["--ink"];
      c.lineWidth = 2.5;
      c.stroke();
      this.paintPennant(x + 1, y - 31, 20);
      return;
    }
    const [lon, lat] = [(goal.at[0] - view.lon) * DEG, goal.at[1] * DEG];
    const tilt = view.lat * DEG;
    const dx = Math.cos(lat) * Math.sin(lon);
    const dy = -(Math.cos(tilt) * Math.sin(lat) - Math.sin(tilt) * Math.cos(lat) * Math.cos(lon));
    const length = Math.hypot(dx, dy) || 1;
    const reach = Math.min(edge.x / Math.max(Math.abs(dx / length), 1e-6), edge.y / Math.max(Math.abs(dy / length), 1e-6));
    const x = area.x + (dx / length) * reach;
    const y = area.y + (dy / length) * reach;
    const angle = Math.atan2(dy, dx);
    c.fillStyle = colours["--ink"];
    c.beginPath();
    c.arc(x, y, 21, angle + 0.5, angle - 0.5 + Math.PI * 2);
    c.lineTo(x + Math.cos(angle) * 31, y + Math.sin(angle) * 31);
    c.closePath();
    c.fill();
    this.paintPennant(x - 7, y - 8, 20);
    this.badge = { x, y };
  }

  private paintPennant(x: number, y: number, size: number) {
    const { context: c, colours } = this;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + size, y + size * 0.38);
    c.lineTo(x, y + size * 0.76);
    c.closePath();
    c.lineJoin = "round";
    c.strokeStyle = colours["--halo"];
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = colours["--accent"];
    c.fill();
  }

  private at(event: PointerEvent | WheelEvent) {
    const box = this.canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  private onDown = (event: PointerEvent) => {
    this.canvas.setPointerCapture(event.pointerId);
    const point = this.at(event);
    this.pointers.set(event.pointerId, point);
    this.pressed = this.pointers.size === 1 ? point : null;
    this.spin = { lon: 0, lat: 0 };
  };

  private onMove = (event: PointerEvent) => {
    const before = this.pointers.get(event.pointerId);
    if (!before) return;
    const point = this.at(event);
    if (this.pressed && Math.hypot(point.x - this.pressed.x, point.y - this.pressed.y) < 7) return;
    if (this.pressed) this.pressed = null;
    this.flight = null;
    this.setMoved(true);

    const others = [...this.pointers].filter(([id]) => id !== event.pointerId);
    if (others.length) {
      const anchor = others[0][1];
      const was = Math.hypot(before.x - anchor.x, before.y - anchor.y);
      const is = Math.hypot(point.x - anchor.x, point.y - anchor.y);
      if (was > 0) this.view.scale = this.limitScale((this.view.scale * is) / was);
    }
    const share = others.length ? 0.5 : 1;
    const degrees = share / (this.view.scale * DEG);
    const lon = (-(point.x - before.x) * degrees) / Math.max(0.3, Math.cos(this.view.lat * DEG));
    const lat = (point.y - before.y) * degrees;
    this.rotate(lon, lat);
    this.spin = others.length || reducedMotion() ? { lon: 0, lat: 0 } : { lon, lat };
    this.pointers.set(event.pointerId, point);
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      this.paint(now);
      if (this.scene?.hinted || this.settling) this.draw();
    });
  };

  private onUp = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId);
    this.tapped = event.type === "pointerup" ? this.pressed : null;
    this.pressed = null;
    if (this.pointers.size === 0) this.draw();
  };

  /** Taps wait for click, because the browser moves focus just before it and would undo ours. */
  private onClick = () => {
    const { tapped, badge } = this;
    this.tapped = null;
    if (!tapped) return;
    if (badge && this.scene?.current && this.scene.destination && Math.hypot(tapped.x - badge.x, tapped.y - badge.y) < 28) {
      this.setMoved(true);
      const { camera } = this;
      this.camera = { kind: "countries", ids: [this.scene.current, this.scene.destination] };
      this.fly(this.target(), 800);
      this.camera = camera;
    } else this.events.onTap(this.hit(tapped.x, tapped.y));
  };

  private onWheel = (event: WheelEvent) => {
    event.preventDefault();
    this.flight = null;
    this.setMoved(true);
    this.view.scale = this.limitScale(this.view.scale * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0018)));
    this.draw();
  };

  /** What a tap could mean, best guess first: a tiny country close by, then the one under the finger. */
  private hit(x: number, y: number): string[] {
    const point = this.projection.invert?.([x, y]);
    if (!point || Math.hypot(x - this.view.x, y - this.view.y) > this.view.scale) return [];
    const under = this.land.find((p) => p.id && geoDistance(p.centre, point) <= p.radius && geoContains(p.shape, point))?.id;
    let near: string | undefined;
    let closest = under ? 15 : 24;
    const names = this.scene?.names;
    for (const id of names ? BY_SIZE : this.scene?.targets ?? this.scene?.options ?? []) {
      const at = country(id).span * DEG * this.view.scale < 16 && this.project(country(id).at);
      const distance = at ? Math.hypot(at[0] - x, at[1] - y) : Infinity;
      if (distance < closest) [near, closest] = [id, distance];
    }
    // When exploring, the country under the finger is the one meant. Otherwise San Marino would hide Italy.
    return [...new Set(names ? [under ?? near] : [near, under])].filter((id) => id !== undefined);
  }
}
