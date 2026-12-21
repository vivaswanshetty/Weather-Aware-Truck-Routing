import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { LandingPage } from './components/landing/LandingPage';
import { EarthPortalTransition } from './components/landing/EarthPortalTransition';
import { Sidebar } from './components/Sidebar';
import { RouteComparisonDeck } from './components/RouteComparisonDeck';
import { ForecastSlider } from './components/ForecastSlider';
import { RulesModal } from './components/RulesModal';
import {
  RouteOption,
  Checkpoint,
  CorridorPreset,
  HeatmapData,
  HeatmapMetricMode,
  AnalyzeRequest,
  AnalyzeResponse,
  DepartureWindow,
} from './types/routing';
import { getRoutePresets, analyzeRoutes } from './api/routingApi';
import { getRiskBadgeClass } from './utils/riskColors';
import { UnitSystem, formatDistance, formatSpeed, formatWeight } from './utils/units';
import { Map as MapIcon, Sliders, Navigation, ChevronRight, ArrowLeft } from 'lucide-react';

const RouteMap = lazy(() =>
  import('./components/RouteMap').then((m) => ({ default: m.RouteMap }))
);

const CACHE_KEY = 'spotter_last_analysis_v1';
const UNITS_KEY = 'spotter_units_v1';

function readUrlParams() {
  if (typeof window === 'undefined') return null;
  const p = new URLSearchParams(window.location.search);
  return {
    origin: p.get('from') || '',
    destination: p.get('to') || '',
    waypoints: p.get('stops') ? p.get('stops')!.split('|').filter(Boolean).slice(0, 2) : [],
    loadWeight: p.get('weight') ? Math.max(10000, Math.min(80000, Number(p.get('weight')) || 42000)) : 42000,
    interval: ([10, 25, 50].includes(Number(p.get('interval'))) ? Number(p.get('interval')) : 25) as 10 | 25 | 50,
    weatherMode: (p.get('mode') === 'simulated_storm' ? 'simulated_storm' : 'live') as 'live' | 'simulated_storm',
    hos: p.get('hos') === '1',
    departure: p.get('dep') || '',
  };
}

export default function App() {
  const initialUrl = useMemo(() => readUrlParams(), []);
  const [view, setView] = useState<'landing' | 'dispatch'>(() => {
    if (typeof window === 'undefined') return 'landing';
    const p = new URLSearchParams(window.location.search);
    if (p.get('view') === 'dispatch' || p.get('from') || p.get('to')) return 'dispatch';
    return 'landing';
  });
  const [showEarthPortal, setShowEarthPortal] = useState(false);

  const [origin, setOrigin] = useState<string>(initialUrl?.origin || '');
  const [destination, setDestination] = useState<string>(initialUrl?.destination || '');
  const [waypoints, setWaypoints] = useState<string[]>(initialUrl?.waypoints || []);
  const [departureTime, setDepartureTime] = useState<string>(() => {
    if (initialUrl?.departure) return initialUrl.departure;
    const now = new Date();
    now.setMinutes(Math.ceil(now.getMinutes() / 30) * 30, 0, 0);
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 16);
  });
  const [loadWeight, setLoadWeight] = useState<number>(initialUrl?.loadWeight ?? 42000);
  const [sampleInterval, setSampleInterval] = useState<10 | 25 | 50>(initialUrl?.interval ?? 25);
  const [weatherMode, setWeatherMode] = useState<'live' | 'simulated_storm'>(initialUrl?.weatherMode ?? 'live');
  const [includeHosBreaks, setIncludeHosBreaks] = useState<boolean>(initialUrl?.hos ?? false);
  const [units, setUnits] = useState<UnitSystem>(() => {
    try {
      return localStorage.getItem(UNITS_KEY) === 'metric' ? 'metric' : 'imperial';
    } catch {
      return 'imperial';
    }
  });

  // Warm start from sessionStorage if available
  const cached = useMemo<AnalyzeResponse | null>(() => {
    if (initialUrl?.origin || initialUrl?.destination) return null;
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [initialUrl]);

  const [presets, setPresets] = useState<CorridorPreset[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>(cached?.routes || []);
  const [activeRouteId, setActiveRouteId] = useState<string>(cached?.recommended_route_id || 'route_1');
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<Checkpoint | null>(null);
  const [recommendationReason, setRecommendationReason] = useState<string | null>(cached?.recommendation_reason || null);
  const [heatmapData, setHeatmapData] = useState<HeatmapData | undefined>(cached?.heatmap);
  const [departureWindows, setDepartureWindows] = useState<DepartureWindow[]>(cached?.departure_windows || []);
  const [optimalOffsetHours, setOptimalOffsetHours] = useState<number | undefined>(cached?.optimal_departure_offset_hours);
  const [hosBreaksCount, setHosBreaksCount] = useState<number>(cached?.hos_breaks_count || 0);

  const [forecastHour, setForecastHour] = useState<number>(0);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [heatmapMetric, setHeatmapMetric] = useState<HeatmapMetricMode>('risk');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);
  const [isRightDeckOpen, setIsRightDeckOpen] = useState<boolean>(true);
  const [isBottomChartOpen, setIsBottomChartOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [mobileTab, setMobileTab] = useState<'map' | 'dispatch' | 'routes'>('map');
  const abortControllerRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const toggleUnits = () => {
    setUnits((prev) => {
      const next: UnitSystem = prev === 'imperial' ? 'metric' : 'imperial';
      try {
        localStorage.setItem(UNITS_KEY, next);
      } catch {
        // Ignore storage failure
      }
      return next;
    });
  };

  const activeRoute = useMemo(
    () => routes.find((r) => r.route_id === activeRouteId) || routes[0],
    [routes, activeRouteId]
  );

  const syncUrlParams = useCallback(
    (req: AnalyzeRequest) => {
      if (typeof window === 'undefined') return;
      const p = new URLSearchParams();
      p.set('view', 'dispatch');
      if (req.origin) p.set('from', req.origin);
      if (req.destination) p.set('to', req.destination);
      if (req.waypoints && req.waypoints.length > 0) p.set('stops', req.waypoints.join('|'));
      if (req.load_weight_lbs) p.set('weight', String(req.load_weight_lbs));
      if (req.sample_interval_miles) p.set('interval', String(req.sample_interval_miles));
      if (req.weather_mode && req.weather_mode !== 'live') p.set('mode', req.weather_mode);
      if (req.include_hos_breaks) p.set('hos', '1');
      if (departureTime) p.set('dep', departureTime);
      window.history.replaceState({}, '', `${window.location.pathname}?${p.toString()}`);
    },
    [departureTime]
  );

  const handleAnalyze = useCallback(
    async (customOverrides?: Partial<AnalyzeRequest>) => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setError(null);

      const targetOrigin = (customOverrides?.origin ?? origin).trim() || 'Chicago, IL';
      const targetDest = (customOverrides?.destination ?? destination).trim() || 'Denver, CO';
      const targetStops = (customOverrides?.waypoints ?? waypoints).map((w) => w.trim()).filter(Boolean);

      const req: AnalyzeRequest = {
        origin: targetOrigin,
        destination: targetDest,
        waypoints: targetStops.length > 0 ? targetStops : undefined,
        departure_time:
          customOverrides?.departure_time ??
          (departureTime ? new Date(departureTime).toISOString() : undefined),
        load_weight_lbs: customOverrides?.load_weight_lbs ?? loadWeight,
        sample_interval_miles: customOverrides?.sample_interval_miles ?? sampleInterval,
        weather_mode: customOverrides?.weather_mode ?? weatherMode,
        include_hos_breaks: customOverrides?.include_hos_breaks ?? includeHosBreaks,
      };

      syncUrlParams(req);

      try {
        const resp = await analyzeRoutes(req, controller.signal);
        if (controller.signal.aborted) return;
        setRoutes(resp.routes);
        setActiveRouteId(resp.recommended_route_id || resp.routes[0]?.route_id || 'route_1');
        setRecommendationReason(resp.recommendation_reason || resp.decision_summary);
        setHeatmapData(resp.heatmap);
        setDepartureWindows(resp.departure_windows || []);
        setOptimalOffsetHours(resp.optimal_departure_offset_hours);
        setHosBreaksCount(resp.hos_breaks_count || 0);
        setSelectedCheckpoint(null);
        setForecastHour(0);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(resp));
        } catch {
          // Ignore quota limits
        }
        if ((resp.weight_escalated_count || 0) > 0) {
          showToast(
            `${resp.weight_escalated_count} checkpoint(s) escalated due to ${formatWeight(req.load_weight_lbs || 0, units)} load rule`
          );
        }
      } catch (err: unknown) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Failed to analyze routes');
      } finally {
        if (abortControllerRef.current === controller) setIsLoading(false);
      }
    },
    [origin, destination, waypoints, departureTime, loadWeight, sampleInterval, weatherMode, includeHosBreaks, syncUrlParams, showToast, units]
  );

  const handleSelectPreset = (preset: CorridorPreset) => {
    setOrigin(preset.origin);
    setDestination(preset.destination);
    setWaypoints([]);
    setLoadWeight(preset.default_load_weight_lbs);
    setSampleInterval(preset.default_interval_miles);

    handleAnalyze({
      origin: preset.origin,
      destination: preset.destination,
      waypoints: [],
      load_weight_lbs: preset.default_load_weight_lbs,
      sample_interval_miles: preset.default_interval_miles,
    });
  };

  const handleSelectDepartureOffset = (offsetHours: number) => {
    const base = departureTime ? new Date(departureTime) : new Date();
    const next = new Date(base.getTime() + offsetHours * 3600 * 1000);
    const localIso = new Date(next.getTime() - next.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setDepartureTime(localIso);
    setForecastHour(Math.min(48, offsetHours));
    handleAnalyze({ departure_time: next.toISOString() });
  };

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Shareable dispatch link copied!');
    } catch {
      showToast('Copy URL from address bar.');
    }
  };

  const handleCopyBrief = async () => {
    if (!activeRoute) return;
    const elevated = activeRoute.checkpoints.filter((c) => c.overall_risk !== 'LOW').slice(0, 5);
    const lines = [
      `SPOTTER DISPATCH BRIEF`,
      `Corridor: ${origin || 'Chicago, IL'} -> ${destination || 'Denver, CO'}`,
      `Route: ${activeRoute.name} (${formatDistance(activeRoute.total_distance_miles, units)}, ${activeRoute.travel_time_formatted})`,
      `Load: ${formatWeight(loadWeight, units)}${includeHosBreaks ? ` | HOS Breaks: ${hosBreaksCount}x 10h` : ''}`,
      `Overall Risk: ${activeRoute.overall_route_risk} (Score ${activeRoute.average_risk_score.toFixed(2)}/5)`,
      recommendationReason ? `Advisory: ${recommendationReason}` : '',
      elevated.length
        ? `Key Hazards:\n${elevated.map((c) => `  - ${formatDistance(c.milepost, units)}: ${c.overall_risk} | Wind ${formatSpeed(c.wind_speed_mph, units)}${c.crosswind_mph != null ? ` (Xwind ${formatSpeed(c.crosswind_mph, units)})` : ''}`).join('\n')}`
        : 'Key Hazards: None (Clear conditions)',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Driver dispatch brief copied!');
    } catch {
      showToast('Clipboard unavailable.');
    }
  };

  useEffect(() => {
    if (view !== 'dispatch') return;
    let isMounted = true;
    async function init() {
      const presetsPromise = getRoutePresets()
        .then((pResp) => {
          if (isMounted && pResp?.presets) setPresets(pResp.presets);
        })
        .catch(() => {});
      await Promise.all([presetsPromise, handleAnalyze()]);
    }
    init();
    return () => {
      isMounted = false;
    };
  }, [view]);

  useEffect(() => {
    if (view !== 'dispatch') return;
    const interval = setInterval(() => {
      getRoutePresets().catch(() => {});
    }, 4 * 60 * 1000);
    return () => clearInterval(interval);
  }, [view]);

  useEffect(() => {
    const onPopState = () => {
      const p = new URLSearchParams(window.location.search);
      setView(p.get('view') === 'dispatch' || p.get('from') || p.get('to') ? 'dispatch' : 'landing');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (view === 'landing') {
    return (
      <LandingPage
        onLaunchDispatch={() => {
          window.scrollTo(0, 0);
          window.history.pushState({ view: 'dispatch' }, '', `${window.location.pathname}?view=dispatch`);
          setShowEarthPortal(true);
          setView('dispatch');
        }}
      />
    );
  }

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden bg-[#070b11] font-sans antialiased">
      {showEarthPortal && (
        <EarthPortalTransition onComplete={() => setShowEarthPortal(false)} />
      )}
      {/* Mobile Top App Bar */}
      <header className="lg:hidden h-11 bg-[#0b0f17] border-b border-slate-800 flex items-center justify-between px-3 shrink-0 z-40 select-none">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              window.history.pushState({ view: 'landing' }, '', window.location.pathname);
              window.scrollTo(0, 0);
              setView('landing');
            }}
            className="h-7 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10px] font-mono flex items-center gap-1 cursor-pointer"
            title="Back to Home"
          >
            <ArrowLeft className="w-3 h-3 text-sky-400" />
            <span>Home</span>
          </button>
          <span className="font-bold text-xs text-white tracking-tight hidden sm:inline">SPOTTER</span>
        </div>

        <div className="flex bg-[#070b11] p-0.5 rounded border border-slate-800 text-[11px] font-mono">
          {(['map', 'dispatch', 'routes'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setMobileTab(tab)}
              className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer capitalize ${
                mobileTab === tab ? 'bg-sky-600 text-white font-bold shadow' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'map' && <MapIcon className="w-3 h-3" />}
              {tab === 'dispatch' && <Sliders className="w-3 h-3" />}
              {tab === 'routes' && <Navigation className="w-3 h-3" />}
              <span>{tab}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row w-full h-[calc(100vh-44px)] lg:h-full overflow-hidden">
        <div
          className={`h-full ${
            mobileTab === 'dispatch' ? 'flex flex-col w-full h-full' : 'hidden lg:flex lg:w-[360px]'
          }`}
        >
          <Sidebar
            origin={origin}
            setOrigin={setOrigin}
            destination={destination}
            setDestination={setDestination}
            waypoints={waypoints}
            setWaypoints={setWaypoints}
            departureTime={departureTime}
            setDepartureTime={setDepartureTime}
            loadWeight={loadWeight}
            setLoadWeight={setLoadWeight}
            sampleInterval={sampleInterval}
            setSampleInterval={setSampleInterval}
            weatherMode={weatherMode}
            setWeatherMode={setWeatherMode}
            includeHosBreaks={includeHosBreaks}
            setIncludeHosBreaks={setIncludeHosBreaks}
            hosBreaksCount={hosBreaksCount}
            units={units}
            onToggleUnits={toggleUnits}
            presets={presets}
            onSelectPreset={(p) => {
              handleSelectPreset(p);
              setMobileTab('map');
            }}
            onAnalyze={(customOverrides) => {
              handleAnalyze(customOverrides);
              setMobileTab('map');
            }}
            isLoading={isLoading}
            error={error}
            routes={routes}
            activeRouteId={activeRouteId}
            selectedCheckpoint={selectedCheckpoint}
            onSelectCheckpoint={(cp) => {
              setSelectedCheckpoint(cp);
              setMobileTab('map');
            }}
            onOpenRulesModal={() => setIsRulesModalOpen(true)}
            onNotify={showToast}
            onGoHome={() => {
              window.history.pushState({ view: 'landing' }, '', window.location.pathname);
              window.scrollTo(0, 0);
              setView('landing');
            }}
          />
        </div>

        <main
          className={`relative flex-1 h-full overflow-hidden bg-[#070b11] ${
            mobileTab === 'map' ? 'block' : 'hidden lg:block'
          }`}
        >
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-[#070b11] text-xs font-mono text-slate-400">
                Loading map engine...
              </div>
            }
          >
            <RouteMap
              routes={routes}
              activeRouteId={activeRouteId}
              onSelectRoute={setActiveRouteId}
              selectedCheckpoint={selectedCheckpoint}
              onSelectCheckpoint={setSelectedCheckpoint}
              forecastHour={forecastHour}
              showHeatmap={showHeatmap}
              heatmapMetric={heatmapMetric}
              heatmapData={heatmapData}
              isRightDeckOpen={isRightDeckOpen}
              isBottomChartOpen={isBottomChartOpen}
              mobileTab={mobileTab}
              isLoading={isLoading}
              error={error}
              onRetry={() => handleAnalyze()}
              units={units}
              onRouteFromHere={(place) => {
                setOrigin(place);
                handleAnalyze({ origin: place });
              }}
              onRouteToHere={(place) => {
                setDestination(place);
                handleAnalyze({ destination: place });
              }}
            />
          </Suspense>

          <div className="hidden lg:block">
            <RouteComparisonDeck
              routes={routes}
              activeRouteId={activeRouteId}
              onSelectRoute={setActiveRouteId}
              recommendationReason={recommendationReason}
              isOpen={isRightDeckOpen}
              onToggleOpen={() => setIsRightDeckOpen((prev) => !prev)}
              isLoading={isLoading}
              departureWindows={departureWindows}
              optimalOffsetHours={optimalOffsetHours}
              onSelectDepartureOffset={handleSelectDepartureOffset}
              onShareLink={handleShareLink}
              onCopyBrief={handleCopyBrief}
              units={units}
            />
          </div>

          <ForecastSlider
            forecastHour={forecastHour}
            onForecastHourChange={setForecastHour}
            baseDepartureTime={heatmapData?.base_time_iso}
            showHeatmap={showHeatmap}
            onToggleHeatmap={setShowHeatmap}
            heatmapMetric={heatmapMetric}
            onMetricChange={setHeatmapMetric}
            checkpoints={activeRoute?.checkpoints || []}
            selectedCheckpoint={selectedCheckpoint}
            onSelectCheckpoint={setSelectedCheckpoint}
            isChartOpen={isBottomChartOpen}
            onToggleChartOpen={() => setIsBottomChartOpen((prev) => !prev)}
          />

          {/* Toast Feedback Banner */}
          {toast && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-full bg-[#0e1420]/95 backdrop-blur-xl border border-sky-400/50 text-sky-200 text-xs font-mono shadow-2xl pointer-events-none">
              {toast}
            </div>
          )}
        </main>

        {/* Mobile Full-Screen Routes Deck */}
        {mobileTab === 'routes' && (
          <div className="lg:hidden flex-1 h-full w-full bg-[#070b11] p-3 overflow-y-auto z-30">
            <div className="max-w-md mx-auto space-y-3 pb-8">
              <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <Navigation className="w-4 h-4 text-sky-400" />
                  <span>CORRIDOR COMPARISON (3 ROUTES)</span>
                </div>
                <button
                  onClick={() => setMobileTab('map')}
                  className="px-2.5 py-1 rounded bg-sky-600 text-white font-mono text-xs font-semibold cursor-pointer"
                >
                  View on Map
                </button>
              </div>

              {recommendationReason && (
                <div className="p-2.5 rounded bg-sky-950/40 border border-sky-800/60 text-xs text-sky-200 leading-relaxed">
                  <span className="font-bold text-sky-400">Recommendation: </span>
                  {recommendationReason}
                </div>
              )}

              {routes.map((route, idx) => {
                const isSelected = route.route_id === activeRouteId;
                return (
                  <div
                    key={route.route_id}
                    onClick={() => {
                      setActiveRouteId(route.route_id);
                      setMobileTab('map');
                    }}
                    className={`p-3 rounded-lg border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#0f172a] border-sky-400 ring-2 ring-sky-400/40'
                        : 'bg-[#0b0f17] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sky-400 font-mono font-bold text-xs">#{idx + 1}</span>
                        {route.is_recommended && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold uppercase">
                            Recommended
                          </span>
                        )}
                        <span className="font-bold text-xs text-white">{route.name}</span>
                      </div>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${getRiskBadgeClass(route.overall_route_risk)}`}>
                        {route.overall_route_risk}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono text-slate-300 mb-2">
                      <span>{formatDistance(route.total_distance_miles, units)}</span>
                      <span>•</span>
                      <span>{route.travel_time_formatted}</span>
                      <span>•</span>
                      <span className="text-slate-400">Risk: {route.average_risk_score.toFixed(2)}/5.0</span>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveRouteId(route.route_id);
                        setMobileTab('map');
                      }}
                      className="mt-1 w-full py-1 text-center rounded bg-slate-800 hover:bg-slate-700 text-sky-400 font-mono text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>Select & View on Map</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <RulesModal isOpen={isRulesModalOpen} onClose={() => setIsRulesModalOpen(false)} />
    </div>
  );
}
