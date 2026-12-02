import { describe, expect, it } from 'vitest';
import { greeting, greetingName } from './greeting';

describe('greeting', () => {
  it('fits the time of day', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(13)).toBe('Good afternoon');
    expect(greeting(19)).toBe('Good evening');
  });
  it('keeps a title with the surname', () => {
    expect(greetingName('Dr A.H. Smith')).toBe('Dr Smith');
    expect(greetingName('Kabelo Nyalungu')).toBe('Kabelo');
    expect(greetingName('Sr Nomsa Dube')).toBe('Sr Dube');
    expect(greetingName('Thandi Mokoena')).toBe('Thandi');
    expect(greetingName('Dr')).toBe('Dr');
    expect(greetingName('  ')).toBe('');
  });
});
