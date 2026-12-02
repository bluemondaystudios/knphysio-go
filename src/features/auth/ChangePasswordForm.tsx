import { useState } from 'react';
import { useChangePassword } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { attempt } from '../../lib/attempt';
import { useOnline } from '../../lib/useOnline';

export const MIN_PASSWORD = 8;

/** Choosing your own password: required at the first sign-in, and available under Me. */
export function ChangePasswordForm({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const online = useOnline();
  const change = useChangePassword();
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <form className="form" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (pw.length < MIN_PASSWORD) return setError(`Choose a password of at least ${MIN_PASSWORD} characters.`);
      if (pw !== again) return setError('The two passwords are different. Type the same one twice.');
      setError(null);
      if (await attempt(() => change.mutateAsync(pw))) onDone?.();
    }}>
      {first ? <><h1>Choose your password</h1><p className="muted">You signed in with a temporary password. Choose your own now; only you will know it.</p></> : null}
      <div className="field">
        <label htmlFor="pw">New password</label>
        <input id="pw" className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <span className="hint">At least {MIN_PASSWORD} characters</span>
      </div>
      <div className="field">
        <label htmlFor="pw2">Type it again</label>
        <input id="pw2" className="input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      </div>
      {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
      {change.isError ? <p className="alert alert-error" role="alert">{friendlyError(change.error)}</p> : null}
      <button type="submit" className="btn btn-primary btn-block" disabled={!online || change.isPending}>{change.isPending ? 'Saving…' : 'Save password'}</button>
    </form>
  );
}
