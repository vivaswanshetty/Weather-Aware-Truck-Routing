import React, { useState, useEffect, useRef, useId } from 'react';
import { MapPin, Loader2, X } from 'lucide-react';

interface PlaceSuggestion {
  label: string;       // Inserted into input, e.g. "Chicago, IL"
  city: string;
  state: string;       // Full state name, e.g. "Illinois"
  county?: string;
  population?: number;
}

interface PlaceAutocompleteProps {
  value: string;
  onChange: (val: string) => void;
  onSelect?: (val: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  dotColorClass?: string;
  clearTitle?: string;
}

const STATE_ABBR: Record<string, string> = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA',
  Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA',
  Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO',
  Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ',
  'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH',
  Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
  'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT',
  Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'District of Columbia': 'DC',
};

const ABBR_TO_STATE: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_ABBR).map(([name, abbr]) => [abbr, name])
);

// Instant 0ms suggestions before network response arrives
const TOP_US_HUBS: PlaceSuggestion[] = [
  ['Chicago', 'Illinois'], ['Denver', 'Colorado'], ['Dallas', 'Texas'],
  ['Atlanta', 'Georgia'], ['Los Angeles', 'California'], ['New York', 'New York'],
  ['Houston', 'Texas'], ['Phoenix', 'Arizona'], ['Seattle', 'Washington'],
  ['Minneapolis', 'Minnesota'], ['Salt Lake City', 'Utah'], ['Cheyenne', 'Wyoming'],
  ['Miami', 'Florida'], ['Boston', 'Massachusetts'], ['Detroit', 'Michigan'],
  ['Philadelphia', 'Pennsylvania'], ['San Francisco', 'California'], ['San Diego', 'California'],
  ['San Antonio', 'Texas'], ['Austin', 'Texas'], ['Charlotte', 'North Carolina'],
  ['Nashville', 'Tennessee'], ['Memphis', 'Tennessee'], ['Indianapolis', 'Indiana'],
  ['Columbus', 'Ohio'], ['Cleveland', 'Ohio'], ['Cincinnati', 'Ohio'],
  ['Pittsburgh', 'Pennsylvania'], ['Baltimore', 'Maryland'], ['Milwaukee', 'Wisconsin'],
  ['Kansas City', 'Missouri'], ['St. Louis', 'Missouri'], ['Omaha', 'Nebraska'],
  ['Des Moines', 'Iowa'], ['Portland', 'Oregon'], ['Las Vegas', 'Nevada'],
  ['Albuquerque', 'New Mexico'], ['Boise', 'Idaho'], ['New Orleans', 'Louisiana'],
  ['Tampa', 'Florida'], ['Orlando', 'Florida'], ['Lincoln', 'Nebraska'],
].map(([city, state]) => ({
  label: `${city}, ${STATE_ABBR[state] || state}`,
  city,
  state,
}));

const QUERY_CACHE = new Map<string, PlaceSuggestion[]>();

function toLabel(city: string, state: string): string {
  const abbr = STATE_ABBR[state] || state;
  return abbr ? `${city}, ${abbr}` : city;
}

function parseQuery(raw: string): { cityQuery: string; stateFilter: string } {
  const trimmed = raw.trim();
  if (trimmed.includes(',')) {
    const [cityPart, statePart = ''] = trimmed.split(',');
    const st = statePart.trim();
    const mapped = ABBR_TO_STATE[st.toUpperCase()] || st;
    return { cityQuery: cityPart.trim(), stateFilter: mapped.toLowerCase() };
  }
  const tokens = trimmed.split(/\s+/);
  if (tokens.length >= 2) {
    const last = tokens[tokens.length - 1].toUpperCase();
    if (ABBR_TO_STATE[last]) {
      return { cityQuery: tokens.slice(0, -1).join(' '), stateFilter: ABBR_TO_STATE[last].toLowerCase() };
    }
  }
  return { cityQuery: trimmed, stateFilter: '' };
}

function localHubMatches(raw: string): PlaceSuggestion[] {
  const q = raw.trim().toLowerCase();
  if (!q) return [];
  const starts: PlaceSuggestion[] = [];
  const contains: PlaceSuggestion[] = [];
  for (const hub of TOP_US_HUBS) {
    const hay = `${hub.label} ${hub.state}`.toLowerCase();
    if (hub.city.toLowerCase().startsWith(q) || hub.label.toLowerCase().startsWith(q)) {
      starts.push(hub);
    } else if (hay.includes(q)) {
      contains.push(hub);
    }
  }
  return [...starts, ...contains].slice(0, 6);
}

interface OpenMeteoResult {
  name?: string;
  admin1?: string;
  admin2?: string;
  country_code?: string;
  feature_code?: string;
  population?: number;
}

interface PhotonFeature {
  properties?: {
    name?: string;
    city?: string;
    state?: string;
    county?: string;
    countrycode?: string;
  };
}

function dedupeAndRank(items: PlaceSuggestion[], cityQuery: string): PlaceSuggestion[] {
  const seen = new Set<string>();
  const q = cityQuery.toLowerCase();
  const unique: PlaceSuggestion[] = [];
  for (const item of items) {
    const key = item.label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique
    .sort((a, b) => {
      const aStarts = a.city.toLowerCase().startsWith(q) ? 1 : 0;
      const bStarts = b.city.toLowerCase().startsWith(q) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;
      return (b.population || 0) - (a.population || 0);
    })
    .slice(0, 8);
}

async function fetchUsPlaces(raw: string, signal: AbortSignal): Promise<PlaceSuggestion[]> {
  const key = raw.trim().toLowerCase();
  const cached = QUERY_CACHE.get(key);
  if (cached) return cached;

  const { cityQuery, stateFilter } = parseQuery(raw);
  if (cityQuery.length < 2) return localHubMatches(raw);

  const omUrl =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}` +
    `&count=20&language=en&format=json&countryCode=US`;

  const resp = await fetch(omUrl, { signal });
  let mapped: PlaceSuggestion[] = [];

  if (resp.ok) {
    const data = await resp.json();
    const rawResults: OpenMeteoResult[] = Array.isArray(data?.results) ? data.results : [];
    const usResults = rawResults.filter((r) => {
      if (r.country_code && r.country_code !== 'US') return false;
      if (!r.name || !r.admin1) return false;
      if (stateFilter && !r.admin1.toLowerCase().includes(stateFilter)) return false;
      return true;
    });

    // Prefer populated places and airports over ponds/markers unless sparse
    const primary = usResults.filter(
      (r) => r.feature_code?.startsWith('PPL') || r.feature_code === 'AIRP'
    );
    const chosen = primary.length >= 2 ? primary : usResults;

    mapped = chosen.map((r) => ({
      label: toLabel(r.name!, r.admin1!),
      city: r.name!,
      state: r.admin1!,
      county: r.admin2,
      population: r.population,
    }));
  }

  // Fallback to Photon (OpenStreetMap) for places Open-Meteo misses
  if (mapped.length === 0) {
    const phUrl =
      `https://photon.komoot.io/api/?q=${encodeURIComponent(raw.trim())}` +
      `&limit=10&lang=en&osm_tag=place:city&osm_tag=place:town&osm_tag=place:village&osm_tag=place:hamlet` +
      `&bbox=-179.15,18.91,-66.93,71.39`;
    const phResp = await fetch(phUrl, { signal });
    if (phResp.ok) {
      const phData = await phResp.json();
      const features: PhotonFeature[] = Array.isArray(phData?.features) ? phData.features : [];
      mapped = features
        .map((f) => f.properties)
        .filter((p): p is NonNullable<PhotonFeature['properties']> =>
          Boolean(p && p.countrycode === 'US' && (p.name || p.city) && p.state)
        )
        .filter((p) => !stateFilter || p.state!.toLowerCase().includes(stateFilter))
        .map((p) => {
          const city = p.name || p.city!;
          return {
            label: toLabel(city, p.state!),
            city,
            state: p.state!,
            county: p.county,
          };
        });
    }
  }

  const finalResults = dedupeAndRank(mapped, cityQuery);
  if (finalResults.length > 0) {
    QUERY_CACHE.set(key, finalResults);
  }
  return finalResults;
}

export const PlaceAutocomplete: React.FC<PlaceAutocompleteProps> = ({
  value,
  onChange,
  onSelect,
  onSubmit,
  placeholder,
  dotColorClass = 'bg-sky-400',
  clearTitle = 'Clear location',
}) => {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const skipNextFetchRef = useRef<boolean>(false);
  const listboxId = useId();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const q = value.trim();
    if (q.length < 2) {
      setSuggestions(q.length === 1 ? localHubMatches(q) : []);
      setIsFetching(false);
      setActiveIndex(-1);
      return;
    }

    const cached = QUERY_CACHE.get(q.toLowerCase());
    if (cached) {
      setSuggestions(cached);
      setIsFetching(false);
      setActiveIndex(-1);
      return;
    }

    // Show instant local matches immediately while live API loads
    setSuggestions(localHubMatches(q));
    setIsFetching(true);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetchUsPlaces(q, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(res);
          setActiveIndex(-1);
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          // Keep any local matches already displayed
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsFetching(false);
        }
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const choose = (item: PlaceSuggestion) => {
    skipNextFetchRef.current = true;
    onChange(item.label);
    setSuggestions([]);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelect?.(item.label);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (suggestions.length > 0) {
        e.preventDefault();
        setIsOpen(true);
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (suggestions.length > 0) {
        e.preventDefault();
        setIsOpen(true);
        setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        choose(suggestions[activeIndex]);
      } else {
        setIsOpen(false);
        onSubmit?.();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const showDropdown = isOpen && value.trim().length >= 1 && (suggestions.length > 0 || isFetching);

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative flex items-center">
        <span className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full ${dotColorClass}`} />
        <input
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={(e) => {
            e.target.select();
            if (value.trim().length >= 1) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full bg-[#070b11] border border-slate-800 rounded pl-6 pr-7 py-1 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 text-xs font-mono"
        />
        {isFetching ? (
          <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-sky-400 animate-spin pointer-events-none" />
        ) : (
          value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setSuggestions([]);
                setIsOpen(false);
                setActiveIndex(-1);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-300 rounded cursor-pointer"
              title={clearTitle}
            >
              <X className="w-3 h-3" />
            </button>
          )
        )}
      </div>

      {showDropdown && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1 z-50 max-h-60 overflow-y-auto bg-[#0e1420] border border-slate-700/90 rounded-md shadow-2xl divide-y divide-slate-800/70"
        >
          {suggestions.length === 0 && isFetching ? (
            <li className="px-2.5 py-2 text-[11px] font-mono text-slate-400 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin text-sky-400" />
              <span>Searching US places...</span>
            </li>
          ) : (
            suggestions.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <li
                  key={`${item.label}-${idx}`}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(item);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`px-2.5 py-1.5 flex items-center gap-2 cursor-pointer transition-colors ${
                    isHighlighted ? 'bg-sky-950/90 text-white' : 'text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <MapPin className={`w-3.5 h-3.5 shrink-0 ${isHighlighted ? 'text-sky-400' : 'text-slate-500'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono font-semibold truncate">{item.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {item.county ? `${item.county} County, ${item.state}` : item.state}
                    </div>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
};
