import { Link } from 'react-router';
import { useRequests, useVisits } from '../../lib/api';
import { sortRequests } from '../../lib/requests';
import { RequestCard } from '../requests/RequestCard';
import { Icon } from '../../ui/Icon';
import { friendlyError } from '../../lib/supabase';
import { splitVisits } from '../../lib/visits';
import { PageHeader } from '../../ui/PageHeader';
import { VisitCard } from './VisitCard';

export function VisitsPage() {
  const visits = useVisits();
  const requests = useRequests();
  const asked = sortRequests((requests.data ?? []).filter((r) => r.status !== 'withdrawn' || !r.decided_at || Date.now() - Date.parse(r.decided_at) < 86_400_000));
  const { upcoming, earlier } = splitVisits(visits.data ?? []);
  return (
    <div className="page">
      <PageHeader title="Visits">
        <Link className="btn btn-primary btn-sm" to="/request"><Icon name="plus" size={20} /> Ask</Link>
      </PageHeader>
      {visits.isError ? <p className="alert alert-error">{friendlyError(visits.error)}</p> : null}
      <section className="section">
        <h2>Coming up</h2>
        {visits.data && upcoming.length === 0 ? <p className="muted">Nothing booked. <Link to="/request">Ask for a home visit</Link>, or WhatsApp Kabelo.</p> : null}
        <div className="visit-list">{upcoming.map((v) => <VisitCard key={v.id} v={v} />)}</div>
      </section>
      {asked.length ? (
        <section className="section">
          <h2>Your requests</h2>
          {requests.isError ? <p className="alert alert-error">{friendlyError(requests.error)}</p> : null}
          <div className="visit-list">{asked.map((r) => <RequestCard key={r.id} r={r} />)}</div>
        </section>
      ) : null}
      {earlier.length ? (
        <section className="section">
          <h2>Earlier</h2>
          <div className="visit-list">{earlier.map((v) => <VisitCard key={v.id} v={v} />)}</div>
          <p className="muted small">Visits from the last three months.</p>
        </section>
      ) : null}
    </div>
  );
}
