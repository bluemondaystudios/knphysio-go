import { Link } from 'react-router';
import { useInvoices, useProgrammes, useProgress, useRequests, useVisits } from '../../lib/api';
import { totalOwed } from '../../lib/account';
import { formatZAR } from '../../lib/money';
import { painWords, todaysCheckin } from '../../lib/pain';
import { FEELING_LABEL, doneToday } from '../../lib/exercises';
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
  const programmes = useProgrammes();
  const progress = useProgress();
  const invoices = useInvoices();
  const owed = totalOwed(invoices.data ?? []);
  const checkedIn = progress.data ? todaysCheckin(progress.data.checkins) : null;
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

      {owed.owed > 0 ? (
        <section className="section">
          <Link to="/account" className="card today-ex owe-banner">
            <span className="today-ex-icon"><Icon name="invoice" /></span>
            <span className="today-ex-main">
              <strong>You owe {formatZAR(owed.owed)}</strong>
              <span className="muted small">{owed.count === 1 ? '1 invoice' : `${owed.count} invoices`} · see how to pay</span>
            </span>
            <Icon name="chevron" className="muted" />
          </Link>
        </section>
      ) : null}

      {progress.data ? (
        <section className="section">
        <Link to="/progress" className={`card today-ex${checkedIn ? ' is-done' : ''}`}>
          <span className="today-ex-icon"><Icon name={checkedIn ? 'check' : 'chart'} /></span>
          <span className="today-ex-main">
            <strong>{checkedIn ? `Pain today: ${checkedIn.pain}/10` : "How's your pain today?"}</strong>
            <span className="muted small">{checkedIn ? painWords(checkedIn.pain) : 'A 5-second check-in that helps Kabelo plan your visits'}</span>
          </span>
          <Icon name="chevron" className="muted" />
        </Link>
        </section>
      ) : null}

      {programmes.data?.length ? (
        <section className="section">
          <h2>Today's exercises</h2>
          {programmes.data.map((p) => {
            const done = doneToday(p.sessions);
            return (
              <Link key={p.id} to="/exercises" className={`card today-ex${done ? ' is-done' : ''}`}>
                <span className="today-ex-icon"><Icon name={done ? 'check' : 'dumbbell'} /></span>
                <span className="today-ex-main">
                  <strong>{p.title}</strong>
                  <span className="muted small">{done ? `Done today · felt ${FEELING_LABEL[done.feeling].toLowerCase()}` : `${p.items.length} exercise${p.items.length === 1 ? '' : 's'} · tap when you've done them`}</span>
                </span>
                <Icon name="chevron" className="muted" />
              </Link>
            );
          })}
        </section>
      ) : null}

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
