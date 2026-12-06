// src/app/shared/format/time-zones.ts
//
// OP174: the workspace time zone list for General settings, and the zone math the course builder
// needs. Same modern names as the API (src/common/time-zone.ts): browsers still report some
// zones by old names (India as "Asia/Calcutta"), which people do not recognise.

const MODERN_NAMES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Dacca': 'Asia/Dhaka',
  'Asia/Thimbu': 'Asia/Thimphu',
  'Asia/Ulan_Bator': 'Asia/Ulaanbaatar',
  'Europe/Kiev': 'Europe/Kyiv',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Pacific/Truk': 'Pacific/Chuuk',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'America/Godthab': 'America/Nuuk',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Louisville': 'America/Kentucky/Louisville',
  'Africa/Asmera': 'Africa/Asmara',
};

export const modernZoneName = (zone: string): string => MODERN_NAMES[zone] ?? zone;

/** "UTC+05:30" for a zone right now. */
export function utcOffsetLabel(zone: string, at = new Date()): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  return part === 'GMT' ? 'UTC+00:00' : part.replace('GMT', 'UTC');
}

export interface ZoneOption { label: string; value: string }

/** Every zone the browser knows, in modern names, as "Asia/Kolkata (UTC+05:30)", sorted by name. */
export function timeZoneOptions(current?: string | null): ZoneOption[] {
  const names = new Set<string>(
    (typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []).map(modernZoneName),
  );
  names.add('UTC');
  if (current) names.add(current);
  return [...names].sort().map((value) => ({ value, label: `${value} (${utcOffsetLabel(value)})` }));
}

/** 'YYYY-MM-DD' of an instant in a zone. */
export function dayInZone(at: Date, zone: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(at).map((x) => [x.type, x.value]),
  );
  return `${p['year']}-${p['month']}-${p['day']}`;
}
