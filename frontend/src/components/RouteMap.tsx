import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { RouteOption, Checkpoint, HeatmapData, HeatmapMetricMode } from '../types/routing';
import { getRiskHex, getRiskLabel, formatTimestamp, formatHoursElapsed } from '../utils/riskColors';
import { UnitSystem, formatSpeed, formatTemp, formatPrecip, formatDistance, weatherEmoji, bearingToCompass } from '../utils/units';
import { fetchNwsAlerts, type NwsAlertCollection } from '../api/nwsAlerts';
import { LiquidGlass } from './LiquidGlass';
import { Maximize2, AlertTriangle, ShieldAlert, Navigation, MapPin, Box } from 'lucide-react';

interface RouteMapProps {
  routes: RouteOption[];
  activeRouteId: string;
  onSelectRoute: (routeId: string) => void;
  selectedCheckpoint: Checkpoint | null;
  onSelectCheckpoint: (cp: Checkpoint | null) => void;
  forecastHour: number;
  showHeatmap: boolean;
  heatmapMetric: HeatmapMetricMode;
  heatmapData?: HeatmapData;
  isRightDeckOpen?: boolean;
  isBottomChartOpen?: boolean;
  mobileTab?: 'map' | 'dispatch' | 'routes';
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  units?: UnitSystem;
  onRouteFromHere?: (place: string) => void;
  onRouteToHere?: (place: string) => void;
}

const CARTO_DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export const RouteMap: React.FC<RouteMapProps> = ({
  routes,
  activeRouteId,
  onSelectRoute,
  selectedCheckpoint,
  onSelectCheckpoint,
  forecastHour,
  showHeatmap,
  heatmapMetric,
  heatmapData,
  isRightDeckOpen = true,
  isBottomChartOpen = true,
  mobileTab = 'map',
  isLoading = false,
  error = null,
  onRetry,
  units = 'imperial',
  onRouteFromHere,
  onRouteToHere,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef<boolean>(false);
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const initialFitDoneRef = useRef<boolean>(false);
  const [showNwsAlerts, setShowNwsAlerts] = useState<boolean>(true);
  const [is3dView, setIs3dView] = useState<boolean>(false);
  const [nwsAlerts, setNwsAlerts] = useState<NwsAlertCollection>({ type: 'FeatureCollection', features: [] });
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; lat: number; lon: number } | null>(null);

  const popupRef = useRef<maplibregl.Popup | null>(null);
  const alertPopupRef = useRef<maplibregl.Popup | null>(null);
  const truckMarkerRef = useRef<maplibregl.Marker | null>(null);
  const routeBadgeMarkersRef = useRef<maplibregl.Marker[]>([]);

  // Synchronized refs to eliminate race conditions between async network fetch & style load
  const routesRef = useRef<RouteOption[]>(routes);
  const heatmapDataRef = useRef<HeatmapData | undefined>(heatmapData);
  const activeRouteIdRef = useRef<string>(activeRouteId);
  const forecastHourRef = useRef<number>(forecastHour);
  const showHeatmapRef = useRef<boolean>(showHeatmap);
  const heatmapMetricRef = useRef<HeatmapMetricMode>(heatmapMetric);

  useEffect(() => { routesRef.current = routes; }, [routes]);
  useEffect(() => { heatmapDataRef.current = heatmapData; }, [heatmapData]);
  useEffect(() => { activeRouteIdRef.current = activeRouteId; }, [activeRouteId]);
  useEffect(() => { forecastHourRef.current = forecastHour; }, [forecastHour]);
  useEffect(() => { showHeatmapRef.current = showHeatmap; }, [showHeatmap]);
  useEffect(() => { heatmapMetricRef.current = heatmapMetric; }, [heatmapMetric]);

  const activeRoute = routes.find((r) => r.route_id === activeRouteId) || routes[0];
  const activeRouteRef = useRef<RouteOption | undefined>(activeRoute);
  useEffect(() => { activeRouteRef.current = activeRoute; }, [activeRoute]);

  const onSelectRouteRef = useRef(onSelectRoute);
  const onSelectCheckpointRef = useRef(onSelectCheckpoint);
  useEffect(() => { onSelectRouteRef.current = onSelectRoute; }, [onSelectRoute]);
  useEffect(() => { onSelectCheckpointRef.current = onSelectCheckpoint; }, [onSelectCheckpoint]);

  // Helper: Fit map bounds tightly to routes corridor with adaptive clearance for desktop & mobile
  const fitCorridorBounds = useCallback((instant = false) => {
    const map = mapRef.current;
    const currentRoutes = routesRef.current;
    if (!map || !currentRoutes || currentRoutes.length === 0) return;

    const container = map.getContainer();
    if (!container || container.clientWidth <= 0 || container.clientHeight <= 0) return;

    try {
      const bounds = new maplibregl.LngLatBounds();
      let hasCoords = false;
      for (const r of currentRoutes) {
        if (r.geometry && r.geometry.coordinates) {
          for (const coord of r.geometry.coordinates) {
            bounds.extend(coord as [number, number]);
            hasCoords = true;
          }
        }
      }
      if (hasCoords) {
        const containerW = container.clientWidth;
        const containerH = container.clientHeight;
        const isMobile = containerW < 1024;

        let leftPad = isMobile ? 16 : 70;
        let rightPad = isMobile ? 16 : (isRightDeckOpen ? 430 : 80);
        let topPad = isMobile ? 24 : 80;
        let bottomPad = isMobile ? (isBottomChartOpen ? 180 : 100) : (isBottomChartOpen ? 220 : 120);

        // Clamp padding to ensure at least 60px visible map canvas
        if (leftPad + rightPad >= containerW - 60) {
          const maxHorizontal = Math.max(10, Math.floor((containerW - 80) / 2));
          leftPad = Math.min(leftPad, maxHorizontal);
          rightPad = Math.min(rightPad, maxHorizontal);
        }
        if (topPad + bottomPad >= containerH - 60) {
          const maxVertical = Math.max(10, Math.floor((containerH - 80) / 2));
          topPad = Math.min(topPad, maxVertical);
          bottomPad = Math.min(bottomPad, maxVertical);
        }

        const duration = instant || !initialFitDoneRef.current ? 0 : 650;
        initialFitDoneRef.current = true;
        map.fitBounds(bounds, {
          padding: { top: topPad, bottom: bottomPad, left: leftPad, right: rightPad },
          maxZoom: 7.2,
          duration,
        });
      }
    } catch {
      // Ignore boundary errors
    }
  }, [isRightDeckOpen, isBottomChartOpen]);

  // Helper: compute truck coordinate & bearing at forecastHour along active route
  const getTruckPosition = useCallback((): { lat: number; lon: number; bearing: number; currentCp: Checkpoint } | null => {
    const currentActive = activeRouteRef.current;
    if (!currentActive || !currentActive.checkpoints || currentActive.checkpoints.length === 0) return null;
    const cps = currentActive.checkpoints;
    const calcBearing = (c1: Checkpoint, c2: Checkpoint) => {
      const toRad = Math.PI / 180;
      const dLon = (c2.lon - c1.lon) * toRad;
      const p1 = c1.lat * toRad;
      const p2 = c2.lat * toRad;
      const y = Math.sin(dLon) * Math.cos(p2);
      const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
      return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    };

    if (forecastHour <= cps[0].hours_from_departure) {
      return { lat: cps[0].lat, lon: cps[0].lon, bearing: cps[0].truck_bearing_deg ?? (cps[1] ? calcBearing(cps[0], cps[1]) : 90), currentCp: cps[0] };
    }
    const lastCp = cps[cps.length - 1];
    if (forecastHour >= lastCp.hours_from_departure) {
      return { lat: lastCp.lat, lon: lastCp.lon, bearing: lastCp.truck_bearing_deg ?? (cps.length > 1 ? calcBearing(cps[cps.length - 2], lastCp) : 90), currentCp: lastCp };
    }

    for (let i = 0; i < cps.length - 1; i++) {
      const c1 = cps[i];
      const c2 = cps[i + 1];
      if (forecastHour >= c1.hours_from_departure && forecastHour <= c2.hours_from_departure) {
        const span = c2.hours_from_departure - c1.hours_from_departure;
        const frac = span > 0 ? (forecastHour - c1.hours_from_departure) / span : 0;
        const lat = c1.lat + frac * (c2.lat - c1.lat);
        const lon = c1.lon + frac * (c2.lon - c1.lon);
        return { lat, lon, bearing: calcBearing(c1, c2), currentCp: frac > 0.5 ? c2 : c1 };
      }
    }
    return { lat: cps[0].lat, lon: cps[0].lon, bearing: 90, currentCp: cps[0] };
  }, [forecastHour]);

  // Render & update Heatmap Layer (60 FPS, updates GeoJSON source only, organic boundary feathering)
  const updateHeatmapLayer = useCallback((
    map: maplibregl.Map,
    hData: HeatmapData | undefined,
    currentRoutes: RouteOption[],
    hour: number,
    visible: boolean,
    metricMode: HeatmapMetricMode
  ) => {
    const source = map.getSource('corridor-heatmap') as maplibregl.GeoJSONSource | undefined;
    if (!source) return;

    if (!visible || !hData || !hData.points || hData.points.length === 0) {
      source.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    // Downsample route coordinates for fast corridor distance feathering
    const sampleCoords: [number, number][] = [];
    if (currentRoutes && currentRoutes.length > 0) {
      for (const r of currentRoutes) {
        const c = r.geometry?.coordinates;
        if (c) {
          const step = Math.max(1, Math.floor(c.length / 40));
          for (let i = 0; i < c.length; i += step) {
            sampleCoords.push(c[i] as [number, number]);
          }
        }
      }
    }

    const clampedHour = Math.max(0, Math.min(48, Math.round(hour)));
    const features: GeoJSON.Feature[] = hData.points
      .map((pt) => {
        let falloff = pt.falloff;
        if ((falloff === undefined || falloff === 1.0) && sampleCoords.length > 0) {
          let minDist2 = Infinity;
          const cosLat = Math.cos((pt.lat * Math.PI) / 180);
          for (const [rLon, rLat] of sampleCoords) {
            const dLat = pt.lat - rLat;
            const dLon = (pt.lon - rLon) * cosLat;
            const d2 = dLat * dLat + dLon * dLon;
            if (d2 < minDist2) minDist2 = d2;
          }
          const distDeg = Math.sqrt(minDist2);
          falloff = Math.max(0.0, Math.min(1.0, 1.0 - Math.pow(distDeg / 1.8, 1.6)));
        }
        falloff = falloff ?? 1.0;

        // Feather outer boundary to zero - eliminate rectangular box edges
        if (falloff <= 0.04) {
          return null;
        }

        const metric = pt.hourly[clampedHour] || pt.hourly[0];
        let weight = 0.2;

        if (metricMode === 'risk') {
          const baseRisk = (metric.risk_level - 1) / 4.0;
          const windFactor = Math.min(0.2, (metric.wind_mph / 60.0) * 0.2);
          weight = Math.max(0.14, baseRisk * 0.8 + 0.14 + windFactor);
        } else if (metricMode === 'wind') {
          weight = Math.max(0.12, Math.min(1.0, metric.wind_mph / 50.0));
        } else if (metricMode === 'precip') {
          const eqPrecip = metric.rain_in_hr + metric.snow_in_hr * 0.35;
          weight = eqPrecip > 0.01 ? Math.max(0.18, Math.min(1.0, eqPrecip / 0.5)) : 0.05;
        }

        const featheredWeight = weight * falloff;

        return {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [pt.lon, pt.lat],
          },
          properties: {
            weight: Math.max(0.02, Math.min(1.0, featheredWeight)),
            risk_level: metric.risk_level,
            wind_mph: metric.wind_mph,
            rain_in_hr: metric.rain_in_hr,
            snow_in_hr: metric.snow_in_hr,
          },
        };
      })
      .filter(Boolean) as GeoJSON.Feature[];

    source.setData({ type: 'FeatureCollection', features });
  }, []);

  // Render & update Routes Geometry, Segments, Checkpoints & On-Map Badges
  const updateRouteLayers = useCallback((
    map: maplibregl.Map,
    currentRoutes: RouteOption[],
    selectedRouteId: string
  ) => {
    if (!map || !currentRoutes || currentRoutes.length === 0) return;

    const currentActive = currentRoutes.find((r) => r.route_id === selectedRouteId) || currentRoutes[0];

    // A. Update secondary routes
    const secondarySource = map.getSource('secondary-routes') as maplibregl.GeoJSONSource | undefined;
    if (secondarySource) {
      const secondaryFeatures: GeoJSON.Feature[] = currentRoutes
        .filter((r) => r.route_id !== selectedRouteId)
        .map((r) => ({
          type: 'Feature',
          geometry: r.geometry as unknown as GeoJSON.Geometry,
          properties: {
            route_id: r.route_id,
            name: r.name,
            total_distance_miles: r.total_distance_miles,
          },
        }));
      secondarySource.setData({ type: 'FeatureCollection', features: secondaryFeatures });
    }

    // B. Update active route color-coded segments
    const activeSegmentsSource = map.getSource('active-route-segments') as maplibregl.GeoJSONSource | undefined;
    if (activeSegmentsSource && currentActive) {
      const segmentFeatures: GeoJSON.Feature[] = [];

      for (const cp of currentActive.checkpoints) {
        if (cp.segment_geometry && cp.segment_geometry.length >= 2) {
          segmentFeatures.push({
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: cp.segment_geometry,
            },
            properties: {
              index: cp.index,
              milepost: cp.milepost,
              overall_risk: cp.overall_risk,
              risk_color: getRiskHex(cp.overall_risk),
            },
          });
        }
      }

      if (segmentFeatures.length === 0 && currentActive.geometry) {
        segmentFeatures.push({
          type: 'Feature',
          geometry: currentActive.geometry as unknown as GeoJSON.Geometry,
          properties: {
            index: 0,
            overall_risk: currentActive.overall_route_risk,
            risk_color: getRiskHex(currentActive.overall_route_risk),
          },
        });
      }

      activeSegmentsSource.setData({ type: 'FeatureCollection', features: segmentFeatures });
    }

    // C. Update active route checkpoints
    const cpSource = map.getSource('active-checkpoints') as maplibregl.GeoJSONSource | undefined;
    if (cpSource && currentActive) {
      const cpFeatures: GeoJSON.Feature[] = currentActive.checkpoints.map((cp) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [cp.lon, cp.lat],
        },
        properties: {
          index: cp.index,
          milepost: cp.milepost,
          overall_risk: cp.overall_risk,
          risk_color: getRiskHex(cp.overall_risk),
        },
      }));
      cpSource.setData({ type: 'FeatureCollection', features: cpFeatures });
    }

    // D. Render On-Map Interstate Callout Badges with Smart Distance Maximization
    routeBadgeMarkersRef.current.forEach((m) => m.remove());
    routeBadgeMarkersRef.current = [];

    const placedBadgeCoords: [number, number][] = [];

    currentRoutes.forEach((r, idx) => {
      const coords = r.geometry?.coordinates;
      if (!coords || coords.length === 0) return;

      let chosenLon = coords[Math.floor(coords.length * 0.5)][0];
      let chosenLat = coords[Math.floor(coords.length * 0.5)][1];

      if (placedBadgeCoords.length === 0) {
        // First route: place near center (46% of path)
        const midIdx = Math.floor(coords.length * 0.46);
        chosenLon = coords[midIdx][0];
        chosenLat = coords[midIdx][1];
      } else {
        // Subsequent routes: test candidate points along [25% .. 75%] to maximize distance to existing badges
        let bestMinDist2 = -1;
        const startIdx = Math.floor(coords.length * 0.25);
        const endIdx = Math.floor(coords.length * 0.75);
        const step = Math.max(1, Math.floor((endIdx - startIdx) / 16));

        for (let i = startIdx; i <= endIdx; i += step) {
          const candLon = coords[i][0];
          const candLat = coords[i][1];
          const cosLat = Math.cos((candLat * Math.PI) / 180);

          let minDist2 = Infinity;
          for (const [pLon, pLat] of placedBadgeCoords) {
            const dLat = candLat - pLat;
            const dLon = (candLon - pLon) * cosLat;
            const d2 = dLat * dLat + dLon * dLon;
            if (d2 < minDist2) minDist2 = d2;
          }

          if (minDist2 > bestMinDist2) {
            bestMinDist2 = minDist2;
            chosenLon = candLon;
            chosenLat = candLat;
          }
        }
      }

      placedBadgeCoords.push([chosenLon, chosenLat]);

      const isSelected = r.route_id === selectedRouteId;
      const badgeEl = document.createElement('div');
      badgeEl.className = 'route-callout-badge cursor-pointer';
      badgeEl.style.width = 'max-content';
      badgeEl.style.maxWidth = '220px';
      badgeEl.style.position = 'absolute';
      badgeEl.style.whiteSpace = 'nowrap';
      badgeEl.style.pointerEvents = 'auto';
      badgeEl.innerHTML = `
        <div class="inline-flex items-center w-max max-w-[200px] whitespace-nowrap px-2 py-1 rounded border text-[10px] font-mono tabular-nums shadow-xl gap-1.5 transition-all select-none ${
          isSelected
            ? 'bg-[#0f172a] border-sky-400 text-sky-200 font-bold ring-2 ring-sky-400/50 scale-105 z-20'
            : 'bg-[#0b0f17]/95 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white z-10'
        }">
          <span class="text-sky-400 font-bold">#${idx + 1}</span>
          <span class="truncate max-w-[120px] font-sans">${r.name.replace(/^Via\s+/i, '')}</span>
          <span class="text-slate-500">•</span>
          <span>${r.travel_time_formatted}</span>
        </div>
      `;

      badgeEl.onclick = (e) => {
        e.stopPropagation();
        onSelectRoute(r.route_id);
      };

      const marker = new maplibregl.Marker({ element: badgeEl, anchor: 'center' })
        .setLngLat([chosenLon, chosenLat])
        .addTo(map);

      routeBadgeMarkersRef.current.push(marker);
    });
  }, [onSelectRoute]);

  const updateRouteLayersRef = useRef(updateRouteLayers);
  const updateHeatmapLayerRef = useRef(updateHeatmapLayer);
  const fitCorridorBoundsRef = useRef(fitCorridorBounds);
  useEffect(() => { updateRouteLayersRef.current = updateRouteLayers; }, [updateRouteLayers]);
  useEffect(() => { updateHeatmapLayerRef.current = updateHeatmapLayer; }, [updateHeatmapLayer]);
  useEffect(() => { fitCorridorBoundsRef.current = fitCorridorBounds; }, [fitCorridorBounds]);

  // 1. Initialize MapLibre GL Map Instance once container has non-zero size
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const initMap = () => {
      if (mapRef.current || container.clientWidth <= 0 || container.clientHeight <= 0) return;

      // Framed on Midwest freight corridor (Chicago - Denver) by default
      const map = new maplibregl.Map({
        container,
        style: CARTO_DARK_STYLE,
        center: [-96.2, 40.8],
        zoom: 5.2,
        attributionControl: false,
      });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-left');

    map.on('load', () => {
      mapLoadedRef.current = true;
      setIsMapReady(true);

      // A. Heatmap Radar Layer (448 points continuous meteorological field)
      map.addSource('corridor-heatmap', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'corridor-heatmap-layer',
        type: 'heatmap',
        source: 'corridor-heatmap',
        paint: {
          'heatmap-weight': ['get', 'weight'],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 8, 2.2],
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0.0, 'rgba(0, 0, 0, 0)',
            0.08, 'rgba(16, 185, 129, 0.35)',
            0.25, 'rgba(56, 189, 248, 0.45)',
            0.45, 'rgba(245, 158, 11, 0.60)',
            0.68, 'rgba(249, 115, 22, 0.78)',
            0.88, 'rgba(239, 68, 68, 0.88)',
            1.0, 'rgba(217, 70, 239, 0.95)',
          ],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 3, 38, 4, 52, 5, 68, 6, 88, 7, 110, 9, 140],
          'heatmap-opacity': 0.70,
        },
      });

      // A2. Live NWS Active Weather Alert Polygons
      map.addSource('nws-alerts', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'nws-alerts-fill',
        type: 'fill',
        source: 'nws-alerts',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.16,
        },
      });

      map.addLayer({
        id: 'nws-alerts-outline',
        type: 'line',
        source: 'nws-alerts',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 1.6,
          'line-dasharray': [2, 2],
          'line-opacity': 0.85,
        },
      });

      map.on('click', 'nws-alerts-fill', (e) => {
        if (!e.features || !e.features[0]) return;
        const p = e.features[0].properties || {};
        if (alertPopupRef.current) alertPopupRef.current.remove();
        alertPopupRef.current = new maplibregl.Popup({ closeButton: true, offset: 8 })
          .setLngLat(e.lngLat)
          .setHTML(`
            <div class="bg-[#0b0f17]/95 backdrop-blur-md text-slate-100 p-3 rounded-lg border border-slate-700 shadow-2xl max-w-xs text-xs font-sans">
              <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800">
                <span class="font-bold text-[11px]" style="color:${p.color || '#f59e0b'}">${p.event || 'NWS Alert'}</span>
                <span class="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">${p.severity || ''}</span>
              </div>
              <p class="mt-1.5 text-[11px] text-slate-200 leading-snug">${p.headline || ''}</p>
              ${p.areaDesc ? `<p class="mt-1 text-[10px] text-slate-400 line-clamp-2">${p.areaDesc}</p>` : ''}
            </div>
          `)
          .addTo(map);
      });

      map.on('contextmenu', (e) => {
        e.preventDefault();
        setCtxMenu({ x: e.point.x, y: e.point.y, lat: e.lngLat.lat, lon: e.lngLat.lng });
      });
      map.on('movestart', () => setCtxMenu(null));
      map.on('click', () => setCtxMenu(null));

      // B. Secondary Unselected Routes
      map.addSource('secondary-routes', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'secondary-routes-casing',
        type: 'line',
        source: 'secondary-routes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#070b11',
          'line-width': 5.5,
          'line-opacity': 0.7,
        },
      });

      map.addLayer({
        id: 'secondary-routes-line',
        type: 'line',
        source: 'secondary-routes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#475569',
          'line-width': 3,
          'line-opacity': 0.7,
          'line-dasharray': [3, 2],
        },
      });

      // Invisible Click Hit Area for Secondary Routes
      map.addLayer({
        id: 'secondary-routes-hit',
        type: 'line',
        source: 'secondary-routes',
        paint: {
          'line-color': 'transparent',
          'line-width': 22,
        },
      });

      // C. Active Route Color-Coded Segments
      map.addSource('active-route-segments', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: 'active-route-glow',
        type: 'line',
        source: 'active-route-segments',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'risk_color'],
          'line-width': 16.0,
          'line-blur': 10.0,
          'line-opacity': 0.34,
        },
      });

      map.addLayer({
        id: 'active-route-casing',
        type: 'line',
        source: 'active-route-segments',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#020617',
          'line-width': 8.0,
          'line-opacity': 0.95,
        },
      });

      map.addLayer({
        id: 'active-route-line',
        type: 'line',
        source: 'active-route-segments',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'risk_color'],
          'line-width': 5.0,
          'line-opacity': 1.0,
        },
      });

      // Subtle glowing flow dashes inspired by Kvline logistics route arcs
      map.addLayer({
        id: 'active-route-flow',
        type: 'line',
        source: 'active-route-segments',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#e0f2fe',
          'line-width': 2.0,
          'line-opacity': 0.65,
          'line-dasharray': [0, 4, 3],
        },
      });

      // D. Checkpoint Markers (Precision Dots Scaled by Zoom to Prevent Overlapping Blobs)
      map.addSource('active-checkpoints', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      // Crisp Checkpoint Circles with Zoom-Scaled Radii
      map.addLayer({
        id: 'active-checkpoints-circle',
        type: 'circle',
        source: 'active-checkpoints',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            [
              'match',
              ['get', 'overall_risk'],
              'NO_TRAVEL', 4.0,
              'SEVERE', 3.5,
              'HIGH', 3.0,
              'MODERATE', 2.5,
              2.0,
            ],
            7,
            [
              'match',
              ['get', 'overall_risk'],
              'NO_TRAVEL', 5.5,
              'SEVERE', 5.0,
              'HIGH', 4.0,
              'MODERATE', 3.0,
              2.5,
            ],
            10,
            [
              'match',
              ['get', 'overall_risk'],
              'NO_TRAVEL', 7.5,
              'SEVERE', 6.5,
              'HIGH', 5.5,
              'MODERATE', 4.5,
              3.5,
            ],
          ],
          'circle-color': ['get', 'risk_color'],
          'circle-stroke-width': 1.0,
          'circle-stroke-color': '#070b11',
          'circle-pitch-alignment': 'map',
        },
      });

      // Route selection on click
      map.on('click', 'secondary-routes-hit', (e) => {
        if (e.features && e.features[0]) {
          const rId = e.features[0].properties?.route_id;
          if (rId) onSelectRouteRef.current(rId);
        }
      });

      map.on('mouseenter', 'secondary-routes-hit', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'secondary-routes-hit', () => {
        map.getCanvas().style.cursor = '';
      });

      // Checkpoint selection on click
      map.on('click', 'active-checkpoints-circle', (e) => {
        if (e.features && e.features[0]) {
          const props = e.features[0].properties;
          const currentActive = activeRouteRef.current;
          if (props && currentActive) {
            const cp = currentActive.checkpoints.find((c) => c.index === props.index);
            if (cp) onSelectCheckpointRef.current(cp);
          }
        }
      });

      map.on('mouseenter', 'active-checkpoints-circle', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'active-checkpoints-circle', () => {
        map.getCanvas().style.cursor = '';
      });

      // Truck Position Marker
      const truckEl = document.createElement('div');
      truckEl.className = 'truck-marker flex items-center justify-center';
      truckEl.style.width = '28px';
      truckEl.style.height = '28px';
      truckEl.style.position = 'absolute';
      truckEl.style.pointerEvents = 'none';
      truckEl.innerHTML = `
        <div class="relative flex items-center justify-center">
          <span class="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-sky-400 opacity-60"></span>
          <div class="relative bg-[#070b11] border-2 border-sky-400 text-sky-400 p-1.5 rounded-full shadow-xl flex items-center justify-center">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
            </svg>
          </div>
        </div>
      `;
      truckMarkerRef.current = new maplibregl.Marker({ element: truckEl, anchor: 'center' });

      // If routes are already loaded before map style completes, render immediately on frame 1!
      if (routesRef.current && routesRef.current.length > 0) {
        updateRouteLayersRef.current(map, routesRef.current, activeRouteIdRef.current);
        fitCorridorBoundsRef.current(true);
      }
      if (heatmapDataRef.current && heatmapDataRef.current.points) {
        updateHeatmapLayerRef.current(
          map,
          heatmapDataRef.current,
          routesRef.current,
          forecastHourRef.current,
          showHeatmapRef.current,
          heatmapMetricRef.current
        );
      }
    });

      mapRef.current = map;
    };

    initMap();
    const resizeObserver = new ResizeObserver(() => {
      if (container.clientWidth <= 0 || container.clientHeight <= 0) return;
      if (!mapRef.current) {
        initMap();
      } else {
        mapRef.current.resize();
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      mapLoadedRef.current = false;
      setIsMapReady(false);
    };
  }, []);

  // 2. Update Heatmap Layer on state changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady) return;
    updateHeatmapLayer(map, heatmapData, routes, forecastHour, showHeatmap, heatmapMetric);
  }, [isMapReady, forecastHour, showHeatmap, heatmapMetric, heatmapData, routes, updateHeatmapLayer]);

  // 3. Update Routes Geometry, Segments, Checkpoints & Badges on state changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady || !routes || routes.length === 0) return;
    updateRouteLayers(map, routes, activeRouteId);

    const timer = setTimeout(() => {
      fitCorridorBounds();
    }, 60);
    return () => clearTimeout(timer);
  }, [isMapReady, routes, activeRouteId, updateRouteLayers, fitCorridorBounds]);

  // 4. Re-fit camera bounds smoothly when right deck or bottom profile chart collapses/expands, or mobileTab switches
  useEffect(() => {
    const map = mapRef.current;
    const container = mapContainerRef.current;
    if (!map || !container) return;

    if (container.clientWidth > 0 && container.clientHeight > 0) {
      map.resize();
    }
    const timer = setTimeout(() => {
      if (map && container && container.clientWidth > 0 && container.clientHeight > 0) {
        map.resize();
        fitCorridorBounds();
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [isRightDeckOpen, isBottomChartOpen, mobileTab, fitCorridorBounds]);

  // 5. Update Truck Position, Bearing Rotation & Weather Pill on Slider Scrub
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady || !truckMarkerRef.current) return;

    const truckPos = getTruckPosition();
    if (truckPos) {
      const el = truckMarkerRef.current.getElement();
      const cp = truckPos.currentCp;
      const tempText = cp.temperature_f != null ? formatTemp(cp.temperature_f, units) : '';
      const emoji = weatherEmoji(cp.weather_code);
      el.innerHTML = `
        <div class="relative flex flex-col items-center">
          ${tempText ? `<div class="mb-1 px-1.5 py-0.5 rounded-full bg-[#0b0f17]/90 border border-sky-400/50 text-[9px] font-mono text-slate-100 whitespace-nowrap shadow-lg backdrop-blur-md">${emoji} ${tempText}</div>` : ''}
          <div class="relative flex items-center justify-center">
            <span class="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-sky-400 opacity-50"></span>
            <div class="relative bg-[#070b11] border-2 border-sky-400 text-sky-400 p-1 rounded-full shadow-xl flex items-center justify-center" style="transform: rotate(${Math.round(truckPos.bearing)}deg)">
              <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z" />
              </svg>
            </div>
          </div>
        </div>
      `;
      truckMarkerRef.current.setLngLat([truckPos.lon, truckPos.lat]);
      if (!el.parentElement) {
        truckMarkerRef.current.addTo(map);
      }
    } else {
      truckMarkerRef.current.remove();
    }
  }, [isMapReady, forecastHour, getTruckPosition, units]);

  // 5b. Fetch live NWS active weather alerts covering corridor bounding box
  useEffect(() => {
    if (!routes || routes.length === 0) return;
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const r of routes) {
      for (const [lon, lat] of r.geometry?.coordinates || []) {
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
      }
    }
    if (minLat > maxLat) return;
    const controller = new AbortController();
    fetchNwsAlerts(minLat, maxLat, minLon, maxLon, controller.signal).then((col) => {
      if (!controller.signal.aborted) setNwsAlerts(col);
    });
    return () => controller.abort();
  }, [routes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady) return;
    const src = map.getSource('nws-alerts') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    src.setData(showNwsAlerts ? nwsAlerts : { type: 'FeatureCollection', features: [] });
  }, [isMapReady, showNwsAlerts, nwsAlerts]);

  // 5c. Animate Kvline-style flowing pulse along active route & 3D perspective camera toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady) return;
    map.easeTo({ pitch: is3dView ? 52 : 0, bearing: is3dView ? -14 : 0, duration: 700 });
  }, [isMapReady, is3dView]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady) return;
    const seq: number[][] = [
      [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
      [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
    ];
    let step = 0;
    const id = window.setInterval(() => {
      if (map.getLayer('active-route-flow')) {
        map.setPaintProperty('active-route-flow', 'line-dasharray', seq[step]);
        step = (step + 1) % seq.length;
      }
    }, 85);
    return () => window.clearInterval(id);
  }, [isMapReady]);

  // 6. Open/Update Checkpoint Popup & Fly To when selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !isMapReady) return;

    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }

    if (!selectedCheckpoint) return;

    const cp = selectedCheckpoint;
    map.flyTo({ center: [cp.lon, cp.lat], zoom: Math.max(map.getZoom(), 6.2), duration: 550 });
    const riskHex = getRiskHex(cp.overall_risk);
    const riskLabel = getRiskLabel(cp.overall_risk);

    const reasonsHtml = cp.risk_reasons && cp.risk_reasons.length > 0
      ? `<div class="mt-2 text-[11px] bg-[#070b11]/80 rounded p-2 border border-slate-800 text-slate-300 space-y-1">
           ${cp.risk_reasons.map((r) => `<p class="leading-relaxed">• ${r}</p>`).join('')}
         </div>`
      : '';

    const escalatedBadge = cp.weight_escalated
      ? `<span class="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/50">WEIGHT ESCALATED</span>`
      : '';

    const crosswindRow = cp.crosswind_mph != null
      ? `<div class="flex justify-between">
           <span class="text-slate-500 font-sans">Crosswind (${bearingToCompass(cp.wind_direction_deg)}):</span>
           <span class="${cp.crosswind_mph >= 28 ? 'text-rose-400 font-bold' : 'text-slate-200'}">${formatSpeed(cp.crosswind_mph, units)}</span>
         </div>`
      : '';

    const popupContent = `
      <div class="bg-[#0b0f17]/92 backdrop-blur-xl text-slate-100 p-3 rounded-lg border border-white/15 shadow-2xl max-w-xs text-xs font-sans">
        <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
          <div class="font-mono tabular-nums font-bold text-slate-100">
            ${formatDistance(cp.milepost, units)}
          </div>
          <div class="flex items-center gap-1">
            ${escalatedBadge}
            <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase" style="background-color: ${riskHex}22; color: ${riskHex}; border: 1px solid ${riskHex}66;">
              ${riskLabel}
            </span>
          </div>
        </div>
        <div class="mt-2 space-y-1 text-[11px] font-mono tabular-nums text-slate-300">
          <div class="flex justify-between">
            <span class="text-slate-500 font-sans">ETA:</span>
            <span class="text-slate-200">${formatTimestamp(cp.eta_iso)} (${formatHoursElapsed(cp.hours_from_departure)})</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500 font-sans">Wind Speed:</span>
            <span class="${cp.wind_speed_mph >= 35 ? 'text-orange-400 font-bold' : 'text-slate-200'}">${formatSpeed(cp.wind_speed_mph, units)}</span>
          </div>
          ${crosswindRow}
          <div class="flex justify-between">
            <span class="text-slate-500 font-sans">Rain Rate:</span>
            <span class="${cp.rain_rate_in_hr >= 0.25 ? 'text-amber-400 font-bold' : 'text-slate-200'}">${formatPrecip(cp.rain_rate_in_hr, units)}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-500 font-sans">Snow Rate:</span>
            <span class="${cp.snow_rate_in_hr >= 1.0 ? 'text-sky-300 font-bold' : 'text-slate-200'}">${formatPrecip(cp.snow_rate_in_hr, units)}</span>
          </div>
          ${cp.temperature_f !== null && cp.temperature_f !== undefined ? `
          <div class="flex justify-between">
            <span class="text-slate-500 font-sans">Temperature:</span>
            <span class="text-slate-200">${weatherEmoji(cp.weather_code)} ${formatTemp(cp.temperature_f, units)}</span>
          </div>` : ''}
        </div>
        ${reasonsHtml}
      </div>
    `;

    const popup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: false,
      offset: 14,
      className: 'enterprise-maplibre-popup',
    })
      .setLngLat([cp.lon, cp.lat])
      .setHTML(popupContent)
      .addTo(map);

    popup.on('close', () => {
      onSelectCheckpoint(null);
    });

    popupRef.current = popup;
  }, [selectedCheckpoint, isMapReady, onSelectCheckpoint, units]);

  const handleCtxAction = async (kind: 'origin' | 'dest') => {
    if (!ctxMenu) return;
    const { lat, lon } = ctxMenu;
    setCtxMenu(null);
    let label = `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
      if (r.ok) {
        const d = await r.json();
        const a = d?.address || {};
        const city = a.city || a.town || a.village || a.county;
        const st = a.state;
        if (city && st) label = `${city}, ${st}`;
      }
    } catch {
      // Fallback to lat, lon
    }
    if (kind === 'origin') onRouteFromHere?.(label);
    else onRouteToHere?.(label);
  };

  return (
    <div className="relative w-full h-full bg-[#070b11]">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Right-click map context menu */}
      {ctxMenu && (onRouteFromHere || onRouteToHere) && (
        <div
          style={{ left: Math.min(ctxMenu.x, (mapContainerRef.current?.clientWidth || 600) - 170), top: Math.min(ctxMenu.y, (mapContainerRef.current?.clientHeight || 400) - 90) }}
          className="absolute z-40 w-40 rounded-lg bg-[#0b0f17]/95 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden text-xs font-mono"
        >
          {onRouteFromHere && (
            <button
              onClick={() => handleCtxAction('origin')}
              className="w-full px-3 py-2 text-left text-slate-200 hover:bg-sky-950/90 flex items-center gap-2 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 text-emerald-400" />
              <span>Route from here</span>
            </button>
          )}
          {onRouteToHere && (
            <button
              onClick={() => handleCtxAction('dest')}
              className="w-full px-3 py-2 text-left text-slate-200 hover:bg-sky-950/90 border-t border-white/10 flex items-center gap-2 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>Route to here</span>
            </button>
          )}
        </div>
      )}

      {/* Error Overlay with One-Click Retry if Dispatch Fails or Cold Starts */}
      {error && (!routes || routes.length === 0) && (
        <div className="absolute inset-0 bg-[#070b11]/85 backdrop-blur-sm z-30 flex flex-col items-center justify-center p-4 select-none">
          <LiquidGlass radius={14} tint={0.65} className="max-w-md w-full p-5 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider">
              Dispatch Telemetry Service Notice
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              {error}
            </p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded font-mono text-xs font-semibold shadow cursor-pointer transition-colors"
              >
                Retry Dispatch Analysis
              </button>
            )}
          </LiquidGlass>
        </div>
      )}

      {/* Initial Loading Radar Telemetry Overlay */}
      {isLoading && (!routes || routes.length === 0) && (
        <div className="absolute inset-0 bg-[#070b11]/85 backdrop-blur-[2px] z-20 flex flex-col items-center justify-center pointer-events-none select-none transition-opacity duration-300">
          <div className="relative flex items-center justify-center mb-3">
            <div className="w-10 h-10 rounded-full border border-sky-500/20 border-t-sky-400 animate-spin" />
            <div className="absolute w-2 h-2 rounded-full bg-sky-400 animate-ping" />
          </div>
          <div className="text-[11px] font-mono font-semibold tracking-[0.12em] text-slate-300 uppercase">
            INITIALIZING FREIGHT CORRIDOR RADAR
          </div>
          <div className="text-[10px] font-mono text-slate-500 mt-1">
            Synchronizing OSRM geometries & atmospheric telemetry...
          </div>
        </div>
      )}

      {/* Kvline curved cobalt planet-edge glow / Stormbeam alert beacon when in 3D view */}
      {is3dView && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-36 z-[5] transition-all duration-700 ${
            activeRoute?.overall_route_risk === 'NO_TRAVEL' ? 'horizon-glow-storm' : 'horizon-glow-cobalt'
          }`}
        />
      )}

      {/* Floating Liquid Glass Map Controls */}
      <div className="absolute top-4 left-14 z-10 flex items-center gap-2">
        <LiquidGlass radius={8} bevelDepth={8} scale={18} aberration={1.5} tint={0.60}>
          <button
            onClick={() => fitCorridorBounds(false)}
            className="h-8 px-2.5 text-slate-200 hover:text-white text-[11px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Fit map camera to 3-route corridor"
          >
            <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Fit Corridor</span>
          </button>
        </LiquidGlass>

        <LiquidGlass radius={8} bevelDepth={8} scale={18} aberration={1.5} tint={0.60}>
          <button
            onClick={() => setIs3dView((v) => !v)}
            className={`h-8 px-2.5 text-[11px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer ${
              is3dView ? 'text-sky-300 font-bold' : 'text-slate-300 hover:text-white'
            }`}
            title="Toggle 2D flat vs 3D tilted corridor view"
          >
            <Box className="w-3.5 h-3.5 text-sky-400" />
            <span>{is3dView ? '3D ON' : '3D View'}</span>
          </button>
        </LiquidGlass>

        <LiquidGlass radius={8} bevelDepth={8} scale={18} aberration={1.5} tint={0.60}>
          <button
            onClick={() => setShowNwsAlerts((v) => !v)}
            className={`h-8 px-2.5 text-[11px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer ${
              showNwsAlerts ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle live US National Weather Service active alert polygons"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>NWS Alerts</span>
            <span className={`px-1 rounded text-[9px] font-bold ${nwsAlerts.features.length > 0 ? 'bg-rose-600/80 text-white' : 'bg-slate-800 text-slate-400'}`}>
              {nwsAlerts.features.length}
            </span>
          </button>
        </LiquidGlass>
      </div>
    </div>
  );
};
