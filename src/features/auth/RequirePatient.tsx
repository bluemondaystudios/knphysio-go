import { createContext, useContext, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useMe } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { PRACTICE_FALLBACK } from '../../lib/practice';
import { toWhatsAppNumber } from '../../lib/phone';
import type { Me } from '../../lib/types';
import { useAuth } from './AuthProvider';
import { AuthLayout } from './AuthLayout';
import { ChangePasswordForm } from './ChangePasswordForm';
import { signOut } from './signOut';

const MeContext = createContext<Me | null>(null);
/** The signed-in patient. Only used under RequirePatient, so never null there. */
export function useMeContext(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMeContext outside RequirePatient');
  return me;
}

/** Signed in, linked to a patient file, and using their own password: otherwise the right next step. */
export function RequirePatient({ children }: { children: ReactNode }) {
  const { ready, session } = useAuth();
  const me = useMe(!!session);
  if (!ready) return <div className="splash" aria-busy="true" />;
  if (!session) return <Navigate to="/sign-in" replace />;
  if (me.isError) {
    const notLinked = /isn't linked to a patient/i.test(String((me.error as { message?: string })?.message));
    const wa = toWhatsAppNumber(PRACTICE_FALLBACK.phone);
    return (
      <AuthLayout>
        <div className="form">
          <h1>{notLinked ? 'Not set up yet' : 'Something went wrong'}</h1>
          <p>{notLinked ? 'This login isn’t linked to your file yet. Ask Kabelo to finish setting up your KN Physio Go access.' : friendlyError(me.error)}</p>
          {wa ? <a className="btn btn-primary btn-block" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">WhatsApp Kabelo</a> : null}
          <button type="button" className="btn btn-secondary btn-block" onClick={() => void signOut()}>Sign out</button>
        </div>
      </AuthLayout>
    );
  }
  if (!me.data) return <div className="splash" aria-busy="true" />;
  if (me.data.must_change_password) {
    return (
      <AuthLayout>
        <ChangePasswordForm first />
      </AuthLayout>
    );
  }
  return <MeContext.Provider value={me.data}>{children}</MeContext.Provider>;
}
