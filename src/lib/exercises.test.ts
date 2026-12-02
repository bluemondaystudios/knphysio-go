import { describe, expect, it } from 'vitest';
import { doneToday, doseText, weekDays, weekText } from './exercises';

const now = new Date(2026, 11, 2, 9, 0); // Wednesday 2 December 2026

describe('home exercises', () => {
  it('writes the dose in words', () => {
    expect(doseText({ sets: 3, reps: 10, hold_seconds: 5, frequency: 'twice a day' })).toBe('3 sets × 10 reps · hold 5 s · twice a day');
    expect(doseText({ sets: 1, reps: null, hold_seconds: null, frequency: null })).toBe('1 set');
    expect(doseText({ sets: null, reps: null, hold_seconds: null, frequency: null })).toBe('');
  });

  it('lays out the last seven days with their ticks', () => {
    const days = weekDays([{ done_on: '2026-12-02', feeling: 'ok', note: null }, { done_on: '2026-11-30', feeling: 'hard', note: null }], now);
    expect(days.map((d) => d.date)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(days[6]).toMatchObject({ label: 'Today', isToday: true, letter: 'W' });
    expect(days[5]!.label).toBe('Yesterday');
    expect(days[4]!.session?.feeling).toBe('hard');
    expect(days.filter((d) => d.session)).toHaveLength(2);
  });

  it('encourages', () => {
    const ticks = (dates: string[]) => weekDays(dates.map((done_on) => ({ done_on, feeling: 'ok' as const, note: null })), now);
    expect(weekText(ticks([]))).toMatch(/Not ticked off yet/);
    expect(weekText(ticks(['2026-12-02']))).toBe('1 of the last 7 days. Keep it up.');
    expect(weekText(ticks(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']))).toBe('5 of the last 7 days. Great going!');
  });

  it('knows whether today is done', () => {
    expect(doneToday([{ done_on: '2026-12-02', feeling: 'easy', note: null }], now)?.feeling).toBe('easy');
    expect(doneToday([{ done_on: '2026-12-01', feeling: 'easy', note: null }], now)).toBeNull();
  });
});
