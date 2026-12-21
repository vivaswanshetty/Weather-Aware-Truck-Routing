import React from 'react';
import {
  ShieldCheck,
  AlertOctagon,
  CheckCircle2,
  ChevronRight,
  Navigation,
  PanelRightClose,
  PanelRightOpen,
  Share2,
  ClipboardCopy,
  Clock,
  Sparkles,
} from 'lucide-react';
import { RouteOption, DepartureWindow } from '../types/routing';
import { getRiskHex, getRiskBadgeClass } from '../utils/riskColors';
import { UnitSystem, formatDistance } from '../utils/units';
import { LiquidGlass } from './LiquidGlass';

interface RouteComparisonDeckProps {
  routes: RouteOption[];
  activeRouteId: string;
  onSelectRoute: (id: string) => void;
  recommendationReason: string | null;
  isOpen?: boolean;
  onToggleOpen?: () => void;
  isLoading?: boolean;
  departureWindows?: DepartureWindow[];
  optimalOffsetHours?: number;
  onSelectDepartureOffset?: (offsetHours: number) => void;
  onShareLink?: () => void;
  onCopyBrief?: () => void;
  units?: UnitSystem;
}

export const RouteComparisonDeck: React.FC<RouteComparisonDeckProps> = ({
  routes,
  activeRouteId,
  onSelectRoute,
  recommendationReason,
  isOpen = true,
  onToggleOpen,
  isLoading = false,
  departureWindows = [],
  optimalOffsetHours,
  onSelectDepartureOffset,
  onShareLink,
  onCopyBrief,
  units = 'imperial',
}) => {
  if (isLoading && (!routes || routes.length === 0)) {
    return (
      <LiquidGlass
        radius={12}
        tint={0.62}
        className="absolute top-4 right-4 z-20 w-[368px] max-w-[calc(100vw-32px)] p-3 space-y-2.5"
      >
        <div className="h-4 w-40 rounded skeleton-shimmer" />
        <div className="h-10 w-full rounded skeleton-shimmer" />
        {[0, 1, 2].map((k) => (
          <div key={k} className="p-2.5 rounded-md border border-white/10 space-y-2">
            <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
            <div className="h-3 w-1/2 rounded skeleton-shimmer" />
            <div className="h-2 w-full rounded skeleton-shimmer" />
          </div>
        ))}
      </LiquidGlass>
    );
  }

  if (!routes || routes.length === 0) return null;

  const recommendedRoute = routes.find((r) => r.is_recommended) || routes[0];
  const activeRoute = routes.find((r) => r.route_id === activeRouteId) || recommendedRoute;
  const isAdvised = recommendedRoute?.is_travel_advised ?? true;

  const fastestSec = Math.min(...routes.map((r) => r.travel_time_seconds));
  const maxBadMiles = Math.max(...routes.map((r) => r.no_travel_miles + r.severe_miles));

  // Minimized Compact Liquid Glass Pill View
  if (!isOpen) {
    return (
      <LiquidGlass
        radius={10}
        bevelDepth={10}
        scale={22}
        aberration={2}
        tint={0.60}
        onClick={onToggleOpen}
        className="absolute top-4 right-4 z-20 px-3 py-1.5 flex items-center gap-2 cursor-pointer transition-all select-none text-slate-100 hover:border-white/30"
        title="Expand corridor comparison deck"
      >
        <Navigation className="w-3.5 h-3.5 text-sky-400" />
        <span className="text-[11px] font-mono font-bold text-slate-200">3 Routes</span>
        <span className="text-slate-600">•</span>
        <span className="text-[11px] text-sky-300 font-medium truncate max-w-[140px]">
          #{routes.findIndex((r) => r.route_id === activeRouteId) + 1} {activeRoute.name.replace(/^Via\s+/i, '')}
        </span>
        <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${getRiskBadgeClass(activeRoute.overall_route_risk)}`}>
          {activeRoute.overall_route_risk}
        </span>
        <PanelRightOpen className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
      </LiquidGlass>
    );
  }

  return (
    <LiquidGlass
      radius={12}
      bevelDepth={14}
      scale={32}
      aberration={2.5}
      tint={0.62}
      className={`absolute top-4 right-4 z-20 w-[374px] max-w-[calc(100vw-32px)] text-slate-100 flex flex-col overflow-hidden ${
        !isAdvised ? '!border-rose-500/50 shadow-[0_0_40px_-10px_rgba(239,68,68,0.45)]' : ''
      }`}
    >
      {/* Top Header */}
      <div className="p-3 border-b border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-200">
              Corridor Comparison
            </span>
          </div>

          <div className="flex items-center gap-1">
            {isAdvised ? (
              <span className="inline-flex items-center gap-1 text-[9px] font-semibold tracking-wide uppercase px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 font-mono">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                Advised
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[9px] font-bold tracking-wide uppercase px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500 font-mono animate-pulse">
                <AlertOctagon className="w-2.5 h-2.5 text-rose-400" />
                No Travel
              </span>
            )}

            {onShareLink && (
              <button
                onClick={onShareLink}
                className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Copy shareable route URL"
              >
                <Share2 className="w-3 h-3" />
              </button>
            )}
            {onCopyBrief && (
              <button
                onClick={onCopyBrief}
                className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Copy driver dispatch brief"
              >
                <ClipboardCopy className="w-3 h-3" />
              </button>
            )}
            {onToggleOpen && (
              <button
                onClick={onToggleOpen}
                className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                title="Minimize corridor comparison deck"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Recommendation Reason */}
        {recommendationReason && (
          <div className="mt-2 text-[11px] leading-relaxed text-slate-200 bg-black/35 rounded p-2 border border-white/10 flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
            <p className="line-clamp-2">{recommendationReason}</p>
          </div>
        )}

        {/* Optimal Departure Window Strip (+0h, +3h, +6h, +12h, +24h) */}
        {departureWindows.length > 0 && (
          <div className="mt-2">
            <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-slate-400 mb-1">
              <span className="flex items-center gap-1">
                <Clock className="w-2.5 h-2.5 text-sky-400" />
                Best Departure Window
              </span>
              {optimalOffsetHours != null && optimalOffsetHours > 0 && (
                <span className="text-emerald-300 flex items-center gap-0.5 font-bold">
                  <Sparkles className="w-2.5 h-2.5" />
                  Leave +{optimalOffsetHours}h
                </span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {departureWindows.map((win) => {
                const isBest = win.offset_hours === optimalOffsetHours;
                const dotColor = getRiskHex(win.overall_route_risk);
                return (
                  <button
                    key={win.offset_hours}
                    onClick={() => onSelectDepartureOffset?.(win.offset_hours)}
                    className={`rounded py-1 px-1 text-center font-mono text-[9px] border transition-all cursor-pointer ${
                      isBest
                        ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200 font-bold'
                        : 'bg-black/30 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                    title={`Depart +${win.offset_hours}h: ${win.overall_route_risk} (No Travel: ${win.no_travel_miles} mi, Severe: ${win.severe_miles} mi)`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dotColor }} />
                      <span>+{win.offset_hours}h</span>
                    </div>
                    <div className="text-[8px] text-slate-400 truncate">
                      {win.no_travel_miles + win.severe_miles > 0
                        ? `${Math.round(win.no_travel_miles + win.severe_miles)}m`
                        : 'Clear'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3 Routes Stacked Cards */}
      <div className="p-2 space-y-2 max-h-[calc(100vh-370px)] overflow-y-auto">
        {routes.map((route, idx) => {
          const isSelected = route.route_id === activeRouteId;
          const totalMiles = route.total_distance_miles || 1;
          const deltaMin = Math.round((route.travel_time_seconds - fastestSec) / 60);
          const badMiles = route.no_travel_miles + route.severe_miles;
          const avoidedBad = Math.max(0, maxBadMiles - badMiles);

          const pNoTravel = (route.no_travel_miles / totalMiles) * 100;
          const pSevere = (route.severe_miles / totalMiles) * 100;
          const pHigh = (route.high_miles / totalMiles) * 100;
          const pModerate = (route.moderate_miles / totalMiles) * 100;
          const pLow = (route.low_miles / totalMiles) * 100;

          return (
            <div
              key={route.route_id}
              onClick={() => onSelectRoute(route.route_id)}
              style={{ animationDelay: `${idx * 70}ms` }}
              className={`rounded-md p-2.5 border transition-all cursor-pointer animate-fade-up ${
                isSelected
                  ? 'bg-sky-950/45 border-sky-400/80 shadow-md ring-1 ring-sky-400/30'
                  : 'bg-black/25 border-white/10 hover:bg-white/5 hover:border-white/20'
              }`}
            >
              {/* Row 1 */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                      route.is_recommended
                        ? 'bg-sky-950 text-sky-300 border border-sky-500/60'
                        : 'bg-slate-800/80 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {route.is_recommended ? '#1 REC' : `#${idx + 1} ALT`}
                  </span>
                  <span className="text-xs font-semibold text-slate-100 truncate tracking-tight">
                    {route.name}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${getRiskBadgeClass(route.overall_route_risk)}`}>
                    {route.overall_route_risk}
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isSelected ? 'rotate-90 text-sky-400' : ''}`} />
                </div>
              </div>

              {/* Row 2: Distance, Duration, Deltas & Average Risk Score */}
              <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono tabular-nums text-slate-400">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-100 font-medium">{formatDistance(route.total_distance_miles, units)}</span>
                  <span className="text-slate-600">•</span>
                  <span className="text-slate-200">{route.travel_time_formatted}</span>
                  {deltaMin === 0 ? (
                    <span className="text-[9px] px-1 rounded bg-sky-500/15 text-sky-300">Fastest</span>
                  ) : (
                    <span className="text-[9px] px-1 rounded bg-amber-500/15 text-amber-300">+{deltaMin}m</span>
                  )}
                  {avoidedBad > 0 && (
                    <span className="text-[9px] px-1 rounded bg-emerald-500/15 text-emerald-300">
                      -{formatDistance(avoidedBad, units)} sev
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-0.5 text-[10px] shrink-0">
                  <span className="font-bold text-slate-200">{route.average_risk_score.toFixed(2)}</span>
                  <span className="text-slate-500">/5</span>
                </div>
              </div>

              {/* Row 3: Proportional Stacked Risk Bar */}
              <div className="mt-2">
                <div className="h-1.5 w-full rounded-sm overflow-hidden flex bg-slate-800/90">
                  {pNoTravel > 0 && <div style={{ width: `${pNoTravel}%`, backgroundColor: getRiskHex('NO_TRAVEL') }} />}
                  {pSevere > 0 && <div style={{ width: `${pSevere}%`, backgroundColor: getRiskHex('SEVERE') }} />}
                  {pHigh > 0 && <div style={{ width: `${pHigh}%`, backgroundColor: getRiskHex('HIGH') }} />}
                  {pModerate > 0 && <div style={{ width: `${pModerate}%`, backgroundColor: getRiskHex('MODERATE') }} />}
                  {pLow > 0 && <div style={{ width: `${pLow}%`, backgroundColor: getRiskHex('LOW') }} />}
                </div>

                {/* Mileage Breakdown Row */}
                <div className="grid grid-cols-5 gap-1 mt-1.5 text-[9px] font-mono tabular-nums text-center">
                  <div className="bg-black/30 rounded py-0.5 border border-white/5">
                    <span className="block text-emerald-400 font-semibold">{Math.round(route.low_miles)}</span>
                    <span className="text-slate-500 text-[8px] uppercase">Low</span>
                  </div>
                  <div className="bg-black/30 rounded py-0.5 border border-white/5">
                    <span className="block text-amber-400 font-semibold">{Math.round(route.moderate_miles)}</span>
                    <span className="text-slate-500 text-[8px] uppercase">Mod</span>
                  </div>
                  <div className="bg-black/30 rounded py-0.5 border border-white/5">
                    <span className="block text-orange-400 font-semibold">{Math.round(route.high_miles)}</span>
                    <span className="text-slate-500 text-[8px] uppercase">High</span>
                  </div>
                  <div className="bg-black/30 rounded py-0.5 border border-white/5">
                    <span className="block text-red-400 font-semibold">{Math.round(route.severe_miles)}</span>
                    <span className="text-slate-500 text-[8px] uppercase">Sev</span>
                  </div>
                  <div className="bg-black/30 rounded py-0.5 border border-white/5">
                    <span className={`block font-bold ${route.no_travel_miles > 0 ? 'text-rose-400' : 'text-slate-600'}`}>
                      {Math.round(route.no_travel_miles)}
                    </span>
                    <span className="text-slate-500 text-[8px] uppercase">NoTrvl</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </LiquidGlass>
  );
};
