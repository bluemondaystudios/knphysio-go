import { useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../ui/Icon';
import { useAuth } from '../auth/AuthProvider';
import { useMeContext } from '../auth/RequirePatient';
import { signOut } from '../auth/signOut';
import { ChangePasswordForm } from '../auth/ChangePasswordForm';
import { PageHeader } from '../../ui/PageHeader';
import { Sheet } from '../../ui/Sheet';

export function MePage() {
  const me = useMeContext();
  const { session } = useAuth();
  const [changing, setChanging] = useState(false);
  const [saved, setSaved] = useState(false);
  const p = me.practice;
  const login = session?.user.email?.endsWith('@phone.knphysio.online') ? `0${session.user.email.slice(2, 11)}` : session?.user.email;
  return (
    <div className="page">
      <PageHeader title="Me" />
      <dl className="details card">
        <div><dt>Name</dt><dd>{me.first_name} {me.last_name}</dd></div>
        {me.file_no ? <div><dt>File no.</dt><dd>{me.file_no}</dd></div> : null}
        {login ? <div><dt>Signs in with</dt><dd>{login}</dd></div> : null}
      </dl>
      <p className="muted small">If your phone number or address changes, tell Kabelo so your file is up to date.</p>
      {saved ? <p className="alert alert-info" role="status">Your new password is saved.</p> : null}
      <div className="stack">
        <Link className="btn btn-primary btn-block" to="/account"><Icon name="invoice" /> Invoices and payments</Link>
        <button type="button" className="btn btn-secondary btn-block" onClick={() => setChanging(true)}>Change password</button>
        <button type="button" className="btn btn-secondary btn-block" onClick={() => void signOut()}>Sign out</button>
      </div>

      <section className="section">
        <h2>{p.practice_name}</h2>
        <dl className="details card">
          {p.phone ? <div><dt>Phone</dt><dd><a href={`tel:${p.phone.replace(/\s/g, '')}`}>{p.phone}</a></dd></div> : null}
          {p.email ? <div><dt>Email</dt><dd><a href={`mailto:${p.email}`}>{p.email}</a></dd></div> : null}
          {p.address ? <div><dt>Practice</dt><dd className="pre">{p.address}</dd></div> : null}
        </dl>
      </section>
      <p className="muted small center">KN Physio Go v{__APP_VERSION__} · Only you and the practice can see your information.</p>

      <Sheet open={changing} onClose={() => setChanging(false)} title="Change password">
        {changing ? <ChangePasswordForm onDone={() => { setChanging(false); setSaved(true); }} /> : null}
      </Sheet>
    </div>
  );
}
