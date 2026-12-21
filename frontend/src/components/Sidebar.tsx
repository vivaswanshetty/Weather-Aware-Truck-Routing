import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Truck,
  ArrowRightLeft,
  Navigation,
  Calendar,
  Weight,
  Layers,
  CloudLightning,
  AlertTriangle,
  Info,
  Loader2,
  Filter,
  Plus,
  X,
  Bookmark,
  Trash2,
  BedDouble,
  Sliders,
  List,
  ArrowLeft,
} from 'lucide-react';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import {
  RouteOption,
  Checkpoint,
  CorridorPreset,
  AnalyzeRequest,
} from '../types/routing';
import { getRiskBadgeClass, formatHoursElapsed } from '../utils/riskColors';
import { UnitSystem, formatWeight, formatDistance, formatSpeed } from '../utils/units';

interface SavedCorridor {
  id: string;
  origin: string;
  destination: string;
  loadWeight: number;
}

const SAVED_KEY = 'spotter_saved_corridors_v1';

interface SidebarProps {
  origin: string;
  setOrigin: (val: string) => void;
  destination: string;
  setDestination: (val: string) => void;
  waypoints: string[];
  setWaypoints: (vals: string[]) => void;
  departureTime: string;
  setDepartureTime: (val: string) => void;
  loadWeight: number;
  setLoadWeight: (val: number) => void;
  sampleInterval: 10 | 25 | 50;
  setSampleInterval: (val: 10 | 25 | 50) => void;
  weatherMode: 'live' | 'simulated_storm';
  setWeatherMode: (val: 'live' | 'simulated_storm') => void;
  includeHosBreaks: boolean;
  setIncludeHosBreaks: (val: boolean) => void;
  hosBreaksCount?: number;
  units: UnitSystem;
  onToggleUnits: () => void;
  presets: CorridorPreset[];
  onSelectPreset: (preset: CorridorPreset) => void;
  onAnalyze: (customParams?: Partial<AnalyzeRequest>) => void;
  isLoading: boolean;
  error: string | null;
  routes: RouteOption[];
  activeRouteId: string;
  selectedCheckpoint: Checkpoint | null;
  onSelectCheckpoint: (cp: Checkpoint | null) => void;
  onOpenRulesModal: () => void;
  onNotify?: (msg: string) => void;
  onGoHome?: () => void;
}

function toLocalInputIso(date: Date): string {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export const Sidebar: React.FC<SidebarProps> = ({
  origin,
  setOrigin,
  destination,
  setDestination,
  waypoints,
  setWaypoints,
  departureTime,
  setDepartureTime,
  loadWeight,
  setLoadWeight,
  sampleInterval,
  setSampleInterval,
  weatherMode,
  setWeatherMode,
  includeHosBreaks,
  setIncludeHosBreaks,
  hosBreaksCount = 0,
  units,
  onToggleUnits,
  presets,
  onSelectPreset,
  onAnalyze,
  isLoading,
  error,
  routes,
  activeRouteId,
  selectedCheckpoint,
  onSelectCheckpoint,
  onOpenRulesModal,
  onNotify,
  onGoHome,
}) => {
  const [sidebarTab, setSidebarTab] = useState<'controls' | 'log'>('controls');
  const [filterElevatedOnly, setFilterElevatedOnly] = useState<boolean>(false);
  const [savedCorridors, setSavedCorridors] = useState<SavedCorridor[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const tableBodyRef = useRef<HTMLDivElement>(null);

  const activeRoute = routes.find((r) => r.route_id === activeRouteId) || routes[0];

  useEffect(() => {
    if (tableBodyRef.current) tableBodyRef.current.scrollTop = 0;
  }, [activeRouteId, routes]);

  const persistSaved = (next: SavedCorridor[]) => {
    setSavedCorridors(next);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const handleSaveCorridor = () => {
    const o = (origin || 'Chicago, IL').trim();
    const d = (destination || 'Denver, CO').trim();
    if (!o || !d) return;
    const id = `${o}|${d}`.toLowerCase();
    if (savedCorridors.some((c) => c.id === id)) {
      onNotify?.('Corridor already saved.');
      return;
    }
    persistSaved([{ id, origin: o, destination: d, loadWeight }, ...savedCorridors].slice(0, 6));
    onNotify?.(`Saved ${o} → ${d}`);
  };

  const handleSwapLocations = () => {
    const orig = origin || 'Chicago, IL';
    const dest = destination || 'Denver, CO';
    setOrigin(dest);
    setDestination(orig);
  };

  const handleWeightPillClick = (weight: number) => {
    setLoadWeight(weight);
    onAnalyze({ load_weight_lbs: weight });
  };

  const handleIntervalChange = (val: 10 | 25 | 50) => {
    setSampleInterval(val);
    onAnalyze({ sample_interval_miles: val });
  };

  const handleWeatherModeSelect = (mode: 'live' | 'simulated_storm') => {
    setWeatherMode(mode);
    onAnalyze({ weather_mode: mode });
  };

  const applyDepartureChip = (kind: 'now' | '6h' | 'tmrw') => {
    const d = new Date();
    if (kind === '6h') d.setHours(d.getHours() + 6);
    else if (kind === 'tmrw') {
      d.setDate(d.getDate() + 1);
      d.setHours(6, 0, 0, 0);
    }
    const iso = toLocalInputIso(d);
    setDepartureTime(iso);
    onAnalyze({ departure_time: d.toISOString() });
  };

  const activeRuleCaption = useMemo(() => {
    if (loadWeight > 40000) return '>40,000 lb rule: 35–44 mph wind escalates to SEVERE';
    if (loadWeight > 30000) return '>30,000 lb rule: 45–54 mph wind escalates to NO TRAVEL';
    return 'Standard baseline: 45–54 mph SEVERE, ≥55 mph NO TRAVEL';
  }, [loadWeight]);

  const filteredCheckpoints = useMemo(() => {
    if (!activeRoute || !activeRoute.checkpoints) return [];
    if (!filterElevatedOnly) return activeRoute.checkpoints;
    return activeRoute.checkpoints.filter((c) => c.overall_risk !== 'LOW');
  }, [activeRoute, filterElevatedOnly]);

  const totalCheckpoints = activeRoute?.checkpoints?.length || 0;

  return (
    <aside className="w-full lg:w-[360px] h-full bg-[#0b0f17] border-r border-slate-800/90 flex flex-col shrink-0 overflow-hidden text-slate-100 z-30 font-sans">
      {/* Top Header */}
      <div className="p-2.5 border-b border-slate-800/90 bg-[#070b11]/90 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 text-left cursor-pointer group"
          title="Back to Spotter Home"
        >
          <div className="bg-sky-500/10 border border-sky-500/20 group-hover:border-sky-400/60 p-1.5 rounded text-sky-400 transition-colors">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-xs tracking-tight text-white flex items-center gap-1.5">
              <span>SPOTTER</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <p className="text-[9px] font-mono text-slate-500 tracking-wider uppercase">
              DISPATCH
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1">
          {onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              className="text-[10px] font-mono h-6 px-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 flex items-center gap-1 cursor-pointer transition-colors"
              title="Return to 3D Globe & Services Home"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Home</span>
            </button>
          )}
          <button
            onClick={onToggleUnits}
            className="text-[10px] font-mono h-6 px-1.5 rounded bg-[#111827] hover:bg-slate-800 text-slate-300 border border-slate-700/80 cursor-pointer"
            title="Switch Imperial (mi/mph/°F) / Metric (km/kmh/°C)"
          >
            {units === 'imperial' ? 'MI/LB' : 'KM/KG'}
          </button>
          <button
            onClick={onOpenRulesModal}
            className="text-[11px] font-mono h-6 px-2 rounded bg-[#111827] hover:bg-slate-800 text-slate-300 border border-slate-700/80 flex items-center gap-1 transition-colors cursor-pointer"
            title="View Official Wind, Rain, Snow & Weight Rules"
          >
            <Info className="w-3 h-3 text-sky-400" />
            <span>Rules</span>
          </button>
        </div>
      </div>

      {/* Progressive Disclosure: Controls | Telemetry Log */}
      <div className="px-2.5 pt-2 shrink-0 bg-[#0b0f17]">
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#070b11] rounded border border-slate-800/90 text-[10px] font-mono">
          <button
            onClick={() => setSidebarTab('controls')}
            className={`py-1 rounded flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              sidebarTab === 'controls'
                ? 'bg-sky-600 text-white font-bold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3 h-3" />
            <span>Controls</span>
          </button>
          <button
            onClick={() => setSidebarTab('log')}
            className={`py-1 rounded flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              sidebarTab === 'log'
                ? 'bg-sky-600 text-white font-bold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <List className="w-3 h-3" />
            <span>Log ({totalCheckpoints})</span>
          </button>
        </div>
      </div>

      {sidebarTab === 'controls' ? (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
          {/* Weather Feed Switch */}
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#070b11] rounded border border-slate-800/90">
            <button
              onClick={() => handleWeatherModeSelect('live')}
              className={`py-1 px-2 text-[10px] font-mono rounded flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                weatherMode === 'live'
                  ? 'bg-emerald-950 border border-emerald-500/80 text-emerald-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${weatherMode === 'live' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
              <span>Live Open-Meteo</span>
            </button>
            <button
              onClick={() => handleWeatherModeSelect('simulated_storm')}
              className={`py-1 px-2 text-[10px] font-mono rounded flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                weatherMode === 'simulated_storm'
                  ? 'bg-amber-950 border border-amber-500/80 text-amber-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CloudLightning className="w-3 h-3 text-amber-400" />
              <span>Storm Sim</span>
            </button>
          </div>

          {/* Corridor Presets Grid */}
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-1 flex items-center justify-between">
              <span>Corridors</span>
              <span className="text-[9px] font-mono text-slate-500">1-Click Load</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {presets.map((preset) => {
                const codes: Record<string, string> = {
                  chicago_denver: 'ORD → DEN',
                  slc_cheyenne: 'SLC → CYS',
                  dallas_atlanta: 'DFW → ATL',
                  seattle_minneapolis: 'SEA → MSP',
                };
                return (
                  <button
                    key={preset.id}
                    onClick={() => onSelectPreset(preset)}
                    className="text-left px-2 py-1 rounded bg-[#111827]/90 hover:bg-[#182338] border border-slate-800 hover:border-slate-700 text-xs transition-all group cursor-pointer"
                  >
                    <div className="font-mono font-bold text-slate-200 group-hover:text-sky-300 text-[11px]">
                      {codes[preset.id] || preset.title}
                    </div>
                    <div className="text-[9px] text-slate-500 truncate font-mono tabular-nums">
                      {(preset.default_load_weight_lbs / 1000).toFixed(0)}k lb • {preset.default_interval_miles}mi
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Favorite Corridors */}
          {savedCorridors.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 mb-1">
                Saved Routes
              </div>
              <div className="space-y-1">
                {savedCorridors.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between px-2 py-1 rounded bg-[#0e1420] border border-slate-800 text-[10px] font-mono group"
                  >
                    <button
                      onClick={() => {
                        setOrigin(sc.origin);
                        setDestination(sc.destination);
                        setLoadWeight(sc.loadWeight);
                        onAnalyze({ origin: sc.origin, destination: sc.destination, load_weight_lbs: sc.loadWeight });
                      }}
                      className="text-left text-slate-200 hover:text-sky-300 truncate flex-1 cursor-pointer"
                    >
                      {sc.origin} → {sc.destination}
                    </button>
                    <button
                      onClick={() => persistSaved(savedCorridors.filter((x) => x.id !== sc.id))}
                      className="p-0.5 text-slate-600 hover:text-rose-400 cursor-pointer"
                      title="Remove saved corridor"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Origin, Multi-Stop Waypoints & Destination Inputs */}
          <div className="bg-[#0e1420]/70 rounded-md p-2 border border-slate-800/80 space-y-1.5">
            <PlaceAutocomplete
              value={origin}
              onChange={setOrigin}
              onSubmit={() => onAnalyze()}
              placeholder="e.g. Chicago, IL"
              dotColorClass="bg-emerald-400"
              clearTitle="Clear origin"
            />

            {waypoints.map((wp, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <div className="flex-1">
                  <PlaceAutocomplete
                    value={wp}
                    onChange={(val) => setWaypoints(waypoints.map((w, i) => (i === idx ? val : w)))}
                    onSubmit={() => onAnalyze()}
                    placeholder={`Stop ${idx + 1} (e.g. Omaha, NE)`}
                    dotColorClass="bg-amber-400"
                    clearTitle={`Clear stop ${idx + 1}`}
                  />
                </div>
                <button
                  onClick={() => setWaypoints(waypoints.filter((_, i) => i !== idx))}
                  className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                  title="Remove stop"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            <div className="flex items-center justify-between px-0.5 gap-1">
              <div className="flex items-center gap-1">
                {waypoints.length < 2 && (
                  <button
                    onClick={() => setWaypoints([...waypoints, ''])}
                    className="h-5 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[9px] font-mono flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>Add Stop</span>
                  </button>
                )}
                <button
                  onClick={handleSaveCorridor}
                  className="h-5 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[9px] font-mono flex items-center gap-0.5 cursor-pointer"
                  title="Save this corridor to favorites"
                >
                  <Bookmark className="w-2.5 h-2.5 text-sky-400" />
                  <span>Save</span>
                </button>
              </div>
              <button
                onClick={handleSwapLocations}
                className="h-5 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[9px] font-mono flex items-center gap-1 cursor-pointer"
                title="Swap Origin and Destination"
              >
                <ArrowRightLeft className="w-2.5 h-2.5" />
                <span>Swap</span>
              </button>
            </div>

            <PlaceAutocomplete
              value={destination}
              onChange={setDestination}
              onSubmit={() => onAnalyze()}
              placeholder="e.g. Denver, CO"
              dotColorClass="bg-rose-500"
              clearTitle="Clear destination"
            />
          </div>

          {/* Departure Time + Quick Chips */}
          <div className="space-y-1">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 flex items-center gap-1 mb-0.5">
                  <Calendar className="w-3 h-3 text-sky-400" />
                  <span>Departure</span>
                </label>
                <input
                  type="datetime-local"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  className="w-full bg-[#070b11] border border-slate-800 rounded px-2 py-1 text-slate-200 focus:outline-none focus:border-sky-500 text-[11px] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 flex items-center gap-1 mb-0.5">
                  <Layers className="w-3 h-3 text-sky-400" />
                  <span>Interval</span>
                </label>
                <div className="flex bg-[#070b11] rounded border border-slate-800 p-0.5">
                  {([10, 25, 50] as const).map((interval) => (
                    <button
                      key={interval}
                      onClick={() => handleIntervalChange(interval)}
                      className={`flex-1 py-0.5 text-[10px] font-mono rounded transition-all cursor-pointer ${
                        sampleInterval === interval
                          ? 'bg-sky-600 text-white font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {interval}m
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button onClick={() => applyDepartureChip('now')} className="py-0.5 text-[9px] font-mono rounded bg-[#070b11] hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer">Now</button>
              <button onClick={() => applyDepartureChip('6h')} className="py-0.5 text-[9px] font-mono rounded bg-[#070b11] hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer">+6 Hours</button>
              <button onClick={() => applyDepartureChip('tmrw')} className="py-0.5 text-[9px] font-mono rounded bg-[#070b11] hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer">Tmrw 6 AM</button>
            </div>
          </div>

          {/* HOS 11h/10h Rest Break Toggle */}
          <button
            onClick={() => {
              const next = !includeHosBreaks;
              setIncludeHosBreaks(next);
              onAnalyze({ include_hos_breaks: next });
            }}
            className={`w-full px-2.5 py-1.5 rounded-md border flex items-center justify-between text-[11px] font-mono transition-all cursor-pointer ${
              includeHosBreaks
                ? 'bg-sky-950/60 border-sky-500/70 text-sky-200'
                : 'bg-[#0e1420]/70 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <BedDouble className="w-3.5 h-3.5 text-sky-400" />
              <span>Include 10h HOS Rest (11h cap)</span>
            </span>
            <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${includeHosBreaks ? 'bg-sky-500/20 text-sky-300' : 'bg-slate-800 text-slate-500'}`}>
              {includeHosBreaks ? `${hosBreaksCount} rest` : 'OFF'}
            </span>
          </button>

          {/* Gross Load Weight Controls */}
          <div className="bg-[#0e1420]/70 rounded-md p-2 border border-slate-800/80 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400 flex items-center gap-1">
                <Weight className="w-3 h-3 text-amber-400" />
                <span>Gross Load</span>
              </span>
              <span className="font-mono font-bold text-amber-300 text-xs tabular-nums">
                {formatWeight(loadWeight, units)}
              </span>
            </div>

            <input
              type="range"
              min={10000}
              max={80000}
              step={1000}
              value={loadWeight}
              onChange={(e) => setLoadWeight(Number(e.target.value))}
              onMouseUp={() => onAnalyze()}
              onTouchEnd={() => onAnalyze()}
              className="w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer accent-amber-400"
            />

            <p className="text-[9px] font-mono text-slate-400 leading-tight">{activeRuleCaption}</p>

            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <button
                onClick={() => handleWeightPillClick(25000)}
                className={`py-0.5 text-[10px] font-mono rounded border transition-all cursor-pointer ${
                  loadWeight === 25000
                    ? 'bg-emerald-950 border-emerald-500 text-emerald-300 font-bold'
                    : 'bg-[#070b11] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                25k lb
              </button>
              <button
                onClick={() => handleWeightPillClick(35000)}
                className={`py-0.5 text-[10px] font-mono rounded border transition-all cursor-pointer ${
                  loadWeight === 35000
                    ? 'bg-rose-950 border-rose-500 text-rose-300 font-bold'
                    : 'bg-[#070b11] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                35k (&gt;30k)
              </button>
              <button
                onClick={() => handleWeightPillClick(45000)}
                className={`py-0.5 text-[10px] font-mono rounded border transition-all cursor-pointer ${
                  loadWeight === 45000
                    ? 'bg-orange-950 border-orange-500 text-orange-300 font-bold'
                    : 'bg-[#070b11] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                45k (&gt;40k)
              </button>
            </div>
          </div>

          {/* Primary Action */}
          <button
            onClick={() => onAnalyze()}
            disabled={isLoading}
            className="w-full h-9 px-3 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-semibold text-xs rounded shadow flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="font-mono text-[11px]">Calculating Dispatch...</span>
              </>
            ) : (
              <>
                <Navigation className="w-3.5 h-3.5" />
                <span>Calculate Dispatch</span>
              </>
            )}
          </button>

          {error && (
            <div className="p-2 rounded bg-rose-950/80 border border-rose-500/80 text-rose-300 text-xs flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-tight">{error}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 bg-[#070b11]/80 mt-2">
          <div className="p-2.5 border-y border-slate-800/80 bg-[#0e1420]/80 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-300">
                Telemetry Log
              </span>
              <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                ({filteredCheckpoints.length})
              </span>
            </div>

            <button
              onClick={() => setFilterElevatedOnly(!filterElevatedOnly)}
              className={`text-[10px] font-mono h-5 px-2 rounded border flex items-center gap-1 transition-all cursor-pointer ${
                filterElevatedOnly
                  ? 'bg-amber-950 border-amber-500 text-amber-300 font-bold'
                  : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Filter className="w-2.5 h-2.5" />
              <span>Elevated</span>
            </button>
          </div>

          <div ref={tableBodyRef} className="flex-1 overflow-y-auto">
            {filteredCheckpoints.length === 0 ? (
              <div className="p-4 text-center text-slate-500 text-xs font-mono">
                No checkpoints matching filter.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                <thead className="bg-[#0b0f17] text-slate-500 text-[9px] uppercase tracking-wider sticky top-0 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 px-2">Dist</th>
                    <th className="py-1.5 px-1.5">ETA</th>
                    <th className="py-1.5 px-1.5">Wind</th>
                    <th className="py-1.5 px-1.5">Xwind</th>
                    <th className="py-1.5 px-2 text-right">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {filteredCheckpoints.map((cp) => {
                    const isSelected = selectedCheckpoint?.index === cp.index;
                    return (
                      <tr
                        key={cp.index}
                        onClick={() => onSelectCheckpoint(cp)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-950/80 text-white font-semibold'
                            : 'hover:bg-slate-800/60 text-slate-300'
                        }`}
                      >
                        <td className="py-1.5 px-2 font-bold text-slate-200">
                          {formatDistance(cp.milepost, units).replace('.0 ', '')}
                        </td>
                        <td className="py-1.5 px-1.5 text-slate-400 text-[10px]">
                          {formatHoursElapsed(cp.hours_from_departure)}
                        </td>
                        <td className={`py-1.5 px-1.5 ${cp.wind_speed_mph >= 35 ? 'text-orange-400 font-bold' : 'text-slate-300'}`}>
                          {formatSpeed(cp.wind_speed_mph, units).replace(/ (mph|km\/h)/, '')}
                        </td>
                        <td className={`py-1.5 px-1.5 text-[10px] ${(cp.crosswind_mph || 0) >= 28 ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
                          {cp.crosswind_mph != null ? Math.round(units === 'metric' ? cp.crosswind_mph * 1.609 : cp.crosswind_mph) : '—'}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <span className={`text-[9px] font-bold px-1 py-0.5 rounded ${getRiskBadgeClass(cp.overall_risk)}`}>
                            {cp.overall_risk}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
