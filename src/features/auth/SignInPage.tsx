import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { friendlyError, supabase } from '../../lib/supabase';
import { goLoginEmail } from '../../lib/goLogin';
import { PRACTICE_FALLBACK } from '../../lib/practice';
import { useAuth } from './AuthProvider';
import { AuthLayout } from './AuthLayout';

export function SignInPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [login, setLogin] = useState('');
  // Most patients sign in with their cellphone number (number keypad); some use an email (full keyboard)
  const [byEmail, setByEmail] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (session) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const email = goLoginEmail(login);
    if (!email) return setError(byEmail ? 'Type your email, like you@example.com.' : 'Type your cellphone number, like 082 123 4567.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError(friendlyError(error));
    else navigate('/', { replace: true });
  }

  return (
    <AuthLayout>
      <form className="form" onSubmit={onSubmit} noValidate>
        <h1>Sign in</h1>
        {!supabase ? <p className="alert alert-warn" role="status">This app isn't connected to its database yet.</p> : null}
        <div className="field">
          <label htmlFor="login">{byEmail ? 'Email' : 'Cellphone number'}</label>
          <input id="login" key={byEmail ? 'email' : 'tel'} className="input" type={byEmail ? 'email' : 'text'} inputMode={byEmail ? 'email' : 'tel'}
            autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            placeholder={byEmail ? 'you@example.com' : '082 123 4567'} value={login} onChange={(e) => setLogin(e.target.value)} />
          <button type="button" className="btn btn-link btn-sm login-switch"
            onClick={() => { setByEmail((v) => !v); setLogin(''); setError(null); setTimeout(() => document.getElementById('login')?.focus(), 0); }}>
            {byEmail ? 'Use my cellphone number instead' : 'Use my email instead'}
          </button>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
        <button type="submit" className="btn btn-primary btn-block" disabled={!supabase || busy || !login || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted small">The first time, use the temporary password Kabelo sent you. Forgot your password? WhatsApp or call {PRACTICE_FALLBACK.phone}.</p>
      </form>
    </AuthLayout>
  );
}
