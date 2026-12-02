import { useState } from 'react';
import { Link } from 'react-router';
import { useRequests, useRequestVisit } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { attempt } from '../../lib/attempt';
import { useOnline } from '../../lib/useOnline';
import { todayISO } from '../../lib/dates';
import { MAX_WAITING, TIME_HINT, TIME_LABEL, dayChip, dayChoices, dayProblem, lastDay, waitingCount, wantedText } from '../../lib/requests';
import type { PreferredTime } from '../../lib/types';
import { useMeContext } from '../auth/RequirePatient';
import { PageHeader } from '../../ui/PageHeader';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/Icon';

const TIMES: PreferredTime[] = ['morning', 'afternoon', 'late', 'any'];

export function RequestVisitPage() {
  const me = useMeContext();
  const online = useOnline();
  const requests = useRequests();
  const send = useRequestVisit();
  const choices = dayChoices();
  const [date, setDate] = useState('');
  const [time, setTime] = useState<PreferredTime | null>(null);
  const [address, setAddress] = useState(me.address ?? '');
  const [reason, setReason] = useState('');
  const [phone, setPhone] = useState(me.phone ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const full = waitingCount(requests.data) >= MAX_WAITING;

  if (sent) {
    return (
      <div className="page">
        <PageHeader title="Request sent" back="/" />
        <div className="card sent-card" role="status">
          <span className="sent-icon"><Icon name="calendar" size={28} /></span>
          <p><strong>Thank you. Kabelo has your request.</strong></p>
          <p className="muted">You asked for {wantedText({ preferred_date: date, preferred_time: time! })}. He'll book a time or reply here, and usually on WhatsApp too.</p>
        </div>
        <div className="contact-grid">
          <Link className="btn btn-primary" to="/visits">See my requests</Link>
          <Link className="btn btn-secondary" to="/">Home</Link>
        </div>
      </div>
    );
  }

  async function submit() {
    const e: Record<string, string> = {};
    const dp = dayProblem(date);
    if (dp) e.date = dp;
    if (!time) e.time = 'Choose a time of day';
    if (!address.trim()) e.address = 'Enter the address for the visit';
    if (!reason.trim()) e.reason = 'Tell us briefly what the visit is for';
    setErrors(e);
    if (Object.keys(e).length) return;
    const ok = await attempt(() => send.mutateAsync({ date, time: time!, address: address.trim(), reason: reason.trim(), phone: phone.trim() || null }));
    if (ok) setSent(true);
  }

  return (
    <div className="page">
      <PageHeader title="Ask for a home visit" back="/" sub="Kabelo comes to you, Monday to Saturday." />
      {full ? (
        <p className="alert alert-warn">You already have two requests waiting. Kabelo will reply to those first; you can withdraw one under <Link to="/visits">Visits</Link>.</p>
      ) : null}
      <form className="form" noValidate onSubmit={(ev) => { ev.preventDefault(); void submit(); }}>
        <fieldset className="field">
          <legend>Which day suits you?</legend>
          <div className="day-grid" role="radiogroup" aria-label="Day">
            {choices.map((d) => {
              const c = dayChip(d);
              return (
                <button key={d} type="button" role="radio" aria-checked={date === d} aria-label={`${c.top} ${c.bottom}`} className={`day-chip${date === d ? ' is-active' : ''}`} onClick={() => setDate(d)}>
                  <strong>{c.top}</strong><span>{c.bottom}</span>
                </button>
              );
            })}
          </div>
          <label className="later-day">
            <span>Or another day</span>
            <input className="input" type="date" aria-label="Another day" min={todayISO()} max={lastDay()} value={choices.includes(date) ? '' : date} onChange={(ev) => setDate(ev.target.value)} />
          </label>
          {errors.date ? <span className="error-text" role="alert">{errors.date}</span> : null}
        </fieldset>

        <fieldset className="field">
          <legend>What time of day?</legend>
          <div className="segmented time-grid" role="radiogroup" aria-label="Time of day">
            {TIMES.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={time === t} className={`seg${time === t ? ' is-active' : ''}`} onClick={() => setTime(t)}>
                <strong>{TIME_LABEL[t]}</strong><span className="small">{TIME_HINT[t]}</span>
              </button>
            ))}
          </div>
          {errors.time ? <span className="error-text" role="alert">{errors.time}</span> : null}
        </fieldset>

        <Field id="rq-address" label="Where should Kabelo come?" hint="Add a complex name, unit number or gate code if it helps" error={errors.address}>
          <textarea id="rq-address" className="input" rows={3} autoComplete="street-address" value={address} onChange={(ev) => setAddress(ev.target.value)} />
        </Field>
        <Field id="rq-reason" label="What is the visit for?" hint="For example: lower back pain since Monday, or my next knee session" error={errors.reason}>
          <textarea id="rq-reason" className="input" rows={3} value={reason} onChange={(ev) => setReason(ev.target.value)} />
        </Field>
        <Field id="rq-phone" label="Best number to reach you" optional>
          <input id="rq-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(ev) => setPhone(ev.target.value)} />
        </Field>
        {send.isError ? <p className="alert alert-error" role="alert">{friendlyError(send.error)}</p> : null}
        <p className="muted small">This is a request, not a booking yet. For an emergency, call 10177.</p>
        <button type="submit" className="btn btn-primary btn-block" disabled={!online || send.isPending || full}>Send request</button>
      </form>
    </div>
  );
}
