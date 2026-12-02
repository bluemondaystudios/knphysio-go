import { describe, expect, it } from 'vitest';
import { friendlyError } from './supabase';

describe('friendlyError', () => {
  it('says what went wrong in plain words', () => {
    expect(friendlyError({ message: 'Invalid login credentials' })).toMatch(/number \(or email\) and password don't match/);
    expect(friendlyError(new TypeError('Failed to fetch'))).toMatch(/Couldn't reach the server/);
    expect(friendlyError({ message: 'Password should be at least 8 characters' })).toBe('Choose a longer password: at least 8 characters.');
    expect(friendlyError({ message: 'New password should be different from the old password.' })).toBe('Choose a new password, different from the temporary one.');
    expect(friendlyError({ message: "This login isn't linked to a patient. Contact the practice." })).toBe("This login isn't linked to a patient. Contact the practice.");
  });
});
