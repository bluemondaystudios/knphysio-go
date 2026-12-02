import { describe, expect, it } from 'vitest';
import { checkinSeries, painSummary, painWords, todaysCheckin } from './pain';

describe('pain check-in', () => {
  it('puts the number in words', () => {
    expect([0, 2, 5, 8, 10].map(painWords)).toEqual(['No pain', 'Mild', 'Moderate', 'Severe', 'Worst pain imaginable']);
  });
  it('finds today’s check-in', () => {
    const now = new Date(2026, 11, 2, 20, 0);
    expect(todaysCheckin([{ checked_on: '2026-12-02', pain: 3, note: null }], now)?.pain).toBe(3);
    expect(todaysCheckin([{ checked_on: '2026-12-01', pain: 3, note: null }], now)).toBeNull();
  });
  it('charts and sums up', () => {
    const c = [{ checked_on: '2026-12-02', pain: 3, note: null }, { checked_on: '2026-11-25', pain: 6, note: null }];
    expect(checkinSeries(c).points.map((p) => p.value)).toEqual([6, 3]);
    expect(painSummary(c)).toMatch(/lower .* \(6 → 3\)/);
    expect(painSummary([c[0]!])).toBeNull();
    expect(painSummary([{ ...c[1]!, pain: 2 }, c[0]!])).toMatch(/higher/);
  });
});
