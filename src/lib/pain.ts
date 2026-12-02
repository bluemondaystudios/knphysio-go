// The daily pain check-in: 0 to 10, in words, and as a chart series.
import type { Series } from './progress';
import type { PainCheckin } from './types';
import { isoDay } from './exercises';

/** Words under the number, as on a standard pain scale. */
export function painWords(pain: number): string {
  if (pain === 0) return 'No pain';
  if (pain <= 3) return 'Mild';
  if (pain <= 6) return 'Moderate';
  if (pain <= 9) return 'Severe';
  return 'Worst pain imaginable';
}

export function todaysCheckin(checkins: PainCheckin[], now: Date = new Date()): PainCheckin | null {
  return checkins.find((c) => c.checked_on === isoDay(now)) ?? null;
}

/** The patient's check-ins as one series for the progress chart. */
export function checkinSeries(checkins: PainCheckin[]): Series {
  return {
    key: 'checkins', kind: 'pain', label: 'Pain', side: null, title: 'Your pain check-ins', unit: '/10', scaleMax: 10, better: 'lower',
    points: [...checkins].sort((a, b) => a.checked_on.localeCompare(b.checked_on)).map((c) => ({ date: c.checked_on, value: c.pain, id: c.checked_on })),
  };
}

/** Plain words about the last two weeks: "Lower than two weeks ago (6 → 3)". */
export function painSummary(checkins: PainCheckin[]): string | null {
  const s = [...checkins].sort((a, b) => a.checked_on.localeCompare(b.checked_on));
  if (s.length < 2) return null;
  const first = s[0]!.pain;
  const last = s[s.length - 1]!.pain;
  if (last < first) return `Your pain is lower than when you started checking in (${first} → ${last}). Well done.`;
  if (last > first) return `Your pain is higher than when you started checking in (${first} → ${last}). Let Kabelo know if it keeps going up.`;
  return `Your pain is about the same as when you started checking in (${last}/10).`;
}
