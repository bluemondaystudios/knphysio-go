import { describe, expect, it } from 'vitest';
import { dayChip, dayChoices, dayProblem, lastDay, sortRequests, waitingCount, wantedText } from './requests';
import type { VisitRequest } from './types';

const now = new Date(2026, 11, 5, 10, 0); // Saturday 5 December 2026

describe('asking for a home visit', () => {
  it('offers the next working days, skipping Sundays', () => {
    expect(dayChoices(now, 4)).toEqual(['2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09']);
  });

  it('labels the day buttons', () => {
    expect(dayChip('2026-12-05', now)).toEqual({ top: 'Today', bottom: '5 Dec' });
    expect(dayChip('2026-12-07', now).top).toBe('Mon');
  });

  it('checks the day the same way the database does', () => {
    expect(dayProblem('2026-12-07', now)).toBeNull();
    expect(dayProblem('2026-12-05', now)).toBeNull();
    expect(dayProblem('2026-12-04', now)).toMatch(/from today/);
    expect(dayProblem('2026-12-06', now)).toMatch(/Monday to Saturday/);
    expect(lastDay(now)).toBe('2027-03-05');
    expect(dayProblem(lastDay(now), now)).toBeNull();
    expect(dayProblem('2027-03-08', now)).toMatch(/three months/);
    expect(dayProblem('', now)).toBe('Choose a day');
  });

  it('describes what was asked for', () => {
    expect(wantedText({ preferred_date: '2026-12-09', preferred_time: 'morning' }, now)).toBe('Wednesday 9 December · Morning (9–12)');
    expect(wantedText({ preferred_date: '2026-12-06', preferred_time: 'any' }, now)).toBe('Tomorrow · Any time (9–6)');
  });

  it('puts waiting requests first', () => {
    const r = (id: string, status: VisitRequest['status'], created_at: string) => ({ id, status, created_at }) as VisitRequest;
    const sorted = sortRequests([r('a', 'booked', '2026-12-04'), r('b', 'waiting', '2026-12-01'), r('c', 'declined', '2026-12-05')]);
    expect(sorted.map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(waitingCount(sorted)).toBe(1);
    expect(waitingCount(undefined)).toBe(0);
  });
});
