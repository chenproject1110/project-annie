import type { Prefs } from '@/context/PrefsContext';

type Zone = Prefs['zone'];

const tz = (zone: Zone) => (zone === 'JST' ? 'Asia/Tokyo' : undefined);

export const unixNow = () => Date.now() / 1000;

/** "in 3 h", "20 min ago" */
export function ago(at: number, now: number): string {
  const s = Math.abs(at - now);
  const h = s / 3600;
  const v = h < 1 ? `${Math.max(1, Math.round(s / 60))} min` : h < 24 ? `${Math.floor(h)} h` : `${Math.round(h / 24)} d`;
  return at > now ? `in ${v}` : `${v} ago`;
}

/** Making a formatter costs a hundred times more than using one, and the week shows dozens of times. */
const formats = new Map<string, Intl.DateTimeFormat>();

export function dateIn(at: number, zone: Zone, options: Intl.DateTimeFormatOptions): string {
  const key = zone + JSON.stringify(options);
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone: tz(zone), ...options });
    formats.set(key, format);
  }
  return format.format(at * 1000);
}

const CLOCK = { hour: '2-digit', minute: '2-digit' } as const;
export const clock = (at: number, zone: Zone) => dateIn(at, zone, CLOCK);

/** Monday to Sunday around `now` as eight midnights, so day i runs from [i] to [i + 1]. */
export function weekBounds(zone: Zone, now: number): number[] {
  if (zone === 'JST') {
    const today = Math.floor((now + 32_400) / 86_400) * 86_400;
    const weekday = (new Date(today * 1000).getUTCDay() + 6) % 7;
    return Array.from({ length: 8 }, (_, i) => today - 32_400 + (i - weekday) * 86_400);
  }
  const d = new Date(now * 1000);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, i) => {
    const day = new Date(d);
    day.setDate(d.getDate() + i); // setDate, not +24 h: clocks change in some countries
    return day.getTime() / 1000;
  });
}
