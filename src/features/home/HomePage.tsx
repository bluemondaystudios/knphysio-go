import { Link } from 'react-router';
import { useRequests, useVisits } from '../../lib/api';
import { sortRequests } from '../../lib/requests';
import { RequestCard } from '../requests/RequestCard';
import { friendlyError } from '../../lib/supabase';
import { greeting, greetingName } from '../../lib/greeting';
import { toWhatsAppNumber } from '../../lib/phone';
import { splitVisits, whatsAppText } from '../../lib/visits';
import { useMeContext } from '../auth/RequirePatient';
import { VisitCard } from '../visits/VisitCard';
import { Icon } from '../../ui/Icon';

export function HomePage() {
  const me = useMeContext();
  const visits = useVisits();
  const requests = useRequests();
  // Waiting requests, and answers from the last week, so a reply isn't missed
  const recent = sortRequests(requests.data ?? []).filter((r) => r.status === 'waiting' || (r.status !== 'withdrawn' && r.decided_at && Date.now() - Date.parse(r.decided_at) < 7 * 86_400_000));
  const name = greetingName(me.preferred_name || me.first_name);
  const { upcoming } = splitVisits(visits.data ?? []);
  const next = upcoming[0];
  const phone = me.practice.phone;
  const wa = phone ? toWhatsAppNumber(phone) : null;
  return (
    <div className="page">
      <div className="page-head">
        <h1>{greeting(new Date().getHours())}, {name}</h1>
        <p className="muted">Your physiotherapy at home with {me.practice.practice_name}.</p>
      </div>

      <section className="section">
        <h2>Your next visit</h2>
        {visits.isError ? <p className="alert alert-error">{friendlyError(visits.error)}</p> : null}
        {visits.data && !next ? (
          <div className="card empty-card">
            <p><strong>No visit booked right now.</strong></p>
            <p className="muted small">Ask for a home visit below, or WhatsApp Kabelo.</p>
          </div>
        ) : null}
        {next ? <VisitCard v={next} big /> : null}
        {upcoming.length > 1 ? <Link className="btn btn-link" to="/visits">And {upcoming.length - 1} more booked</Link> : null}
        <Link className="btn btn-primary btn-block ask-btn" to="/request"><Icon name="plus" /> Ask for a home visit</Link>
      </section>

      {recent.length ? (
        <section className="section">
          <h2>Your requests</h2>
          <div className="visit-list">{recent.map((r) => <RequestCard key={r.id} r={r} />)}</div>
        </section>
      ) : null}

      <section className="section">
        <h2>Talk to Kabelo</h2>
        <div className="contact-grid">
          {wa ? (
            <a className="btn btn-primary" href={`https://wa.me/${wa}?text=${encodeURIComponent(whatsAppText(name, next))}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" /> WhatsApp</a>
          ) : null}
          {phone ? <a className="btn btn-secondary" href={`tel:${phone.replace(/\s/g, '')}`}><Icon name="phone" /> Call</a> : null}
        </div>
        <p className="muted small">For an emergency, call 10177 or go to your nearest emergency room.</p>
      </section>
    </div>
  );
}
