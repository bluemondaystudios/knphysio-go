// Asking for a home visit: the days on offer, the wording, and the same checks the database makes.
import type { PreferredTime, RequestStatus, VisitRequest } from './types';
import { visitDay } from './visits';

export const TIME_LABEL: Record<PreferredTime, string> = { morning: 'Morning', afternoon: 'Afternoon', late: 'Late afternoon', any: 'Any time' };
export const TIME_HINT: Record<PreferredTime, string> = { morning: '9–12', afternoon: '12–3', late: '3–6', any: '9–6' };
export const REQUEST_LABEL: Record<RequestStatus, string> = { waiting: 'Waiting for a reply', booked: 'Booked', declined: 'Not possible', withdrawn: 'Withdrawn' };
export const REQUEST_TONE: Record<RequestStatus, 'amber' | 'green' | 'red' | 'grey'> = { waiting: 'amber', booked: 'green', declined: 'red', withdrawn: 'grey' };
export const MAX_WAITING = 2;
const MAX_DAYS_AHEAD = 90;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number) as [number, number, number]; return new Date(y, m - 1, d); };

/** The next `count` days Kabelo does home visits (Monday to Saturday), starting today. */
export function dayChoices(now: Date = new Date(), count = 6): string[] {
  const out: string[] = [];
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  while (out.length < count) {
    if (d.getDay() !== 0) out.push(iso(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** "Today", "Tomorrow", "Wed 9", for the day buttons */
export function dayChip(dateIso: string, now: Date = new Date()): { top: string; bottom: string } {
  const d = parse(dateIso);
  const diff = Math.round((d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
  const wd = d.toLocaleDateString('en-ZA', { weekday: 'short' });
  const md = `${d.getDate()} ${d.toLocaleDateString('en-ZA', { month: 'short' })}`;
  return { top: diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : wd, bottom: md };
}

/** The latest day that can be asked for (yyyy-mm-dd) */
export function lastDay(now: Date = new Date()): string {
  return iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + MAX_DAYS_AHEAD));
}

/** What's wrong with a chosen day, in words; null when it's fine. Same rules as go_request_visit(). */
export function dayProblem(dateIso: string, now: Date = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return 'Choose a day';
  const d = parse(dateIso);
  if (dateIso < iso(now)) return 'Choose a day from today onwards';
  if (dateIso > lastDay(now)) return 'Choose a day in the next three months';
  if (d.getDay() === 0) return 'Home visits are Monday to Saturday. Choose another day.';
  return null;
}

/** "Wednesday 9 December · Morning (9–12)" */
export function wantedText(r: Pick<VisitRequest, 'preferred_date' | 'preferred_time'>, now: Date = new Date()): string {
  const d = parse(r.preferred_date);
  return `${visitDay(d.toISOString(), now)} · ${TIME_LABEL[r.preferred_time]} (${TIME_HINT[r.preferred_time]})`;
}

/** Requests worth showing: waiting ones first, then the latest answers. */
export function sortRequests(list: VisitRequest[]): VisitRequest[] {
  return [...list].sort((a, b) => (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || b.created_at.localeCompare(a.created_at));
}

export function waitingCount(list: VisitRequest[] | undefined): number {
  return (list ?? []).filter((r) => r.status === 'waiting').length;
}
