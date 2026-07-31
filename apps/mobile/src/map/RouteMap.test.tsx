import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { countryGeometries, fixtureAdjacency, fixtureCountries, fixtureDailyPuzzle } from "@geoapp/game-data";
import { createState, submitGuess, submitRouteHint } from "@geoapp/game-engine";
import { globeFeedbackColors, routeFitZoom, routeMapGestureIsTap, routeMapRenderCountries, routeMapTooltipMeta, routeMapTooltipTitle, RouteMap } from "./RouteMap";
import { buildRouteGlobeCountries } from "./routeGlobeModel";

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useEffect: () => undefined,
    useMemo: <T,>(factory: () => T) => factory(),
    useRef: <T,>(value: T) => ({ current: value }),
    useState: <T,>(value: T) => [value, vi.fn()]
  };
});

vi.mock("react-native", async () => {
  const React = await import("react");
  return {
    PanResponder: {
      create: (handlers: Record<string, unknown>) => ({ panHandlers: handlers })
    },
    Pressable: (props: Record<string, unknown>) => React.createElement("Pressable", props),
    StyleSheet: {
      create: <T,>(styles: T) => styles
    },
    Text: (props: Record<string, unknown>) => React.createElement("Text", props),
    View: (props: Record<string, unknown>) => React.createElement("View", props)
  };
});

vi.mock("@shopify/react-native-skia", () => {
  return {
    Canvas: "Canvas",
    Circle: "Circle",
    Group: "Group",
    Path: "Path"
  };
});

function fixtureState() {
  return createState({
    puzzle: fixtureDailyPuzzle,
    countries: fixtureCountries,
    adjacency: fixtureAdjacency,
    date: "2026-07-28"
  });
}

describe("RouteMap component", () => {
  it("renders the starter globe surface, controls, and focused legend", () => {
    const state = submitGuess(fixtureState(), "Germany");

    const element = RouteMap({
      state,
      focusedCountryId: "germany",
      cameraTargetCountryId: null,
      cameraRevision: 0,
      zoom: 1,
      onFocusCountry: () => undefined,
      onZoomIn: () => undefined,
      onZoomOut: () => undefined,
      onResetMap: () => undefined
    });

    expect(isValidElement(element)).toBe(true);
    expect(element.props.accessibilityLabel).toBe("Daily Puzzle globe map");
    expect(element.props.style.height).toBe(380);

    const rootChildren = elementChildren(element.props.children);
    const globe = requireElement(findElements(element, (child) => child.type === "Canvas")[0]);
    const interactionLayer = requireElement(rootChildren.find((child) => typeof child.props.onMoveShouldSetPanResponder === "function"));
    const controls = findElements(
      element,
      (child) => typeof child.props.accessibilityLabel === "string" && (child.props.accessibilityLabel.startsWith("Zoom") || child.props.accessibilityLabel.startsWith("Reset"))
    );

    expect((globe.props.style as { flex: number }).flex).toBe(1);
    expect(interactionLayer.props.onStartShouldSetPanResponderCapture).toBeTypeOf("function");
    expect(interactionLayer.props.onPanResponderMove).toBeTypeOf("function");
    expect(interactionLayer.props.onShouldBlockNativeResponder).toBeTypeOf("function");
    expect(controls.map((control) => control.props.accessibilityLabel)).toEqual(["Zoom in globe", "Zoom out globe", "Reset globe view"]);
    expect(rootChildren.some((child) => elementText(child).includes("Germany"))).toBe(true);
  });

  it("holds the globe gesture until release or termination", () => {
    const onGlobeGestureStart = vi.fn();
    const onGlobeGestureEnd = vi.fn();
    const element = RouteMap({
      state: submitGuess(fixtureState(), "Germany"),
      focusedCountryId: null,
      cameraTargetCountryId: null,
      cameraRevision: 0,
      zoom: 1,
      onFocusCountry: () => undefined,
      onZoomIn: () => undefined,
      onZoomOut: () => undefined,
      onResetMap: () => undefined,
      onGlobeGestureStart,
      onGlobeGestureEnd
    });
    const rootChildren = elementChildren(element.props.children);
    const interactionLayer = requireElement(rootChildren.find((child) => typeof child.props.onPanResponderGrant === "function"));
    const panHandlers = interactionLayer.props as {
      onPanResponderGrant: (event: { nativeEvent: { locationX: number; locationY: number } }) => void;
      onPanResponderRelease: (event: { nativeEvent: { locationX: number; locationY: number } }, gesture: { dx: number; dy: number }) => void;
      onPanResponderTerminate: () => void;
      onPanResponderTerminationRequest: () => boolean;
    };

    expect(panHandlers.onPanResponderTerminationRequest()).toBe(false);

    panHandlers.onPanResponderGrant({ nativeEvent: { locationX: 120, locationY: 140 } });
    expect(onGlobeGestureStart).toHaveBeenCalledTimes(1);

    panHandlers.onPanResponderRelease({ nativeEvent: { locationX: 120, locationY: 140 } }, { dx: 24, dy: 0 });
    expect(onGlobeGestureEnd).toHaveBeenCalledTimes(1);

    panHandlers.onPanResponderGrant({ nativeEvent: { locationX: 120, locationY: 140 } });
    panHandlers.onPanResponderTerminate();
    expect(onGlobeGestureStart).toHaveBeenCalledTimes(2);
    expect(onGlobeGestureEnd).toHaveBeenCalledTimes(2);
  });

  it("keeps route feedback colors in the Geoapp palette", () => {
    expect(globeFeedbackColors.given.fill).toBe("#25d5f2");
    expect(globeFeedbackColors["outline-hint"].fill).toBe("rgba(250, 204, 21, 0.12)");
    expect(globeFeedbackColors["letter-shape-hint"].fill).toBe("#facc15");
    expect(globeFeedbackColors.hinted.fill).toBe("#facc15");
    expect(globeFeedbackColors.backdrop.fill).toBe("#34364a");
    expect(globeFeedbackColors.optimal.fill).toBe("#a855f7");
    expect(globeFeedbackColors.viable.fill).toBe("#f2b84b");
    expect(globeFeedbackColors.stranded.fill).toBe("#ef4565");
  });

  it("zooms route fits toward an 80 percent canvas fill", () => {
    expect(routeFitZoom({ mode: "visible-route-fit", angularSpan: 0.6 })).toBeCloseTo(1.69, 1);
    expect(routeFitZoom({ mode: "visible-route-fit", angularSpan: 0.1 })).toBe(2.15);
    expect(routeFitZoom({ mode: "endpoint-fit", angularSpan: 1.2 })).toBeCloseTo(1.25, 1);
    expect(routeFitZoom({ mode: "inspection-fit", angularSpan: 0 })).toBe(1.8);
  });

  it("omits full-map backdrop countries from the drag render pass", () => {
    const state = ["Germany", "Austria", "Hungary", "Romania", "Bulgaria"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const idleCountries = routeMapRenderCountries(countries, { showBackdrop: true });
    const dragCountries = routeMapRenderCountries(countries, { showBackdrop: false });

    expect(idleCountries.some((country) => country.feedback === "backdrop")).toBe(true);
    expect(dragCountries.some((country) => country.feedback === "backdrop")).toBe(false);
    expect(dragCountries.some((country) => country.country.id === "germany")).toBe(true);
  });

  it("distinguishes backdrop-preserving taps from backdrop-suspending drags", () => {
    expect(routeMapGestureIsTap({ dx: 0, dy: 0 })).toBe(true);
    expect(routeMapGestureIsTap({ dx: 4, dy: 4 })).toBe(true);
    expect(routeMapGestureIsTap({ dx: 9, dy: 0 })).toBe(false);
  });

  it("shows backdrop country tooltips without status metadata", () => {
    const state = ["Germany", "Austria", "Hungary", "Romania", "Bulgaria"].reduce((current, guess) => submitGuess(current, guess), fixtureState());
    const countries = buildRouteGlobeCountries({ state, geometries: countryGeometries });
    const brazil = countries.find((country) => country.country.id === "bra");
    const germany = countries.find((country) => country.country.id === "germany");

    expect(brazil?.feedback).toBe("backdrop");
    expect(germany?.feedback).toBe("optimal");
    expect(brazil ? routeMapTooltipMeta(brazil) : "missing").toBeNull();
    expect(germany ? routeMapTooltipMeta(germany) : "missing").toBe("optimal · active");
  });

  it("does not reveal country names in partial hint tooltips", () => {
    const outlineState = submitRouteHint(fixtureState(), "outline");
    const outlineCountries = buildRouteGlobeCountries({ state: outlineState, geometries: countryGeometries });
    const outlineGermany = outlineCountries.find((country) => country.country.id === "germany");
    const initialState = submitRouteHint(fixtureState(), "letter-shape");
    const initialCountries = buildRouteGlobeCountries({ state: initialState, geometries: countryGeometries });
    const initialGermany = initialCountries.find((country) => country.country.id === "germany");
    const nextState = submitRouteHint(fixtureState(), "shortest-path");
    const nextCountries = buildRouteGlobeCountries({ state: nextState, geometries: countryGeometries });
    const nextGermany = nextCountries.find((country) => country.country.id === "germany");

    expect(outlineGermany ? routeMapTooltipTitle(outlineGermany, outlineState) : "missing").toBe("Outline hint");
    expect(outlineGermany ? routeMapTooltipMeta(outlineGermany) : "missing").toBe("nearby outline");
    expect(initialGermany ? routeMapTooltipTitle(initialGermany, initialState) : "missing").toBe("G...");
    expect(initialGermany ? routeMapTooltipMeta(initialGermany) : "missing").toBe("shape hint");
    expect(nextGermany ? routeMapTooltipTitle(nextGermany, nextState) : "missing").toBe("Germany");
    expect(nextGermany ? routeMapTooltipMeta(nextGermany) : "missing").toBe("revealed hint");
  });
});

function elementChildren(children: ReactNode): Array<ReactElement<Record<string, unknown>>> {
  return Children.toArray(children).filter(isValidElement) as Array<ReactElement<Record<string, unknown>>>;
}

function findElements(element: ReactElement<Record<string, unknown>>, predicate: (element: ReactElement<Record<string, unknown>>) => boolean): Array<ReactElement<Record<string, unknown>>> {
  const children = elementChildren(element.props.children as ReactNode);
  return [...(predicate(element) ? [element] : []), ...children.flatMap((child) => findElements(child, predicate))];
}

function requireElement(element: ReactElement<Record<string, unknown>> | undefined): ReactElement<Record<string, unknown>> {
  if (!element) throw new Error("Expected element to exist.");
  return element;
}

function elementText(element: ReactElement<Record<string, unknown>>): string {
  const children = elementChildren(element.props.children as ReactNode);
  return [element.props.children, ...children.map(elementText)].filter((value): value is string => typeof value === "string").join(" ");
}
