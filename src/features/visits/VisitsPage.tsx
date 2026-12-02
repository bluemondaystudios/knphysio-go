import { useVisits } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { splitVisits } from '../../lib/visits';
import { PageHeader } from '../../ui/PageHeader';
import { VisitCard } from './VisitCard';

export function VisitsPage() {
  const visits = useVisits();
  const { upcoming, earlier } = splitVisits(visits.data ?? []);
  return (
    <div className="page">
      <PageHeader title="Visits" />
      {visits.isError ? <p className="alert alert-error">{friendlyError(visits.error)}</p> : null}
      <section className="section">
        <h2>Coming up</h2>
        {visits.data && upcoming.length === 0 ? <p className="muted">Nothing booked. WhatsApp Kabelo to book a visit.</p> : null}
        <div className="visit-list">{upcoming.map((v) => <VisitCard key={v.id} v={v} />)}</div>
      </section>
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
