// How visits are shown to the patient.
import type { Visit, VisitKind, VisitStatus } from './types';

export const KIND_LABEL: Record<VisitKind, string> = { home_visit: 'Home visit', in_person: 'At the practice', virtual: 'Video call', telephonic: 'Phone call' };
export const STATUS_LABEL: Record<VisitStatus, string> = { booked: 'Booked', arrived: 'In progress', seen: 'Done', no_show: 'Missed', cancelled: 'Cancelled' };
export const STATUS_TONE: Record<VisitStatus, 'blue' | 'amber' | 'green' | 'red' | 'grey'> = { booked: 'blue', arrived: 'amber', seen: 'green', no_show: 'red', cancelled: 'grey' };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "Today", "Tomorrow", or "Thursday 4 December" (in the phone's time zone) */
export function visitDay(startsAt: string, now: Date = new Date()): string {
  const d = new Date(startsAt);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}

/** "09:00–10:00" */
export function visitTime(v: Pick<Visit, 'starts_at' | 'duration_minutes'>): string {
  const s = new Date(v.starts_at);
  const e = new Date(s.getTime() + v.duration_minutes * 60_000);
  return `${pad(s.getHours())}:${pad(s.getMinutes())}–${pad(e.getHours())}:${pad(e.getMinutes())}`;
}

/** Upcoming (booked or in progress, not yet ended) and earlier visits, both in a sensible order. */
export function splitVisits(visits: Visit[], now: Date = new Date()): { upcoming: Visit[]; earlier: Visit[] } {
  const ends = (v: Visit) => new Date(v.starts_at).getTime() + v.duration_minutes * 60_000;
  const upcoming = visits.filter((v) => (v.status === 'booked' || v.status === 'arrived') && ends(v) >= now.getTime())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const earlier = visits.filter((v) => !upcoming.includes(v)).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  return { upcoming, earlier };
}

export function whatsAppText(firstName: string, next: Visit | undefined): string {
  return next
    ? `Hi Kabelo, it's ${firstName}. About my visit on ${visitDay(next.starts_at)} at ${visitTime(next).slice(0, 5)}: `
    : `Hi Kabelo, it's ${firstName}. `;
}
