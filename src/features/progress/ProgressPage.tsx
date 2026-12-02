import { useMemo, useState } from 'react';
import { usePainCheckin, useProgress } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { attempt } from '../../lib/attempt';
import { useOnline } from '../../lib/useOnline';
import { formatDate } from '../../lib/dates';
import { checkinSeries, painSummary, painWords, todaysCheckin } from '../../lib/pain';
import { PLAN_STATUS_LABELS, buildSeries, plainTitle, sessionsFraction, sessionsText } from '../../lib/progress';
import type { OutcomeMeasure, PainCheckin, TreatmentPlan } from '../../lib/types';
import { PageHeader } from '../../ui/PageHeader';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/Icon';
import { ProgressChart } from '../../ui/ProgressChart';

const SCALE = Array.from({ length: 11 }, (_, i) => i);

/** "How's your pain today?" 0–10, with an optional note. Checking in again today replaces it. */
export function PainCheckinCard({ checkins }: { checkins: PainCheckin[] }) {
  const online = useOnline();
  const save = usePainCheckin();
  const today = todaysCheckin(checkins);
  const [editing, setEditing] = useState(!today);
  const [pain, setPain] = useState<number | null>(today?.pain ?? null);
  const [note, setNote] = useState(today?.note ?? '');

  if (today && !editing) {
    return (
      <div className="card pain-card is-done" role="status">
        <span className={`pain-big pain-${today.pain >= 7 ? 'high' : today.pain >= 4 ? 'mid' : 'low'}`}>{today.pain}</span>
        <span className="pain-main">
          <strong>Today: {today.pain}/10, {painWords(today.pain).toLowerCase()}</strong>
          <span className="muted small">{today.note ? `“${today.note}” · ` : ''}Kabelo can see this.</span>
        </span>
        <button type="button" className="btn btn-link" onClick={() => setEditing(true)}>Change</button>
      </div>
    );
  }
  return (
    <form className="card pain-card form" noValidate onSubmit={(e) => {
      e.preventDefault();
      if (pain === null) return;
      void attempt(async () => { await save.mutateAsync({ pain, note: note.trim() || null }); setEditing(false); });
    }}>
      <fieldset className="field">
        <legend>How's your pain today?</legend>
        <div className="pain-scale" role="radiogroup" aria-label="Pain from 0 to 10">
          {SCALE.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={pain === n} aria-label={`${n}: ${painWords(n)}`}
              className={`pain-btn pain-${n >= 7 ? 'high' : n >= 4 ? 'mid' : 'low'}${pain === n ? ' is-active' : ''}`} onClick={() => setPain(n)}>{n}</button>
          ))}
        </div>
        <div className="pain-ends muted small"><span>0 no pain</span><span>10 worst</span></div>
        <p className="pain-words" aria-live="polite">{pain === null ? 'Tap a number' : `${pain}: ${painWords(pain)}`}</p>
      </fieldset>
      <Field id="pain-note" label="Anything to add?" optional hint="For example: worse after sitting at work">
        <input id="pain-note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {pain !== null && pain >= 8 ? <p className="alert alert-warn small">That's a lot of pain. WhatsApp or call Kabelo today. For an emergency, call 10177.</p> : null}
      {save.isError ? <p className="alert alert-error" role="alert">{friendlyError(save.error)}</p> : null}
      <button type="submit" className="btn btn-primary btn-block" disabled={!online || save.isPending || pain === null}>Save today's pain</button>
    </form>
  );
}

function PlanCard({ plan, measures }: { plan: TreatmentPlan; measures: OutcomeMeasure[] }) {
  const series = useMemo(() => buildSeries(measures, plan.id).map((x) => ({ ...x, title: plainTitle(x) })), [measures, plan.id]);
  const frac = sessionsFraction(plan);
  const goals = (plan.goals ?? '').split('\n').map((g) => g.trim()).filter(Boolean);
  return (
    <article className="card plan-go" aria-label={plan.condition}>
      <div className="visit-head">
        <h3>{plan.condition}</h3>
        <span className={`pill ${plan.status === 'active' ? 'pill-blue' : 'pill-green'}`}>{PLAN_STATUS_LABELS[plan.status]}</span>
      </div>
      <p className="muted small">Since {formatDate(plan.started_on)}{plan.ended_on ? ` until ${formatDate(plan.ended_on)}` : ''} · {sessionsText(plan)}</p>
      {frac !== null ? <div className="bar" role="img" aria-label={sessionsText(plan)}><span style={{ width: `${Math.round(frac * 100)}%` }} /></div> : null}
      {goals.length ? (
        <div>
          <strong className="small">Your goals</strong>
          <ul className="goal-list">{goals.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      ) : null}
      {series.length ? (
        <>
          <strong className="small">Measured by Kabelo at your visits</strong>
          <div className="charts">{series.map((s) => <ProgressChart key={s.key} series={s} />)}</div>
        </>
      ) : <p className="muted small">Kabelo records your scores at visits. They'll be charted here.</p>}
    </article>
  );
}

export function ProgressPage() {
  const q = useProgress();
  const data = q.data;
  const loose = useMemo(() => buildSeries((data?.measures ?? []).filter((m) => !m.plan_id || !data?.plans.some((p) => p.id === m.plan_id)), undefined).map((x) => ({ ...x, title: plainTitle(x) })), [data]);
  const summary = painSummary(data?.checkins ?? []);
  return (
    <div className="page">
      <PageHeader title="Progress" sub="How you're getting on" />
      {q.isError ? <p className="alert alert-error">{friendlyError(q.error)}</p> : null}
      {data ? (
        <>
          <PainCheckinCard checkins={data.checkins} />
          {data.checkins.length ? (
            <section className="section">
              <h2>Your pain</h2>
              <ProgressChart series={checkinSeries(data.checkins)} />
              {summary ? <p className="small">{summary}</p> : null}
            </section>
          ) : null}
          <section className="section">
            <h2>Your treatment</h2>
            {data.plans.length === 0 ? (
              <div className="card empty-card">
                <p><strong>No treatment plan yet.</strong></p>
                <p className="muted small">After your first visit, Kabelo sets out what you're working on together, with your goals. It shows here.</p>
              </div>
            ) : (
              <div className="visit-list">{data.plans.map((p) => <PlanCard key={p.id} plan={p} measures={data.measures} />)}</div>
            )}
            {loose.length ? (
              <div className="charts">{loose.map((s) => <ProgressChart key={s.key} series={s} />)}</div>
            ) : null}
          </section>
          <p className="muted small"><Icon name="alert" size={16} /> Questions about your scores? Ask Kabelo at your next visit.</p>
        </>
      ) : null}
    </div>
  );
}
