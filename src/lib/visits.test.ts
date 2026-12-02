import { describe, expect, it } from 'vitest';
import { splitVisits, visitDay, visitTime, whatsAppText } from './visits';
import type { Visit } from './types';

const now = new Date(2026, 11, 2, 10, 0);   // Wed 2 Dec 2026, 10:00 local
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const v = (p: Partial<Visit>): Visit => ({ id: Math.random().toString(), starts_at: at(3, 9), duration_minutes: 60, kind: 'home_visit', status: 'booked', reason: null, clinician_name: 'Kabelo Nyalungu', address: null, ...p });

describe('visits', () => {
  it('names the day', () => {
    expect(visitDay(at(2, 15), now)).toBe('Today');
    expect(visitDay(at(3, 9), now)).toBe('Tomorrow');
    expect(visitDay(at(4, 9), now)).toBe('Friday 4 December');
    expect(visitDay(new Date(2027, 0, 5, 9).toISOString(), now)).toBe('Tuesday 5 January 2027');
  });
  it('gives the time span', () => {
    expect(visitTime(v({ starts_at: at(3, 9, 30), duration_minutes: 45 }))).toBe('09:30–10:15');
  });
  it('splits upcoming from earlier', () => {
    const later = v({ starts_at: at(5, 9) });
    const soon = v({ starts_at: at(3, 9) });
    const happening = v({ starts_at: at(2, 9, 30), status: 'arrived' });
    const done = v({ starts_at: at(1, 9), status: 'seen' });
    const cancelled = v({ starts_at: at(6, 9), status: 'cancelled' });
    const r = splitVisits([later, done, soon, cancelled, happening], now);
    expect(r.upcoming).toEqual([happening, soon, later]);
    expect(r.earlier).toEqual([cancelled, done]);
  });
  it('starts a WhatsApp message about the next visit', () => {
    expect(whatsAppText('Thabo', v({ starts_at: at(3, 9) }))).toMatch(/^Hi Kabelo, it's Thabo\. About my visit on .+ at 09:00: $/);
  });
});
