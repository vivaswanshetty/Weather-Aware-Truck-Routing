export interface NwsAlertFeature {
  type: 'Feature';
  geometry: GeoJSON.Geometry;
  properties: {
    event: string;
    severity: string;
    headline: string;
    areaDesc: string;
    expires?: string;
    color: string;
  };
}

export interface NwsAlertCollection {
  type: 'FeatureCollection';
  features: NwsAlertFeature[];
}

const RELEVANT_EVENTS =
  /blizzard|winter storm|ice storm|high wind|wind advisory|flash flood|flood warning|tornado|severe thunderstorm|freezing rain|snow squall|extreme cold|fog advisory/i;

function severityColor(sev: string): string {
  switch ((sev || '').toLowerCase()) {
    case 'extreme':
      return '#d946ef';
    case 'severe':
      return '#ef4444';
    case 'moderate':
      return '#f97316';
    default:
      return '#eab308';
  }
}

/**
 * Fetches live US National Weather Service active alert polygons intersecting the route bounding box.
 * Free, no API key, CORS-enabled.
 */
export async function fetchNwsAlerts(
  minLat: number,
  maxLat: number,
  minLon: number,
  maxLon: number,
  signal?: AbortSignal
): Promise<NwsAlertCollection> {
  const empty: NwsAlertCollection = { type: 'FeatureCollection', features: [] };
  try {
    // Query active US alerts filtered to weather hazards (capped fast)
    const url = 'https://api.weather.gov/alerts/active?status=actual&message_type=alert&severity=Extreme,Severe,Moderate';
    const resp = await fetch(url, {
      headers: { Accept: 'application/geo+json' },
      signal,
    });
    if (!resp.ok) return empty;
    const data = await resp.json();
    const raw: Array<{ geometry?: GeoJSON.Geometry | null; properties?: Record<string, string> }> =
      Array.isArray(data?.features) ? data.features : [];

    const pad = 1.5;
    const loLat = minLat - pad;
    const hiLat = maxLat + pad;
    const loLon = minLon - pad;
    const hiLon = maxLon + pad;

    const intersectsBbox = (geom: GeoJSON.Geometry): boolean => {
      const scan = (coords: unknown): boolean => {
        if (!Array.isArray(coords)) return false;
        if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
          const [lon, lat] = coords as [number, number];
          return lat >= loLat && lat <= hiLat && lon >= loLon && lon <= hiLon;
        }
        return coords.some(scan);
      };
      return 'coordinates' in geom ? scan(geom.coordinates) : false;
    };

    const features: NwsAlertFeature[] = [];
    for (const f of raw) {
      const p = f.properties || {};
      const event = p.event || '';
      if (!f.geometry || !RELEVANT_EVENTS.test(event) || !intersectsBbox(f.geometry)) {
        continue;
      }
      features.push({
        type: 'Feature',
        geometry: f.geometry,
        properties: {
          event,
          severity: p.severity || 'Moderate',
          headline: p.headline || event,
          areaDesc: p.areaDesc || '',
          expires: p.expires,
          color: severityColor(p.severity || ''),
        },
      });
      if (features.length >= 60) break;
    }

    return { type: 'FeatureCollection', features };
  } catch {
    return empty;
  }
}
