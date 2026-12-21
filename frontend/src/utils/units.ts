export type UnitSystem = 'imperial' | 'metric';

export function formatDistance(miles: number, units: UnitSystem): string {
  return units === 'metric'
    ? `${(miles * 1.60934).toFixed(1)} km`
    : `${miles.toFixed(1)} mi`;
}

export function formatSpeed(mph: number, units: UnitSystem): string {
  return units === 'metric'
    ? `${(mph * 1.60934).toFixed(0)} km/h`
    : `${mph.toFixed(0)} mph`;
}

export function formatTemp(tempF: number, units: UnitSystem): string {
  return units === 'metric'
    ? `${(((tempF - 32) * 5) / 9).toFixed(1)}°C`
    : `${tempF.toFixed(1)}°F`;
}

export function formatPrecip(inHr: number, units: UnitSystem): string {
  return units === 'metric'
    ? `${(inHr * 25.4).toFixed(1)} mm/h`
    : `${inHr.toFixed(2)} in/hr`;
}

export function formatWeight(lbs: number, units: UnitSystem): string {
  return units === 'metric'
    ? `${Math.round(lbs * 0.453592).toLocaleString()} kg`
    : `${Math.round(lbs).toLocaleString()} lb`;
}

export function weatherEmoji(code?: number | null): string {
  if (code == null) return '🌤️';
  if (code >= 95) return '⛈️';
  if (code >= 71 && code <= 86) return '❄️';
  if (code >= 51 && code <= 67) return '🌧️';
  if (code >= 45 && code <= 48) return '🌫️';
  if (code >= 1 && code <= 3) return '⛅';
  return '☀️';
}

export function bearingToCompass(deg?: number | null): string {
  if (deg == null) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}
