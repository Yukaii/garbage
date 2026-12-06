import { type CSSProperties, useEffect, useRef, useState, useMemo, useCallback } from 'react';
import MapLibre, { Source, Layer, Popup, NavigationControl, Marker } from 'react-map-gl/maplibre';
import type { MapRef, LayerProps, StyleSpecification } from 'react-map-gl/maplibre';
import type { CollectionType, UnifiedTrashCollectionPoint } from './types';
import {
  formatTime,
  getPointStatus,
  truckStop,
  groupPointsIntoRoutes,
  compareRouteOrder,
  getCitiesInViewport,
  MIN_DATA_LOAD_ZOOM,
} from './api';
import { useRouteGeometry } from './hooks/useRouteGeometry';
import { useLiveTrucks } from './hooks/useLiveTrucks';
import { isLiveCity, LIVE_CITIES, type LiveCity } from './live/feeds';
import { findRouteTruck, liveTruckStop, minutesSince, routeKeysByVehicle, shortPlace } from './live/join';
import { estimateTruckPosition } from './live/estimate';
import { BIN_COLOR, registerMapIcons } from './utils/mapIcons';
import { useStreetBins, useStreetBinsGuided, useStreetBinsSetting } from './hooks/useStreetBins';
import { streetBinsGeoJson, type StreetBin } from './utils/streetBins';
import { positionOnRoute, snapStopsToLine, type StopSnap } from './utils/routeLine';
import type { TaipeiClock } from './utils/taipeiTime';
import { nextServiceDay, typesOn } from './cities/schedule';
import { useI18n } from './i18n';
import type { City } from './cities/cityRegistry';
import { useStopText } from './i18n/stopTranslations';
import { StopTextLine } from './StopTextLine';
import { localizeMapLabels } from './utils/mapLabels';
import { Navigation, Route, X, Star, Share2, ChevronRight, Trash2 } from 'lucide-react';
import RouteSelector from './RouteSelector';
import { applyMapPalette, MAP_PALETTE } from './utils/mapPalette';
import RouteTimeline, { isStopPassed, truckSummary } from './RouteTimeline';
import { STATUS_COLORS, StatusLabel, StopHeadline } from './StopStatus';
import { sharePoint, getPointIdFromUrl, clearPointFromUrl } from './utils/share';
import { canAddToCalendar } from './utils/calendar';
import { AddToCalendarButton, AddToCalendarPanel } from './AddToCalendar';
import { track } from './utils/analytics';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';

// maplibre-gl v6 no longer inlines its worker; it must be bundled and registered explicitly.
setWorkerUrl(maplibreWorkerUrl);

// Hook to detect if user is on desktop
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 768);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isDesktop;
}

interface MapComponentProps {
  points: UnifiedTrashCollectionPoint[];
  darkMode: boolean;
  onMapLoaded?: () => void;
  selectedRoute?: string | null; // routeKey to highlight
  onRouteSelect?: (routeKey: string | null) => void;
  onViewportChange?: (bounds: { north: number; south: number; east: number; west: number }, zoom: number) => void;
  /** Taiwan time and weekday (App owns the clock; debug time overrides its minutes). */
  clock: TaipeiClock;
  // Favorites feature props
  starredPointIds?: string[];
  onToggleStar?: (pointId: string) => void;
  // Starred list panel
  isStarredListOpen?: boolean;
  onCloseStarredList?: () => void;
  allPoints?: UnifiedTrashCollectionPoint[]; // All points for starred list lookup
}

type MapStyleType = 'street' | 'satellite';

const TYPE_CHIP_CLASSES: Record<CollectionType, string> = {
  garbage: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
  recycling: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  foodscraps: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
};

// Minimum zoom level required to show time labels
const MIN_LABEL_ZOOM_DESKTOP = 16.5;
const MIN_LABEL_ZOOM_MOBILE = 17;
// Overview truck dots: below this a city's trucks are just noise
const TRUCK_MIN_ZOOM = 12;
// Street bins: dots from the data-load zoom, the bin glyph once there's room for it
const BIN_ICON_ZOOM = 15;
// First-time visitors at street level in Taipei are offered the (off by default) bin layer
const BIN_DISCOVERY_ZOOM = 14;

export default function MapComponent({ points, darkMode, onMapLoaded, selectedRoute, onRouteSelect, onViewportChange, clock, starredPointIds = [], onToggleStar, isStarredListOpen = false, onCloseStarredList, allPoints = [] }: MapComponentProps) {
  const isDesktop = useIsDesktop();
  const { t, locale } = useI18n();
  // Stop data in the visitor's language: English (en/ko) or Japanese kanji forms (ja)
  const stopCities = useMemo(() => [...new Set(points.map(point => point.source as City))], [points]);
  const stopText = useStopText(stopCities, locale);
  // Live GPS for the loaded cities that publish it (New Taipei, Taichung); everywhere else, and
  // whenever a feed is down, trucks are placed by the timetable and labelled as estimates
  const liveFeeds = useLiveTrucks(stopCities);
  const liveFeedFor = (source: string) => {
    if (!isLiveCity(source) || !stopCities.includes(source)) return null;
    const state = liveFeeds[source];
    return state?.status === 'ok' ? state.feed : null;
  };
  const mapRef = useRef<MapRef>(null);
  const [popupInfo, setPopupInfo] = useState<UnifiedTrashCollectionPoint | null>(null);
  const [mapStyleType, setMapStyleType] = useState<MapStyleType>('street');
  const [isLocating, setIsLocating] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lng: number; lat: number } | null>(null);
  const [shareToast, setShareToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  // Calendar options on the stop card; closed again whenever another stop opens
  const [calendarOpen, setCalendarOpen] = useState(false);
  const popupId = popupInfo?.id;
  useEffect(() => {
    if (popupId !== undefined) setCalendarOpen(false);
  }, [popupId]);
  const hasHandledSharedPoint = useRef(false);
  // Camera moves are dropped until MapLibre has mounted, so shared links wait for onLoad
  const [isMapReady, setIsMapReady] = useState(false);

  const currentTimeMinutes = clock.minutes;
  const hasNotifiedMapLoaded = useRef(false);
  const hasRequestedGeolocation = useRef(false);
  const [currentZoom, setCurrentZoom] = useState(11);
  const [viewportBounds, setViewportBounds] = useState<{
    north: number;
    south: number;
    east: number;
    west: number;
  } | null>(null);

  // Street trash bins (Taipei only so far): off by default (on for ?bins=1 links)
  const [binsShown, setBinsShown] = useStreetBinsSetting();
  const taipeiInView = viewportBounds !== null && getCitiesInViewport(viewportBounds, currentZoom).includes('taipei');
  // First-time guidance: a discovery callout on the button for visitors who haven't used it, a tip
  // on the bin card, and a callout the first time the layer is hidden (how to bring bins back)
  const [binsGuided, markBinsGuided] = useStreetBinsGuided();
  const binsDiscoverable = !binsShown && !binsGuided && taipeiInView && currentZoom >= BIN_DISCOVERY_ZOOM && !selectedRoute;
  // Fetched when shown, or to count the bins a first-time visitor is offered; never outside Taipei
  const streetBins = useStreetBins(taipeiInView && (binsShown || binsDiscoverable));
  const binsInView = viewportBounds
    ? streetBins.filter(bin => bin.lat >= viewportBounds.south && bin.lat <= viewportBounds.north && bin.lng >= viewportBounds.west && bin.lng <= viewportBounds.east).length
    : 0;
  const [binPopup, setBinPopup] = useState<StreetBin | null>(null);
  const [showBinsReenableHint, setShowBinsReenableHint] = useState(false);
  useEffect(() => {
    if (!showBinsReenableHint) return;
    const timer = setTimeout(() => setShowBinsReenableHint(false), 8000);
    return () => clearTimeout(timer);
  }, [showBinsReenableHint]);
  const binsVisible = binsShown && !selectedRoute;
  const binsGeoJson = streetBinsGeoJson(streetBins);
  // One card at a time: opening a stop closes the bin card
  useEffect(() => {
    if (popupInfo) setBinPopup(null);
  }, [popupInfo]);

  // Request geolocation permission on first load
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount (ref-guarded); later isDesktop changes must not re-prompt
  useEffect(() => {
    if (hasRequestedGeolocation.current || !navigator.geolocation) return;

    // Only request geolocation if there are no URL params (first time visit)
    const params = new URLSearchParams(window.location.search);
    if (params.has('lat') || params.has('lng') || params.has('zoom') || params.has('point')) {
      hasRequestedGeolocation.current = true;
      return;
    }

    hasRequestedGeolocation.current = true;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserLocation({ lng: longitude, lat: latitude });
        // Fly to user location on first load
        mapRef.current?.flyTo({
          center: [longitude, latitude],
          zoom: isDesktop ? MIN_LABEL_ZOOM_DESKTOP : MIN_LABEL_ZOOM_MOBILE,
          duration: 1200,
          essential: true,
        });
      },
      () => {
        // Denied or unavailable: keep the default view
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0,
      }
    );
  }, []);

  // Fly to a point, then open its popup once the camera has (mostly) arrived
  const flyToPoint = useCallback((point: UnifiedTrashCollectionPoint, duration = 800) => {
    mapRef.current?.flyTo({
      center: [parseFloat(point.longitude), parseFloat(point.latitude)],
      zoom: isDesktop ? MIN_LABEL_ZOOM_DESKTOP : MIN_LABEL_ZOOM_MOBILE,
      duration,
      essential: true,
      // Mobile route view: drop the stop lower so its card fits between the route header and the stop sheet
      offset: selectedRoute && !isDesktop ? [0, 80] : [0, 0],
    });
    setTimeout(() => setPopupInfo(point), duration + 100);
    // The starred list covers the map on mobile
    if (!isDesktop && onCloseStarredList) onCloseStarredList();
  }, [isDesktop, onCloseStarredList, selectedRoute]);

  // Handle shared point from URL
  useEffect(() => {
    if (hasHandledSharedPoint.current || !isMapReady || points.length === 0) return;

    const sharedPointId = getPointIdFromUrl();
    if (!sharedPointId) return;

    const sharedPoint = points.find(p => p.id === sharedPointId);
    if (sharedPoint) {
      hasHandledSharedPoint.current = true;
      flyToPoint(sharedPoint, 1200);
      // Clear the point from URL to avoid re-triggering
      clearPointFromUrl();
    }
  }, [points, flyToPoint, isMapReady]);

  // Base-map place and street names in the app's language, re-applied whenever the style reloads
  // (dark/light switch, satellite and back)
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !isMapReady) return;
    const apply = () => localizeMapLabels(map, locale);
    if (map.isStyleLoaded()) apply();
    map.on('style.load', apply);
    return () => {
      map.off('style.load', apply);
    };
  }, [isMapReady, locale]);

  // Tint the street map so the app's neutral panels stand apart from it (see utils/mapPalette.ts).
  // Re-applied whenever the style reloads: dark/light switch, satellite and back.
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !isMapReady) return;
    const apply = () => applyMapPalette(map, darkMode ? MAP_PALETTE.dark : MAP_PALETTE.light);
    if (map.isStyleLoaded()) apply();
    map.on('style.load', apply);
    return () => {
      map.off('style.load', apply);
    };
  }, [isMapReady, darkMode]);

  // Auto-hide share toast
  useEffect(() => {
    if (shareToast) {
      const timer = setTimeout(() => {
        setShareToast(null);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [shareToast]);

  // Compute starred points for the list view
  const pointsById = useMemo(
    () => new Map((allPoints.length > 0 ? allPoints : points).map(point => [point.id, point])),
    [allPoints, points],
  );
  const starredPoints = useMemo(
    () => starredPointIds.map(id => pointsById.get(id)).filter((p): p is UnifiedTrashCollectionPoint => p !== undefined),
    [starredPointIds, pointsById],
  );

  // Every route's ordered stops, so a stop can say where it sits and where the truck is
  const routesByKey = useMemo(() => groupPointsIntoRoutes([...pointsById.values()]), [pointsById]);
  const routeContext = (point: UnifiedTrashCollectionPoint) => {
    const key = `${point.source}-${point.route}`;
    const stops = routesByKey.get(key) ?? [];
    return { key, stops, index: stops.findIndex(stop => stop.id === point.id), truck: truckStop(stops, currentTimeMinutes) };
  };

  // Filter points based on selected route
  const filteredPoints = useMemo(() => {
    if (!selectedRoute) return points;
    return points.filter(point => `${point.source}-${point.route}` === selectedRoute);
  }, [points, selectedRoute]);

  // The selected route's stops in driving order, and where the truck is by the timetable
  const routeStops = useMemo(
    () => (selectedRoute ? [...filteredPoints].sort(compareRouteOrder) : []),
    [selectedRoute, filteredPoints],
  );
  // No truck on days the route isn't collected (e.g. Taipei's Wednesdays)
  const isRouteOffToday = routeStops.length > 0 && routeStops.every(stop => getPointStatus(stop, clock) === 'off');
  const routeTruck = isRouteOffToday ? null : truckStop(routeStops, currentTimeMinutes);
  const routeOffDayText = (() => {
    if (!isRouteOffToday) return undefined;
    const nextDay = nextServiceDay(routeStops[0].schedule, clock.weekday);
    return nextDay ? t.route.offTodayNext(t.weekday(nextDay)) : t.route.offToday;
  })();
  const [sheetHeight, setSheetHeight] = useState(0);

  // Road-following geometry for the selected route (null → straight-line fallback below)
  const routeGeometry = useRouteGeometry(filteredPoints, !!selectedRoute);

  // Each truck/trip's line with that trip's stops matched to it (indexed by route position), so
  // the truck can follow the roads. Lines without a trip tag (one truck) take every stop.
  const routeLines = useMemo(() => {
    if (!routeGeometry || routeStops.length === 0) return [];
    return routeGeometry.features.map(feature => {
      const carSeq = feature.properties.carSeq;
      const indices = routeStops.flatMap((stop, index) => (!carSeq || stop.carSeq === carSeq ? [index] : []));
      const matched = snapStopsToLine(
        feature.geometry.coordinates,
        indices.map(index => [parseFloat(routeStops[index].longitude), parseFloat(routeStops[index].latitude)] as [number, number]),
      );
      const snaps: StopSnap[] = [];
      indices.forEach((index, k) => {
        snaps[index] = matched[k];
      });
      return { line: feature.geometry.coordinates, snaps };
    });
  }, [routeGeometry, routeStops]);

  // Where the timetable puts the selected route's truck: on the route line between stops when
  // there is one, otherwise straight between them. Null before the first stop, after the last,
  // and between trips (the header says so).
  const truckPosition = useMemo(() => {
    const position = estimateTruckPosition(routeStops, clock);
    if (!position) return null;
    const { segment } = position;
    const onLine = segment ? positionOnRoute(routeLines, segment.from, segment.to, segment.ratio) : null;
    return onLine ? { lng: onLine[0], lat: onLine[1] } : { lng: position.lng, lat: position.lat };
  }, [routeStops, clock, routeLines]);

  // The selected route's truck by GPS, when its city has a live feed and the truck is reporting.
  // It then replaces the estimate: the marker sits at the GPS fix, and stop progress comes from
  // the stop it's at or heading to (the timetable's when it's away from every stop).
  const routeSource = routeStops[0]?.source;
  const routeFeed = routeSource ? liveFeedFor(routeSource) : null;
  const liveTruck = routeFeed
    ? findRouteTruck(routeStops, routeFeed.trucks, truckPosition ? [truckPosition.lng, truckPosition.lat] : null)
    : null;
  const liveStop = liveTruck ? liveTruckStop(routeStops, liveTruck, routeTruck?.index ?? 0) : null;
  // GPS away from every stop (a long hop, or done and heading back): keep the timetable's
  // progress, but it isn't collecting at a stop, whatever the timetable says
  const shownTruck = liveStop ?? (liveTruck && routeTruck?.atStop ? { ...routeTruck, atStop: false } : routeTruck);
  const liveSummary = (() => {
    if (!liveTruck) return null;
    if (!liveStop) return liveTruck.location ? t.live.near(shortPlace(liveTruck.location)) : t.live.moving;
    return liveStop.atStop
      ? t.route.atStop(liveStop.index + 1, stopText.name(routeStops[liveStop.index]).text)
      : t.live.headingTo(liveStop.index + 1);
  })();
  const liveUpdated = liveTruck && routeFeed ? t.live.updated(minutesSince(liveTruck.time, Date.parse(routeFeed.fetchedAt))) : '';
  const truckNote = liveTruck
    ? t.live.liveNote(t.live.agencies[routeSource as LiveCity], liveUpdated)
    : t.live.estimateNote;

  // Track once per opened route view when a truck marker (live GPS or timetable estimate) is shown
  const lastTrackedTruckRouteRef = useRef<string | null>(null);
  const routeFeedSettled = !routeSource || !isLiveCity(routeSource) || liveFeeds[routeSource] !== undefined;
  const hasVisibleRouteTruck = Boolean(liveTruck || truckPosition);
  const routeTruckSource: 'live' | 'estimate' = liveTruck ? 'live' : 'estimate';
  useEffect(() => {
    if (!selectedRoute) {
      lastTrackedTruckRouteRef.current = null;
      return;
    }
    if (!routeSource || !hasVisibleRouteTruck || !routeFeedSettled) return;
    if (lastTrackedTruckRouteRef.current === selectedRoute) return;
    lastTrackedTruckRouteRef.current = selectedRoute;
    track('view_live_truck', { city: routeSource, truck_source: routeTruckSource });
  }, [selectedRoute, routeSource, hasVisibleRouteTruck, routeFeedSettled, routeTruckSource]);

  const hasLiveForPoint = (point: UnifiedTrashCollectionPoint): boolean => {
    const feed = liveFeedFor(point.source);
    if (!feed) return false;
    const stops = routesByKey.get(`${point.source}-${point.route}`) ?? [point];
    return findRouteTruck(stops, feed.trucks, null) !== null;
  };

  const trackSelectPoint = (point: UnifiedTrashCollectionPoint) => {
    track('select_point', { city: point.source, has_live: hasLiveForPoint(point) });
  };

  const openRoute = (routeKey: string, entry: 'popup' | 'route_list' | 'truck_marker') => {
    if (routeKey !== selectedRoute) {
      const city = routesByKey.get(routeKey)?.[0]?.source;
      track('open_route_view', { city, entry });
    }
    onRouteSelect?.(routeKey);
  };

  // Overview: every truck out on its route now. GPS dots for cities whose feed is up, timetable
  // estimates (drawn hollow) for the rest. Tapping one opens its route.
  const vehicleRoutes = useMemo(() => routeKeysByVehicle(routesByKey), [routesByKey]);
  // React Compiler memoises this (see AGENTS.md), so no useMemo around the liveFeedFor closure
  const truckGeoJson = (() => {
    if (selectedRoute) return null;
    const feature = ([lng, lat]: [number, number], kind: 'live' | 'estimate', routeKey: string) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [lng, lat] },
      properties: { kind, routeKey },
    });
    const features: ReturnType<typeof feature>[] = [];
    const liveSources = new Set<string>();
    for (const city of LIVE_CITIES) {
      const feed = liveFeedFor(city);
      if (!feed) continue;
      liveSources.add(city);
      for (const truck of feed.trucks) {
        features.push(feature([truck.lng, truck.lat], 'live', vehicleRoutes.get(`${city}|${truck.key}`) ?? ''));
      }
    }
    for (const [routeKey, stops] of routesByKey) {
      if (!stops[0] || liveSources.has(stops[0].source)) continue;
      const position = estimateTruckPosition(stops, clock);
      if (position) features.push(feature([position.lng, position.lat], 'estimate', routeKey));
    }
    return { type: 'FeatureCollection' as const, features };
  })();
  // The legend names only the kinds of truck on screen
  const truckKinds = new Set(
    truckGeoJson?.features
      .filter(({ geometry: { coordinates: [lng, lat] } }) =>
        viewportBounds ? lat >= viewportBounds.south && lat <= viewportBounds.north && lng >= viewportBounds.west && lng <= viewportBounds.east : true,
      )
      .map(feature => feature.properties.kind),
  );

  // Bins on screen (the legend names them only when some are in view)
  const showBinLegend = binsVisible && currentZoom >= MIN_DATA_LOAD_ZOOM && binsInView > 0;

  // Auto-fit bounds when route is selected
  useEffect(() => {
    if (selectedRoute && filteredPoints.length > 0 && mapRef.current) {
      const bounds = filteredPoints.reduce(
        (acc, point) => {
          const lng = parseFloat(point.longitude);
          const lat = parseFloat(point.latitude);
          return {
            minLng: Math.min(acc.minLng, lng),
            maxLng: Math.max(acc.maxLng, lng),
            minLat: Math.min(acc.minLat, lat),
            maxLat: Math.max(acc.maxLat, lat),
          };
        },
        {
          minLng: Infinity,
          maxLng: -Infinity,
          minLat: Infinity,
          maxLat: -Infinity,
        }
      );

      mapRef.current.fitBounds(
        [
          [bounds.minLng, bounds.minLat],
          [bounds.maxLng, bounds.maxLat],
        ],
        {
          // Keep stops clear of the route panel (desktop) or header card and stop sheet (mobile)
          padding: isDesktop ? { top: 60, bottom: 60, left: 400, right: 70 } : { top: 130, bottom: 230, left: 40, right: 40 },
          duration: 800,
        }
      );
    }
  }, [selectedRoute, filteredPoints, isDesktop]);

  // Convert points to GeoJSON with time status (memoized to prevent unnecessary re-renders)
  const geojson = useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: filteredPoints.map((point) => {
      const timeStatus = getPointStatus(point, clock);
      const isInSelectedRoute = !selectedRoute || `${point.source}-${point.route}` === selectedRoute;
      const isStarred = starredPointIds.includes(point.id);
      return {
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [parseFloat(point.longitude), parseFloat(point.latitude)],
        },
        properties: {
          id: point.id,
          district: point.district,
          village: point.village,
          location: point.location,
          route: point.route,
          arrivalTime: point.arrivalTime,
          departureTime: point.departureTime,
          arrivalTimeFormatted: formatTime(point.arrivalTime),
          departureTimeFormatted: formatTime(point.departureTime),
          timeStatus: timeStatus,
          isInSelectedRoute: isInSelectedRoute,
          isStarred: isStarred,
        },
      };
    }),
  }), [filteredPoints, clock, selectedRoute, starredPointIds]);

  // Create route line GeoJSON for selected route
  // Use Valhalla geometry if available, otherwise fall back to straight-line connection
  const routeLineGeoJson = useMemo(() => {
    if (!selectedRoute || filteredPoints.length === 0) return null;

    // If we have fetched route geometry from Valhalla, use it
    if (routeGeometry && routeGeometry.features.length > 0) {
      return routeGeometry;
    }

    // Fallback: create straight-line connection between points
    const sortedPoints = [...filteredPoints].sort(compareRouteOrder);

    return {
      type: 'FeatureCollection' as const,
      features: [{
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: sortedPoints.map(point => [
            parseFloat(point.longitude),
            parseFloat(point.latitude)
          ]),
        },
        properties: {
          route: selectedRoute,
        },
      }],
    };
  }, [selectedRoute, filteredPoints, routeGeometry]);

  // Points in the viewport that get a time label at close zoom (the route view numbers its stops instead)
  const visiblePoints = useMemo(() => {
    if (selectedRoute) return [];

    // Determine minimum zoom based on device type
    const minZoom = isDesktop ? MIN_LABEL_ZOOM_DESKTOP : MIN_LABEL_ZOOM_MOBILE;

    // Otherwise, only show at close zoom levels
    if (!viewportBounds || currentZoom < minZoom) return [];

    return filteredPoints.filter((point) => {
      const lat = parseFloat(point.latitude);
      const lng = parseFloat(point.longitude);
      return (
        lat >= viewportBounds.south &&
        lat <= viewportBounds.north &&
        lng >= viewportBounds.west &&
        lng <= viewportBounds.east
      );
    });
  }, [filteredPoints, viewportBounds, currentZoom, selectedRoute, isDesktop]);

  // Cluster layer styles - monotone black/gray design (memoized to prevent re-renders)
  const clusterLayer: LayerProps = useMemo(() => ({
    id: 'clusters',
    type: 'circle',
    source: 'trash-points',
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': ['step', ['get', 'point_count'], '#4a4a4a', 10, '#333333', 30, '#1a1a1a'],
      'circle-radius': ['step', ['get', 'point_count'], 20, 10, 30, 30, 40],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#fff',
    },
  }), []);

  const clusterCountLayer: LayerProps = useMemo(() => ({
    id: 'cluster-count',
    type: 'symbol',
    source: 'trash-points',
    filter: ['has', 'point_count'],
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-size': 14,
      'text-allow-overlap': true,
    },
    paint: {
      'text-color': '#ffffff',
      'text-halo-color': '#000000',
      'text-halo-width': 1,
    },
  }), []);

  // Color-code unclustered points by time status (memoized to prevent re-renders)
  // Starred points get a gold/yellow stroke
  const unclusteredPointLayer: LayerProps = useMemo(() => ({
    id: 'unclustered-point',
    type: 'circle',
    source: 'trash-points',
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': [
        'match',
        ['get', 'timeStatus'],
        'active', '#22c55e',    // Green for active
        'upcoming', '#eab308',  // Yellow for upcoming
        'past', '#a3a3a3',      // Gray for past
        'off', '#d4d4d4',       // Light gray: not collected today
        '#1a1a1a'               // Default black
      ],
      'circle-radius': [
        'case',
        ['get', 'isStarred'],
        ['match', ['get', 'timeStatus'], 'active', 14, 10], // Larger for starred
        ['match', ['get', 'timeStatus'], 'active', 12, 8]   // Normal size
      ],
      'circle-stroke-width': [
        'case',
        ['get', 'isStarred'],
        4,                      // Thicker stroke for starred
        ['match', ['get', 'timeStatus'], 'active', 3, 2] // Normal stroke
      ],
      'circle-stroke-color': [
        'case',
        ['get', 'isStarred'],
        '#f59e0b',              // Gold/amber stroke for starred
        ['match', ['get', 'timeStatus'], 'active', '#22c55e', '#fff'] // Normal colors
      ],
      'circle-opacity': [
        'match',
        ['get', 'timeStatus'],
        'active', 0.9,          // More visible for active
        'off', 0.45,            // Fade stops not collected today
        0.8                     // Normal opacity
      ],
    },
  }), []);

  const [cursor, setCursor] = useState<string>('auto');

  const onMouseEnter = () => setCursor('pointer');
  const onMouseLeave = () => setCursor('auto');

  // Handle sharing a point
  const handleShare = useCallback(async (point: UnifiedTrashCollectionPoint) => {
    const pointName = `${[point.district, point.village].filter(Boolean).join(' ')} (${point.location})`;
    const result = await sharePoint(point.id, pointName, t.share);
    if (result.success) {
      track('share', {
        method: result.method === 'share' ? 'web_share' : result.method,
        city: point.source,
      });
    }
    setShareToast({
      message: result.message,
      type: result.success ? 'success' : 'error',
    });
  }, [t]);

  const handleMapClick = (event: any) => {
    const features = event.features;
    if (!features || features.length === 0) return;

    const feature = features[0];

    if (feature.layer.id === 'street-bins-circle') {
      const bin = streetBins.find(b => b.id === feature.properties.id);
      if (bin) {
        track('select_street_bin', { kind: bin.kind, district: bin.district });
        setPopupInfo(null);
        setBinPopup(bin);
      }
      return;
    }

    // A truck opens its route (GPS trucks we can't match to a route have none)
    if (feature.layer.id === 'trucks-circle') {
      if (feature.properties.routeKey) openRoute(feature.properties.routeKey, 'truck_marker');
      return;
    }

    // Handle cluster click
    if (feature.layer.id === 'clusters') {
      const clusterId = feature.properties.cluster_id;
      const source: any = mapRef.current?.getMap().getSource('trash-points');

      source.getClusterExpansionZoom(clusterId, (err: any, zoom: number) => {
        if (err) return;
        mapRef.current?.flyTo({
          center: feature.geometry.coordinates,
          zoom: zoom,
          duration: 500,
        });
      });
    }

    // Handle point click
    if (feature.layer.id === 'unclustered-point') {
      const point = filteredPoints.find((p) => p.id === feature.properties.id);
      if (point) {
        trackSelectPoint(point);
        setPopupInfo(point);
      }
    }
  };

  // Map style based on style type and dark mode
  const getMapStyle = (): StyleSpecification | string => {
    if (mapStyleType === 'satellite') {
      // Using satellite imagery with labels overlay for better navigation
      return {
        version: 8,
        glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
        sources: {
          'satellite-tiles': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            attribution: '&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
          },
          'labels-tiles': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            attribution: '&copy; Esri'
          }
        },
        layers: [
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite-tiles',
            minzoom: 0,
            maxzoom: 22
          },
          {
            id: 'labels-layer',
            type: 'raster',
            source: 'labels-tiles',
            minzoom: 0,
            maxzoom: 22
          }
        ]
      };
    }
    return darkMode
      ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
      : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
  };

  // Handle geolocation
  const handleLocate = () => {
    if (!navigator.geolocation) {
      alert(t.stop.noGeolocation);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserLocation({ lng: longitude, lat: latitude });
        mapRef.current?.flyTo({
          center: [longitude, latitude],
          zoom: isDesktop ? MIN_LABEL_ZOOM_DESKTOP : MIN_LABEL_ZOOM_MOBILE,
          duration: 800,
          essential: true,
        });
        setIsLocating(false);
      },
      (error) => {
        console.error('定位錯誤:', error);
        alert(t.stop.locateFailed);
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0,
      }
    );
  };

  // Toggle map style
  const toggleMapStyle = () => {
    setMapStyleType(prev => prev === 'street' ? 'satellite' : 'street');
  };

  const toggleStreetBins = (source: 'button' | 'card' | 'discovery' = 'button') => {
    const next = !binsShown;
    setBinsShown(next);
    if (!next) setBinPopup(null);
    track('toggle_street_bins', { enabled: next, source });
    // The first time bins are hidden, point at the button that brings them back
    setShowBinsReenableHint(!next && !binsGuided);
    markBinsGuided();
    // Turned on somewhere with no data: say why nothing appears
    if (next && !taipeiInView) setShareToast({ message: t.bins.taipeiOnly, type: 'success' });
  };

  // One callout beside the bin button at a time: after a first hide, how to bring bins back;
  // otherwise, for a first-time visitor with bins in view, an offer to show them
  const binsDiscoveryShown = binsDiscoverable && binsInView > 0;
  const binsCallout = showBinsReenableHint
    ? { message: t.bins.reenableHint, actions: [{ label: t.bins.dismiss, onClick: () => setShowBinsReenableHint(false) }] }
    : binsDiscoveryShown
      ? {
          message: t.bins.discover(binsInView),
          actions: [
            { label: t.bins.showAction, primary: true, onClick: () => toggleStreetBins('discovery') },
            {
              label: t.bins.notNow,
              onClick: () => {
                track('dismiss_street_bins_discovery');
                markBinsGuided();
              },
            },
          ],
        }
      : null;
  // Measure how often the offer is seen (once per page load), to compare with how often it's taken
  const discoveryTracked = useRef(false);
  useEffect(() => {
    if (!binsDiscoveryShown || discoveryTracked.current) return;
    discoveryTracked.current = true;
    track('view_street_bins_discovery');
  }, [binsDiscoveryShown]);

  const handleMapLoad = () => {
    // Before any layer mounts (child layer effects run before this component's), so the truck
    // layer finds its icons; the resolver also redraws them after style reloads
    const map = mapRef.current?.getMap();
    if (map) registerMapIcons(map);
    setIsMapReady(true);
    if (!hasNotifiedMapLoaded.current && onMapLoaded) {
      hasNotifiedMapLoaded.current = true;
      onMapLoaded();
    }
  };

  // Debounce timer for URL updates
  const urlUpdateTimerRef = useRef<NodeJS.Timeout | null>(null);

  const updateViewport = () => {
    const map = mapRef.current?.getMap();
    if (map) {
      const zoom = map.getZoom();
      setCurrentZoom(zoom);
      const bounds = map.getBounds();
      if (bounds) {
        const newBounds = {
          north: bounds.getNorth(),
          south: bounds.getSouth(),
          east: bounds.getEast(),
          west: bounds.getWest(),
        };
        setViewportBounds(newBounds);
        // Notify parent of viewport change with zoom level
        if (onViewportChange) {
          onViewportChange(newBounds, zoom);
        }
      }

      // Debounce URL updates to avoid interfering with touch events on mobile
      if (urlUpdateTimerRef.current) {
        clearTimeout(urlUpdateTimerRef.current);
      }

      urlUpdateTimerRef.current = setTimeout(() => {
        const center = map.getCenter();
        const params = new URLSearchParams(window.location.search);
        params.set('lat', center.lat.toFixed(6));
        params.set('lng', center.lng.toFixed(6));
        params.set('zoom', zoom.toFixed(2));

        // Use replaceState to avoid cluttering browser history
        const newUrl = `${window.location.pathname}?${params.toString()}`;
        window.history.replaceState({}, '', newUrl);
      }, 500); // Wait 500ms after user stops moving before updating URL
    }
  };

  // Get initial view state from URL or use defaults
  const getInitialViewState = () => {
    const params = new URLSearchParams(window.location.search);
    const lat = params.get('lat');
    const lng = params.get('lng');
    const zoom = params.get('zoom');

    if (lat && lng && zoom) {
      return {
        longitude: parseFloat(lng),
        latitude: parseFloat(lat),
        zoom: parseFloat(zoom),
      };
    }

    // Default view (Taipei center)
    return {
      longitude: 121.5654,
      latitude: 25.033,
      zoom: 11,
    };
  };

  return (
    <div
      className="absolute h-full w-full"
      style={sheetHeight > 0 ? ({ '--route-sheet-height': `${sheetHeight}px` } as CSSProperties) : undefined}
    >
      <MapLibre
        ref={mapRef}
        initialViewState={getInitialViewState()}
        style={{ width: '100%', height: '100%' }}
        mapStyle={getMapStyle()}
        interactiveLayerIds={['clusters', 'unclustered-point', 'street-bins-circle', 'trucks-circle']}
        onClick={handleMapClick}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        cursor={cursor}
        onLoad={handleMapLoad}
        onMove={updateViewport}
        onZoomEnd={updateViewport}
      >
      <Source
        id="trash-points"
        type="geojson"
        data={geojson as any}
        cluster={!selectedRoute} // Disable clustering when route is selected
        clusterMaxZoom={14}
        clusterRadius={50}
      >
        {!selectedRoute && <Layer {...clusterLayer} />}
        {!selectedRoute && <Layer {...clusterCountLayer} />}
        <Layer {...unclusteredPointLayer} />
      </Source>

      {/* Street bins: always mounted (toggled by visibility) so they stay above stops and below trucks.
          Street bins are violet dots; venues (counts, approximate positions) are white with a violet ring. */}
      <Source id="street-bins" type="geojson" data={binsGeoJson}>
        <Layer
          id="street-bins-circle"
          type="circle"
          minzoom={MIN_DATA_LOAD_ZOOM}
          layout={{ visibility: binsVisible ? 'visible' : 'none' }}
          paint={{
            'circle-radius': [
              'interpolate', ['linear'], ['zoom'],
              12, ['match', ['get', 'kind'], 'venue', 4, 3],
              BIN_ICON_ZOOM, ['match', ['get', 'kind'], 'venue', 11, 9],
              18, ['match', ['get', 'kind'], 'venue', 14, 12],
            ],
            'circle-color': ['match', ['get', 'kind'], 'venue', '#ffffff', BIN_COLOR],
            'circle-stroke-color': ['match', ['get', 'kind'], 'venue', BIN_COLOR, '#ffffff'],
            'circle-stroke-width': ['match', ['get', 'kind'], 'venue', 2.5, 1.5],
          }}
        />
        <Layer
          id="street-bins-icon"
          type="symbol"
          minzoom={BIN_ICON_ZOOM}
          layout={{
            visibility: binsVisible ? 'visible' : 'none',
            'icon-image': ['match', ['get', 'kind'], 'venue', 'bin-violet', 'bin-white'],
            'icon-size': 0.85,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          }}
        />
        {/* Venue bin count beside the ring ("7"), so a venue pin isn't mistaken for a single bin */}
        <Layer
          id="street-bins-count"
          type="symbol"
          minzoom={BIN_ICON_ZOOM}
          filter={['==', ['get', 'kind'], 'venue']}
          layout={{
            visibility: binsVisible ? 'visible' : 'none',
            'text-field': ['to-string', ['get', 'count']],
            'text-size': 11,
            'text-offset': [1.5, -1.1],
            'text-allow-overlap': true,
          }}
          paint={{
            'text-color': '#ffffff',
            'text-halo-color': BIN_COLOR,
            'text-halo-width': 2,
          }}
        />
      </Source>

      {/* Overview trucks: solid green for GPS, white with a green ring for timetable estimates */}
      {truckGeoJson && truckGeoJson.features.length > 0 && (
        <Source id="trucks" type="geojson" data={truckGeoJson}>
          <Layer
            id="trucks-circle"
            type="circle"
            minzoom={TRUCK_MIN_ZOOM}
            paint={{
              'circle-radius': ['interpolate', ['linear'], ['zoom'], TRUCK_MIN_ZOOM, 8, 16, 13],
              'circle-color': ['match', ['get', 'kind'], 'live', '#16a34a', '#ffffff'],
              'circle-stroke-color': ['match', ['get', 'kind'], 'live', '#ffffff', '#16a34a'],
              'circle-stroke-width': 2,
            }}
          />
          <Layer
            id="trucks-icon"
            type="symbol"
            minzoom={TRUCK_MIN_ZOOM}
            layout={{
              'icon-image': ['match', ['get', 'kind'], 'live', 'truck-white', 'truck-green'],
              'icon-size': ['interpolate', ['linear'], ['zoom'], TRUCK_MIN_ZOOM, 0.75, 16, 1.1],
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            }}
          />
        </Source>
      )}

      {/* Route line layer */}
      {routeLineGeoJson && (
        <Source
          id="route-line"
          type="geojson"
          data={routeLineGeoJson as any}
        >
          <Layer
            id="route-line-layer"
            type="line"
            paint={{
              'line-color': '#3b82f6',
              'line-width': 4,
              'line-opacity': 0.8,
            }}
            layout={{
              'line-join': 'round',
              'line-cap': 'round',
            }}
          />
          {/* Animated line on top */}
          <Layer
            id="route-line-animated"
            type="line"
            paint={{
              'line-color': '#60a5fa',
              'line-width': 6,
              'line-opacity': 0.4,
              'line-dasharray': [0, 4, 3],
            }}
            layout={{
              'line-join': 'round',
              'line-cap': 'round',
            }}
          />
        </Source>
      )}

      {/* Route view: numbered stops in driving order instead of time labels, so they don't pile up */}
      {selectedRoute &&
        routeStops.map((point, index) => {
          // Grey out stops the truck has left, and every stop on a day the route is off
          const passed = (isRouteOffToday && !liveStop) || isStopPassed(index, shownTruck);
          const isTruckHere = shownTruck?.status === 'active' && shownTruck.atStop && shownTruck.index === index;
          const isNext = shownTruck?.status === 'active' && !shownTruck.atStop && shownTruck.index === index;
          const isStarred = starredPointIds.includes(point.id);
          return (
            <Marker
              key={point.id}
              longitude={parseFloat(point.longitude)}
              latitude={parseFloat(point.latitude)}
              anchor="center"
              style={{ zIndex: isNext || isTruckHere ? 3 : passed ? 1 : 2 }}
            >
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  trackSelectPoint(point);
                  setPopupInfo(point);
                }}
                aria-label={t.stop.pinLabel(index + 1, point.village, formatTime(point.arrivalTime))}
                className={`flex cursor-pointer items-center justify-center rounded-full font-bold tabular-nums shadow-md ${
                  isNext || isTruckHere ? 'h-7 w-7 text-xs' : 'h-[22px] w-[22px] text-[10px]'
                } ${
                  isTruckHere
                    ? 'bg-green-600 text-white'
                    : isNext
                      ? 'bg-amber-500 text-neutral-950'
                      : passed
                        ? 'bg-neutral-300 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-400'
                        : 'bg-white text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100'
                }`}
                style={{
                  border: isStarred ? '3px solid #f59e0b' : passed ? '1.5px solid rgba(0,0,0,0.15)' : '1.5px solid #0ea5e9',
                }}
              >
                {index + 1}
              </button>
            </Marker>
          );
        })}

      {/* Custom label markers for high zoom levels - only render visible points */}
      {visiblePoints.map((point) => {
        const timeStatus = getPointStatus(point, clock);
        const isActive = timeStatus === 'active';
        const bgColor = isActive ? '#16a34a' : timeStatus === 'upcoming' ? '#ca8a04' : timeStatus === 'off' ? '#a3a3a3' : '#525252';

        return (
          <Marker
            key={point.id}
            longitude={parseFloat(point.longitude)}
            latitude={parseFloat(point.latitude)}
            anchor="top"
            offset={[0, 12]}
          >
            <div className="relative flex items-center justify-center" style={{ pointerEvents: 'none' }}>
              {/* Wave animation for active stops */}
              {isActive && (
                <>
                  <div className="absolute -top-1 h-8 w-8 animate-ping rounded-full bg-green-500 opacity-20" style={{ animationDuration: '2s' }} />
                  <div className="absolute -top-1 h-6 w-6 animate-ping rounded-full bg-green-500 opacity-30" style={{ animationDuration: '1.5s', animationDelay: '0.3s' }} />
                </>
              )}

              <div
                onPointerDown={(e) => {
                  // Use pointerdown instead of click for better mobile response
                  e.stopPropagation();
                  trackSelectPoint(point);
                  setPopupInfo(point);
                }}
                className="relative z-10 cursor-pointer rounded-md px-1.5 py-0.5 text-center text-[11px] leading-tight font-bold whitespace-nowrap text-white tabular-nums"
                style={{
                  backgroundColor: bgColor,
                  border: isActive ? '2px solid rgba(34, 197, 94, 0.5)' : '1px solid rgba(0, 0, 0, 0.2)',
                  boxShadow: isActive ? '0 0 12px rgba(34, 197, 94, 0.6), 0 2px 6px rgba(0,0,0,0.35)' : '0 2px 6px rgba(0,0,0,0.35)',
                  pointerEvents: 'auto',
                }}
              >
                {formatTime(point.arrivalTime)} – {formatTime(point.departureTime)}
              </div>
            </div>
          </Marker>
        );
      })}

      {popupInfo && (() => {
        const timeStatus = getPointStatus(popupInfo, clock);
        const statusColor = STATUS_COLORS[timeStatus];
        const todaysTypes = typesOn(popupInfo.schedule, clock.weekday);
        const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${popupInfo.latitude},${popupInfo.longitude}`;
        const isPointStarred = starredPointIds.includes(popupInfo.id);
        const arrival = formatTime(popupInfo.arrivalTime);
        const departure = formatTime(popupInfo.departureTime);
        const route = routeContext(popupInfo);
        const isRouteShown = selectedRoute === route.key;

        return (
          <Popup
            longitude={parseFloat(popupInfo.longitude)}
            latitude={parseFloat(popupInfo.latitude)}
            anchor="bottom"
            maxWidth="none"
            focusAfterOpen={false}
            onClose={() => setPopupInfo(null)}
            closeButton={true}
            closeOnClick={false}
          >
            <div className="w-[272px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl text-neutral-900 dark:text-neutral-100">
              {/* Hero: status-tinted header led by the thing people check first, how long until the truck */}
              <div
                className="border-b px-4 pt-3.5 pb-3"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${statusColor}38, ${statusColor}0d)`,
                  borderColor: `${statusColor}40`,
                }}
              >
                <div className="pr-7">
                  <StatusLabel status={timeStatus} />
                </div>
                <div className="mt-1">
                  <StopHeadline point={popupInfo} clock={clock} />
                </div>

                <div className="mt-1.5 text-xs text-neutral-600 tabular-nums dark:text-neutral-400">
                  {t.stop.arriveLeave(arrival, departure)}
                </div>
              </div>

              <div className="px-4 pt-3 pb-4">
                <StopTextLine
                  as="h3"
                  value={stopText.title(popupInfo)}
                  className="m-0 text-[15px] leading-snug font-semibold text-neutral-900 dark:text-neutral-50"
                  originalClassName="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400"
                />
                <StopTextLine
                  as="p"
                  value={stopText.field(popupInfo, 'locations', popupInfo.location)}
                  className="m-0 mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300"
                  originalClassName="text-[11px] text-neutral-500 dark:text-neutral-400"
                />

                {(() => {
                  const label = (
                    <>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Route className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                        <span className="min-w-0 truncate font-semibold text-neutral-900 dark:text-neutral-100">{stopText.field(popupInfo, 'routes', popupInfo.route).text}</span>
                        {route.index >= 0 && (
                          <span className="shrink-0 text-neutral-500 tabular-nums dark:text-neutral-400">
                            · {t.stop.position(route.index + 1, route.stops.length)}
                          </span>
                        )}
                      </span>
                      {onRouteSelect && !isRouteShown && (
                        <span className="flex shrink-0 items-center text-[11px] text-neutral-500 dark:text-neutral-400">
                          {t.stop.viewRoute}
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </>
                  );
                  const rowClass = 'mt-2.5 flex w-full items-center justify-between gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-left text-xs dark:border-neutral-700/80';
                  return onRouteSelect && !isRouteShown ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPopupInfo(null);
                        openRoute(route.key, 'popup');
                      }}
                      className={`${rowClass} cursor-pointer bg-transparent transition-colors outline-none hover:border-neutral-300 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-400 dark:hover:border-neutral-600 dark:hover:bg-neutral-800`}
                    >
                      {label}
                    </button>
                  ) : (
                    <div className={rowClass}>{label}</div>
                  );
                })()}

                {todaysTypes.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {todaysTypes.map(type => (
                      <span key={type} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TYPE_CHIP_CLASSES[type]}`}>
                        {t.collectionTypes[type]}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action buttons row */}
                <div className="mt-3.5 flex items-center gap-2">
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('get_directions', { city: popupInfo.source })}
                    className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 text-xs font-semibold text-white no-underline transition-colors outline-none hover:bg-neutral-700 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-neutral-900"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>{t.stop.navigate}</span>
                  </a>
                  {onToggleStar && (
                    <button
                      type="button"
                      onClick={() => {
                        track(isPointStarred ? 'unstar_stop' : 'star_stop', { city: popupInfo.source });
                        onToggleStar(popupInfo.id);
                      }}
                      className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 ${
                        isPointStarred
                          ? 'border-amber-500 bg-amber-500 text-white hover:bg-amber-600'
                          : 'border-neutral-200 bg-transparent text-neutral-600 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-600 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-amber-500/60 dark:hover:bg-amber-950/40 dark:hover:text-amber-400'
                      }`}
                      title={isPointStarred ? t.stop.unstar : t.stop.star}
                      aria-label={isPointStarred ? t.stop.unstar : t.stop.star}
                      aria-pressed={isPointStarred}
                    >
                      <Star className="h-4 w-4" fill={isPointStarred ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  {canAddToCalendar(popupInfo) && (
                    <AddToCalendarButton open={calendarOpen} onToggle={() => setCalendarOpen(open => !open)} />
                  )}
                  <button
                    type="button"
                    onClick={() => handleShare(popupInfo)}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-neutral-200 bg-transparent text-neutral-600 transition-colors outline-none hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-400 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-50"
                    title={t.stop.share}
                    aria-label={t.stop.share}
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
                {calendarOpen && canAddToCalendar(popupInfo) && (
                  <AddToCalendarPanel
                    point={popupInfo}
                    locationText={stopText.field(popupInfo, 'locations', popupInfo.location)}
                    routeText={stopText.field(popupInfo, 'routes', popupInfo.route)}
                    onDownloaded={() => setShareToast({ message: t.calendar.downloaded, type: 'success' })}
                  />
                )}
              </div>
            </div>
          </Popup>
        );
      })()}

      {binPopup && !popupInfo && (
        <Popup
          longitude={binPopup.lng}
          latitude={binPopup.lat}
          anchor="bottom"
          maxWidth="none"
          focusAfterOpen={false}
          onClose={() => setBinPopup(null)}
          closeButton={true}
          closeOnClick={false}
        >
          <div className="w-[248px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl text-neutral-900 dark:text-neutral-100">
            <div className="border-b border-violet-200 bg-violet-50 px-4 pt-3.5 pb-3 dark:border-violet-900/60 dark:bg-violet-950/40">
              <div className="flex items-center gap-1.5 pr-7 text-xs font-semibold text-violet-700 dark:text-violet-300">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {binPopup.kind === 'venue' ? t.bins.venueTitle : t.bins.streetTitle}
                {binPopup.kind === 'venue' && binPopup.count !== undefined && (
                  <span className="font-normal text-violet-600/80 tabular-nums dark:text-violet-300/80">· {t.bins.venueCount(binPopup.count)}</span>
                )}
              </div>
              <h3 className="m-0 mt-1 text-[15px] leading-snug font-semibold text-neutral-900 dark:text-neutral-50">{binPopup.address}</h3>
              <p className="m-0 mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{binPopup.district}</p>
            </div>
            <div className="px-4 pt-3 pb-4">
              <p className="m-0 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                {binPopup.kind === 'venue' ? t.bins.venueNote : t.bins.householdBan}
              </p>
              {/* Until the toggle has been used once: where to turn this layer off and on */}
              {!binsGuided && (
                <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-neutral-100 px-2.5 py-2 text-[11px] leading-snug text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                  <span className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded bg-violet-600 text-white" aria-hidden="true">
                    <Trash2 className="h-2.5 w-2.5" />
                  </span>
                  <span>{t.bins.cardTip}</span>
                </div>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${binPopup.lat},${binPopup.lng}&travelmode=walking`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('get_directions', { city: 'taipei', target: 'street_bin' })}
                className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 text-xs font-semibold text-white no-underline transition-colors outline-none hover:bg-neutral-700 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white dark:focus-visible:ring-neutral-500 dark:focus-visible:ring-offset-neutral-900"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>{t.stop.navigate}</span>
              </a>
              <button
                type="button"
                onClick={() => toggleStreetBins('card')}
                className="mt-1.5 flex h-8 w-full cursor-pointer items-center justify-center rounded-lg bg-transparent text-xs font-medium text-neutral-500 transition-colors outline-none hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-400 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                {t.bins.hideLayer}
              </button>
            </div>
          </div>
        </Popup>
      )}

      {/* Truck: at its GPS fix when the city's feed has it, else where the timetable puts it */}
      {(liveTruck ?? truckPosition) && (
        <Marker
          longitude={liveTruck?.lng ?? truckPosition!.lng}
          latitude={liveTruck?.lat ?? truckPosition!.lat}
          anchor="center"
          // Above the numbered stop markers (z 1–3), including the stop it's parked at
          style={{ zIndex: 4 }}
        >
          <div className="relative flex items-center justify-center">
            {/* Pulsing ring: only for a real GPS fix, so an estimate doesn't look live */}
            {liveTruck && (
              <>
                <div className="absolute h-12 w-12 animate-ping rounded-full bg-green-500 opacity-30 motion-reduce:animate-none" />
                <div className="absolute h-10 w-10 rounded-full bg-green-500 opacity-50" />
              </>
            )}

            {/* Truck icon: solid for GPS, white with a dashed outline for an estimate */}
            <div
              className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-lg ${
                liveTruck
                  ? 'border-2 border-white bg-green-600 dark:border-neutral-900'
                  : 'border-2 border-dashed border-green-600 bg-white dark:bg-neutral-900'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className={`h-5 w-5 ${liveTruck ? 'text-white' : 'text-green-600 dark:text-green-400'}`}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                <path d="M15 18H9" />
                <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                <circle cx="17" cy="18" r="2" />
                <circle cx="7" cy="18" r="2" />
              </svg>
            </div>

            {/* Where it's headed, same wording as the route header, led by where the position comes from */}
            <div
              className={`absolute -bottom-8 left-1/2 -translate-x-1/2 rounded-lg px-2 py-0.5 text-xs font-semibold whitespace-nowrap shadow-md ${
                liveTruck ? 'bg-green-600 text-white' : 'border border-green-600/60 bg-white text-green-700 dark:bg-neutral-900 dark:text-green-400'
              }`}
            >
              {liveTruck
                ? `${t.live.gps} · ${liveSummary}`
                : `${t.live.estimate} · ${routeTruck ? truckSummary(routeStops, routeTruck, currentTimeMinutes, t, point => stopText.name(point).text) : ''}`}
            </div>
          </div>
        </Marker>
      )}

      {/* User Location Marker */}
      {userLocation && (
        <Marker
          longitude={userLocation.lng}
          latitude={userLocation.lat}
          anchor="center"
        >
          <div className="relative flex h-10 w-10 items-center justify-center">
            {/* Radio wave animations */}
            <div className="radio-wave absolute h-5 w-5 rounded-full bg-sky-500 opacity-60" />
            <div className="radio-wave absolute h-5 w-5 rounded-full bg-sky-500 opacity-60" style={{ animationDelay: '1s' }} />
            {/* Center dot */}
            <div
              className="relative z-10 h-3 w-3 rounded-full border-2 border-white bg-sky-500"
              style={{ boxShadow: '0 0 8px rgba(14, 165, 233, 0.8)' }}
            />
          </div>
        </Marker>
      )}

      <NavigationControl position="top-right" />
    </MapLibre>

    {/* What the overview's dots mean, so an estimate is never mistaken for GPS, nor a bin for a stop */}
    {!selectedRoute && ((truckKinds.size > 0 && currentZoom >= TRUCK_MIN_ZOOM) || showBinLegend) && (
      <div className="pointer-events-none absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full border border-neutral-200 bg-white/95 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap text-neutral-700 shadow-md backdrop-blur-md md:bottom-4 dark:border-neutral-800 dark:bg-neutral-900/95 dark:text-neutral-300">
        {truckKinds.has('live') && currentZoom >= TRUCK_MIN_ZOOM && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-green-600 ring-2 ring-white dark:ring-neutral-900" aria-hidden="true" />
            {t.live.gps}
          </span>
        )}
        {truckKinds.has('estimate') && currentZoom >= TRUCK_MIN_ZOOM && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-green-600 bg-white" aria-hidden="true" />
            {t.live.estimate}
          </span>
        )}
        {showBinLegend && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-neutral-900" style={{ backgroundColor: BIN_COLOR }} aria-hidden="true" />
            {t.bins.legend}
          </span>
        )}
      </div>
    )}

    {/* Route view: header, truck status and stop timeline */}
    {selectedRoute && routeStops.length > 0 && onRouteSelect && (
      <RouteTimeline
        stops={routeStops}
        truck={shownTruck}
        truckSource={liveTruck ? 'live' : 'estimate'}
        summaryOverride={liveSummary ?? undefined}
        truckNote={truckNote}
        offDayText={liveStop ? undefined : routeOffDayText}
        currentMinutes={currentTimeMinutes}
        starredPointIds={starredPointIds}
        isDesktop={isDesktop}
        onClose={() => onRouteSelect(null)}
        onStopClick={point => {
          trackSelectPoint(point);
          flyToPoint(point);
        }}
        onSheetHeightChange={setSheetHeight}
      />
    )}

    {/* Route Selector */}
    {onRouteSelect && (
      <RouteSelector
        points={points}
        selectedRoute={selectedRoute || null}
        onRouteSelect={routeKey => (routeKey ? openRoute(routeKey, 'route_list') : onRouteSelect(null))}
        darkMode={darkMode}
        viewportBounds={viewportBounds}
        mapStyleType={mapStyleType}
        onMapStyleToggle={toggleMapStyle}
        streetBinsShown={binsShown}
        onStreetBinsToggle={() => toggleStreetBins('button')}
        streetBinsCallout={binsCallout}
        onLocateClick={handleLocate}
        isLocating={isLocating}
      />
    )}

    {/* Starred List Panel */}
    {isStarredListOpen && (
      <div className="fixed inset-0 z-[60] md:absolute md:inset-auto md:top-3 md:right-14 md:bottom-auto md:left-auto md:z-40 md:max-h-[calc(100vh-8rem)] md:w-80">
        {/* Backdrop for mobile */}
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={onCloseStarredList}
        />
        {/* Panel */}
        <div className="absolute bottom-0 left-0 right-0 flex max-h-[80vh] flex-col overflow-hidden rounded-t-2xl border border-neutral-200 bg-white/95 shadow-2xl backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/95 md:relative md:bottom-auto md:max-h-[calc(100vh-8rem)] md:rounded-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/80 px-4 py-3 dark:border-neutral-800/80">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" fill="currentColor" />
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t.starred.title}
              </h3>
              <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-xs font-medium tabular-nums text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                {starredPoints.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseStarredList}
              aria-label={t.starred.close}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {/* List */}
          <div className="flex-1 space-y-1.5 overflow-y-auto px-2.5 pt-2.5 pb-[calc(0.625rem+var(--safe-bottom))] md:pb-2.5">
            {starredPoints.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Star className="mb-3 h-10 w-10 text-neutral-300 dark:text-neutral-700" />
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
                  {t.starred.empty}
                </p>
                <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
                  {t.starred.emptyHint}
                </p>
              </div>
            ) : (
              starredPoints.map((point) => {
                const timeStatus = getPointStatus(point, clock);
                const route = routeContext(point);
                // Truck progress only means something while it's still on its way to this stop
                const showTruck = timeStatus === 'upcoming' && route.index >= 0 && route.truck?.status === 'active';
                const truckIndex = route.truck?.index ?? 0;
                return (
                  <button
                    key={point.id}
                    type="button"
                    onClick={() => {
                      trackSelectPoint(point);
                      flyToPoint(point);
                    }}
                    className={`w-full cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-left transition-colors outline-none hover:border-neutral-300 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-neutral-400 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700 dark:hover:bg-neutral-800 ${
                      timeStatus === 'past' || timeStatus === 'off' ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusLabel status={timeStatus} />
                      <span className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {formatTime(point.arrivalTime)} – {formatTime(point.departureTime)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                        {stopText.name(point).text}
                        {point.village && (
                          <span className="ml-1 text-xs font-normal text-neutral-500 dark:text-neutral-400">{stopText.field(point, 'districts', point.district).text}</span>
                        )}
                      </span>
                      <span className="shrink-0 text-neutral-900 dark:text-neutral-100">
                        <StopHeadline point={point} clock={clock} size="sm" />
                      </span>
                    </div>
                    <p className="m-0 mt-0.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                      {stopText.field(point, 'routes', point.route).text} · {stopText.field(point, 'locations', point.location).text}
                    </p>
                    {showTruck && (
                      <>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, (truckIndex / Math.max(1, route.index)) * 100)}%`,
                              backgroundColor: STATUS_COLORS.upcoming,
                            }}
                          />
                        </div>
                        <p className="m-0 mt-1 text-[10px] text-neutral-500 tabular-nums dark:text-neutral-400">
                          {truckIndex === route.index
                            ? t.starred.truckHeadingHere
                            : (route.truck?.atStop ? t.starred.truckAt : t.starred.truckHeading)(truckIndex + 1, route.index + 1)}
                        </p>
                      </>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    )}

    {/* Share Toast */}
    {shareToast && (
      <div
        className={`absolute bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-2 text-xs font-semibold shadow-lg transition-all duration-300 ${
          shareToast.type === 'success'
            ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
            : 'bg-red-600 text-white'
        }`}
      >
        {shareToast.message}
      </div>
    )}
  </div>
  );
}
