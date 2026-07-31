import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { Canvas, Circle, Group, Path } from "@shopify/react-native-skia";
import type { CountryId } from "@geoapp/contracts";
import { countryGeometries } from "@geoapp/game-data";
import type { DailyPuzzleState } from "@geoapp/game-engine";
import { buildRouteGlobeCameraFit, buildRouteGlobeCountries, type RouteGlobeCountry } from "./routeGlobeModel";
import { normalizeGlobeRotation, pickProjectedCountry, projectCoordinateLine, projectRouteCountries, rotationFromCameraFit, type GlobeRotation } from "./routeGlobeProjection";

type RouteMapProps = {
  state: DailyPuzzleState;
  focusedCountryId: CountryId | null;
  cameraTargetCountryId: CountryId | null;
  cameraRevision: number;
  zoom: number;
  onFocusCountry: (countryId: CountryId) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetMap: () => void;
  onGlobeGestureStart?: () => void;
  onGlobeGestureEnd?: () => void;
};

const dragSensitivity = 0.32;
const tapGestureThreshold = 8;
const defaultSurfaceSize = {
  width: 320,
  height: 380
};

export function RouteMap(props: RouteMapProps) {
  const [surfaceSize, setSurfaceSize] = useState(defaultSurfaceSize);
  const [rotation, setRotation] = useState<GlobeRotation>({ latitude: 0, longitude: 0 });
  const [showBackdrop, setShowBackdrop] = useState(true);
  const rotationRef = useRef(rotation);
  const dragStartRef = useRef({ x: 0, y: 0, rotation });
  const gestureActiveRef = useRef(false);
  const projectedCountriesRef = useRef<ReturnType<typeof projectRouteCountries>>([]);
  const callbacksRef = useRef({
    onFocusCountry: props.onFocusCountry,
    onGlobeGestureStart: props.onGlobeGestureStart,
    onGlobeGestureEnd: props.onGlobeGestureEnd
  });

  const countries = useMemo(
    () =>
      buildRouteGlobeCountries({
        state: props.state,
        geometries: countryGeometries,
        focusedCountryId: props.focusedCountryId
      }),
    [props.focusedCountryId, props.state]
  );
  const cameraFit = useMemo(
    () =>
      buildRouteGlobeCameraFit({
        state: props.state,
        countries,
        inspectionCountryId: props.cameraTargetCountryId
      }),
    [countries, props.cameraTargetCountryId, props.state]
  );
  const effectiveZoom = routeFitZoom(cameraFit) * props.zoom;
  const focusedCountry = countries.find((country) => country.country.id === props.focusedCountryId) ?? null;
  const focusedCountryTooltipTitle = focusedCountry ? routeMapTooltipTitle(focusedCountry, props.state) : null;
  const focusedCountryTooltipMeta = focusedCountry ? routeMapTooltipMeta(focusedCountry) : null;
  const hiddenGuessCount = props.state.attempt.guesses.filter((guess) => !countries.some((country) => country.country.id === guess.countryId)).length;
  const renderCountries = useMemo(() => routeMapRenderCountries(countries, { showBackdrop }), [countries, showBackdrop]);
  const projectedCountries = useMemo(
    () =>
      projectRouteCountries({
        countries: renderCountries,
        rotation,
        viewport: {
          ...surfaceSize,
          zoom: effectiveZoom
        }
      }),
    [effectiveZoom, renderCountries, rotation, surfaceSize]
  );
  const graticulePaths = useMemo(
    () =>
      buildGraticulePaths({
        rotation,
        viewport: {
          ...surfaceSize,
          zoom: effectiveZoom
        }
      }),
    [effectiveZoom, rotation, surfaceSize]
  );

  projectedCountriesRef.current = projectedCountries;
  callbacksRef.current = {
    onFocusCountry: props.onFocusCountry,
    onGlobeGestureStart: props.onGlobeGestureStart,
    onGlobeGestureEnd: props.onGlobeGestureEnd
  };

  useEffect(() => {
    applyRotation(rotationFromCameraFit(cameraFit));
  }, [props.cameraRevision]);

  function applyRotation(nextRotation: GlobeRotation) {
    rotationRef.current = nextRotation;
    setRotation(nextRotation);
  }

  function endGlobeGesture() {
    if (!gestureActiveRef.current) return;
    gestureActiveRef.current = false;
    setShowBackdrop(true);
    callbacksRef.current.onGlobeGestureEnd?.();
  }

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onShouldBlockNativeResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          gestureActiveRef.current = true;
          callbacksRef.current.onGlobeGestureStart?.();
          dragStartRef.current = {
            x: event.nativeEvent.locationX,
            y: event.nativeEvent.locationY,
            rotation: rotationRef.current
          };
        },
        onPanResponderMove: (_event, gesture) => {
          if (routeMapGestureIsTap(gesture)) return;
          setShowBackdrop(false);
          applyRotation(normalizeGlobeRotation({
            longitude: normalizeLongitude(dragStartRef.current.rotation.longitude - gesture.dx * dragSensitivity),
            latitude: dragStartRef.current.rotation.latitude + gesture.dy * dragSensitivity
          }));
        },
        onPanResponderRelease: (event, gesture) => {
          endGlobeGesture();
          if (routeMapGestureIsTap(gesture)) {
            const countryId = pickProjectedCountry({
              x: event.nativeEvent.locationX,
              y: event.nativeEvent.locationY,
              countries: projectedCountriesRef.current
            });
            if (countryId) callbacksRef.current.onFocusCountry(countryId);
          }
        },
        onPanResponderTerminate: endGlobeGesture
      }),
    []
  );

  const radius = globeRadius(surfaceSize, effectiveZoom);

  return (
    <View
      accessibilityLabel="Daily Puzzle globe map"
      onLayout={(event) => {
        setSurfaceSize({
          width: Math.max(1, event.nativeEvent.layout.width),
          height: Math.max(1, event.nativeEvent.layout.height)
        });
      }}
      style={styles.mapSurface}
    >
      <Canvas style={styles.globe}>
        <Circle cx={surfaceSize.width / 2} cy={surfaceSize.height / 2} r={radius} color="#09122c" />
        <Group clip={skiaCirclePath(surfaceSize.width / 2, surfaceSize.height / 2, radius)}>
          {graticulePaths.map((pathData, index) => (
            <Path key={`graticule-${index}`} path={pathData} color="#32466e" style="stroke" strokeWidth={1} opacity={0.46} />
          ))}
          {projectedCountries.map((country) => {
            const sourceCountry = countries.find((candidate) => candidate.country.id === country.countryId);
            const colors = globeFeedbackColors[sourceCountry?.feedback ?? "given"];
            const isBackdrop = sourceCountry?.feedback === "backdrop";
            const opacity = isBackdrop ? 0.18 : sourceCountry?.active === false ? 0.58 : 1;
            const borderOpacity = isBackdrop ? 0.16 : Math.max(opacity, 0.72);
            const borderWidth = isBackdrop ? 0.45 : 1.1;
            return (
              <Group key={country.countryId}>
                <Path path={country.pathData} color={country.focused ? colors.stroke : colors.fill} opacity={opacity} />
                <Path path={country.pathData} color={colors.border} style="stroke" strokeWidth={borderWidth} opacity={borderOpacity} />
              </Group>
            );
          })}
        </Group>
        <Circle cx={surfaceSize.width / 2} cy={surfaceSize.height / 2} r={radius} color="rgba(180, 207, 255, 0.16)" style="stroke" strokeWidth={1.2} />
      </Canvas>
      <View collapsable={false} pointerEvents="box-only" style={styles.interactionLayer} {...panResponder.panHandlers} />
      <View style={styles.mapControls}>
        <Pressable accessibilityLabel="Zoom in globe" onPress={props.onZoomIn} style={({ pressed }) => [styles.mapControl, styles.mapControlTop, pressed ? styles.mapControlPressed : null]}>
          <Text style={styles.mapControlText}>+</Text>
        </Pressable>
        <Pressable accessibilityLabel="Zoom out globe" onPress={props.onZoomOut} style={({ pressed }) => [styles.mapControl, styles.mapControlBottom, pressed ? styles.mapControlPressed : null]}>
          <Text style={styles.mapControlText}>-</Text>
        </Pressable>
        <Pressable accessibilityLabel="Reset globe view" onPress={props.onResetMap} style={({ pressed }) => [styles.mapControl, styles.mapResetControl, pressed ? styles.mapControlPressed : null]}>
          <Text style={styles.mapControlText}>↻</Text>
        </Pressable>
      </View>
      {focusedCountry ? (
        <View pointerEvents="none" style={styles.tooltip}>
          <Text style={styles.tooltipName}>{focusedCountryTooltipTitle}</Text>
          {focusedCountryTooltipMeta ? <Text style={styles.tooltipMeta}>{focusedCountryTooltipMeta}</Text> : null}
        </View>
      ) : null}
      {hiddenGuessCount > 0 ? (
        <View pointerEvents="none" style={styles.geometryNotice}>
          <Text style={styles.geometryNoticeText}>{hiddenGuessCount} guessed country not drawable yet</Text>
        </View>
      ) : null}
    </View>
  );
}

export const globeFeedbackColors = {
  given: {
    fill: "#25d5f2",
    stroke: "#b5f4ff",
    border: "#e0faff"
  },
  "outline-hint": {
    fill: "rgba(250, 204, 21, 0.12)",
    stroke: "#fde68a",
    border: "#fde68a"
  },
  "letter-shape-hint": {
    fill: "#facc15",
    stroke: "#fff4a3",
    border: "#fff8c7"
  },
  hinted: {
    fill: "#facc15",
    stroke: "#fff4a3",
    border: "#fff8c7"
  },
  review: {
    fill: "#ddd6fe",
    stroke: "#f5e8ff",
    border: "#ffffff"
  },
  backdrop: {
    fill: "#34364a",
    stroke: "#45475d",
    border: "#63657a"
  },
  optimal: {
    fill: "#a855f7",
    stroke: "#ddd6fe",
    border: "#f5e8ff"
  },
  viable: {
    fill: "#f2b84b",
    stroke: "#ffe0a3",
    border: "#fff1c7"
  },
  stranded: {
    fill: "#ef4565",
    stroke: "#ffb3c1",
    border: "#ffd1db"
  }
} as const;

export function routeMapRenderCountries(countries: RouteGlobeCountry[], options: { showBackdrop: boolean }): RouteGlobeCountry[] {
  return options.showBackdrop ? countries : countries.filter((country) => country.feedback !== "backdrop");
}

export function routeMapTooltipTitle(country: RouteGlobeCountry, state: DailyPuzzleState): string {
  if (country.feedback === "outline-hint") return "Outline hint";
  if (country.feedback === "letter-shape-hint") {
    const hint = state.attempt.hints.find((item) => item.kind === "letter-shape" && item.countryIds.includes(country.country.id));
    return hint?.firstLetter ? `${hint.firstLetter}...` : "Initial hint";
  }
  return country.country.name;
}

export function routeMapGestureIsTap(gesture: { dx: number; dy: number }): boolean {
  return Math.hypot(gesture.dx, gesture.dy) <= tapGestureThreshold;
}

export function routeMapTooltipMeta(country: RouteGlobeCountry): string | null {
  if (country.feedback === "backdrop") return null;
  if (country.feedback === "given") return country.givenRole;
  if (country.feedback === "outline-hint") return "nearby outline";
  if (country.feedback === "letter-shape-hint") return "shape hint";
  if (country.feedback === "hinted") return "revealed hint";
  return `${country.feedback} · ${country.active ? "active" : "inactive"}`;
}

function buildGraticulePaths(options: { rotation: GlobeRotation; viewport: { width: number; height: number; zoom: number } }): string[] {
  const latitudeLines = [-60, -30, 0, 30, 60].map((latitude) =>
    Array.from({ length: 73 }, (_, index) => ({
      latitude,
      longitude: -180 + (index / 72) * 360
    }))
  );
  const longitudeLines = [-120, -60, 0, 60, 120, 180].map((longitude) =>
    Array.from({ length: 37 }, (_, index) => ({
      latitude: -90 + (index / 36) * 180,
      longitude
    }))
  );

  return [...latitudeLines, ...longitudeLines]
    .map((line) =>
      projectCoordinateLine({
        coordinates: line,
        rotation: options.rotation,
        viewport: options.viewport
      })
    )
    .filter((pathData): pathData is string => Boolean(pathData));
}

function skiaCirclePath(cx: number, cy: number, radius: number): string {
  return `M${cx - radius} ${cy} A${radius} ${radius} 0 1 0 ${cx + radius} ${cy} A${radius} ${radius} 0 1 0 ${cx - radius} ${cy} Z`;
}

function globeRadius(size: { width: number; height: number }, zoom: number): number {
  return (Math.min(size.width, size.height) / 2) * 0.84 * zoom;
}

export function routeFitZoom(cameraFit: { mode: string; angularSpan: number }): number {
  if (cameraFit.mode === "inspection-fit") return 1.8;
  if (cameraFit.angularSpan <= 0) return 1.8;

  const routeCanvasFill = 0.8;
  const globeRadiusRatio = 0.84;
  const angularProjection = Math.max(0.18, Math.sin(cameraFit.angularSpan));
  return clamp((routeCanvasFill / globeRadiusRatio) / angularProjection, 1.25, 2.15);
}

function normalizeLongitude(value: number): number {
  if (value > 180) return normalizeLongitude(value - 360);
  if (value < -180) return normalizeLongitude(value + 360);
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const styles = StyleSheet.create({
  mapSurface: {
    height: 380,
    borderRadius: 8,
    backgroundColor: "#070817",
    overflow: "hidden"
  },
  globe: {
    flex: 1
  },
  interactionLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 2,
    elevation: 2
  },
  mapControls: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 8,
    elevation: 8
  },
  mapControl: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#37394c",
    backgroundColor: "rgba(24, 26, 41, 0.86)"
  },
  mapControlTop: {
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8
  },
  mapControlBottom: {
    marginTop: -1,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8
  },
  mapResetControl: {
    marginTop: 10,
    borderRadius: 8
  },
  mapControlPressed: {
    backgroundColor: "#2c2447"
  },
  mapControlText: {
    color: "#c084fc",
    fontSize: 24,
    fontWeight: "700"
  },
  tooltip: {
    position: "absolute",
    left: 12,
    bottom: 12,
    maxWidth: "76%",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#353254",
    backgroundColor: "rgba(13, 13, 32, 0.9)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    zIndex: 6,
    elevation: 6
  },
  tooltipName: {
    color: "#f4fffb",
    fontSize: 16,
    fontWeight: "800"
  },
  tooltipMeta: {
    marginTop: 2,
    color: "#c4b5fd",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize"
  },
  geometryNotice: {
    position: "absolute",
    right: 12,
    bottom: 12,
    maxWidth: "56%",
    borderRadius: 8,
    backgroundColor: "rgba(21, 21, 40, 0.82)",
    paddingHorizontal: 10,
    paddingVertical: 8,
    zIndex: 6,
    elevation: 6
  },
  geometryNoticeText: {
    color: "#a8acc8",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right"
  }
});
