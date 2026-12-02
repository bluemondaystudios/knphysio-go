// Home exercises as the patient sees them: the dose in words, the week of ticks, and how it felt.
import type { ExerciseSession, Feeling, ProgrammeExercise } from './types';

export const FEELING_LABEL: Record<Feeling, string> = { easy: 'Easy', ok: 'OK', hard: 'Hard' };
export const FEELING_HINT: Record<Feeling, string> = { easy: 'No trouble', ok: 'Manageable', hard: 'Painful or a struggle' };
/** How far back a day can be ticked off (same as go_log_session()) */
export const TICK_DAYS = 7;

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "3 sets × 10 reps · hold 5 s · twice a day" (as in the admin app) */
export function doseText(i: Pick<ProgrammeExercise, 'sets' | 'reps' | 'hold_seconds' | 'frequency'>): string {
  const parts: string[] = [];
  if (i.sets && i.reps) parts.push(`${i.sets} ${i.sets === 1 ? 'set' : 'sets'} × ${i.reps} ${i.reps === 1 ? 'rep' : 'reps'}`);
  else if (i.sets) parts.push(`${i.sets} ${i.sets === 1 ? 'set' : 'sets'}`);
  else if (i.reps) parts.push(`${i.reps} ${i.reps === 1 ? 'rep' : 'reps'}`);
  if (i.hold_seconds) parts.push(`hold ${i.hold_seconds} s`);
  if (i.frequency) parts.push(i.frequency);
  return parts.join(' · ');
}

export interface WeekDay {
  date: string;
  letter: string;
  label: string;
  isToday: boolean;
  session: ExerciseSession | null;
}

/** The last seven days ending today, oldest first, each with its tick (if any). */
export function weekDays(sessions: ExerciseSession[], now: Date = new Date()): WeekDay[] {
  const byDay = new Map(sessions.map((s) => [s.done_on, s]));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
    const date = isoDay(d);
    return {
      date,
      letter: d.toLocaleDateString('en-ZA', { weekday: 'narrow' }),
      label: i === 6 ? 'Today' : i === 5 ? 'Yesterday' : d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' }),
      isToday: i === 6,
      session: byDay.get(date) ?? null,
    };
  });
}

/** Encouraging words for the week so far. */
export function weekText(days: WeekDay[]): string {
  const n = days.filter((d) => d.session).length;
  if (n === 0) return 'Not ticked off yet this week. Every session helps.';
  if (n === 7) return 'Every day this week. Excellent!';
  if (n >= 5) return `${n} of the last 7 days. Great going!`;
  return `${n} of the last 7 days. Keep it up.`;
}

/** Is today ticked off? */
export function doneToday(sessions: ExerciseSession[], now: Date = new Date()): ExerciseSession | null {
  return sessions.find((s) => s.done_on === isoDay(now)) ?? null;
}
