import { useState } from 'react';
import { useExerciseImages, useLogSession, useProgrammes, useUndoSession } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { attempt } from '../../lib/attempt';
import { useOnline } from '../../lib/useOnline';
import { FEELING_HINT, FEELING_LABEL, doseText, weekDays, weekText, type WeekDay } from '../../lib/exercises';
import type { Feeling, Programme, ProgrammeExercise } from '../../lib/types';
import { PageHeader } from '../../ui/PageHeader';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';

const FEELINGS: Feeling[] = ['easy', 'ok', 'hard'];

/** Tick off a day: how did it feel, anything to tell Kabelo. */
function TickForm({ programme, day, onDone }: { programme: Programme; day: WeekDay; onDone: () => void }) {
  const online = useOnline();
  const log = useLogSession();
  const undo = useUndoSession();
  const [feeling, setFeeling] = useState<Feeling | null>(day.session?.feeling ?? null);
  const [note, setNote] = useState(day.session?.note ?? '');
  const busy = log.isPending || undo.isPending;
  return (
    <form className="form" noValidate onSubmit={(e) => {
      e.preventDefault();
      if (!feeling) return;
      void attempt(async () => { await log.mutateAsync({ programmeId: programme.id, date: day.date, feeling, note: note.trim() || null }); onDone(); });
    }}>
      <fieldset className="field">
        <legend>How did it feel?</legend>
        <div className="feel-grid" role="radiogroup" aria-label="How did it feel?">
          {FEELINGS.map((f) => (
            <button key={f} type="button" role="radio" aria-checked={feeling === f} className={`feel-btn feel-${f}${feeling === f ? ' is-active' : ''}`} onClick={() => setFeeling(f)}>
              <strong>{FEELING_LABEL[f]}</strong><span className="small">{FEELING_HINT[f]}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <Field id="tick-note" label="Anything Kabelo should know?" optional hint="For example: my knee clicked on the squats">
        <textarea id="tick-note" className="input" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {feeling === 'hard' ? <p className="alert alert-warn small">If an exercise causes sharp pain, stop that one and WhatsApp Kabelo before your next session.</p> : null}
      {log.isError ? <p className="alert alert-error" role="alert">{friendlyError(log.error)}</p> : null}
      {undo.isError ? <p className="alert alert-error" role="alert">{friendlyError(undo.error)}</p> : null}
      <button type="submit" className="btn btn-primary btn-block" disabled={!online || busy || !feeling}><Icon name="check" /> {day.session ? 'Save' : 'Mark as done'}</button>
      {day.session ? (
        <button type="button" className="btn btn-link btn-danger-text" disabled={!online || busy}
          onClick={() => void attempt(async () => { await undo.mutateAsync({ programmeId: programme.id, date: day.date }); onDone(); })}>
          I didn't do them that day (untick)
        </button>
      ) : null}
    </form>
  );
}

function ExerciseCard({ item, n, image }: { item: ProgrammeExercise; n: number; image?: string }) {
  const dose = doseText(item);
  return (
    <article className="card exercise">
      {item.image_path ? (
        image ? <img className="exercise-img" src={image} alt={`How to do ${item.name}`} loading="lazy" /> : <div className="exercise-img is-loading" aria-hidden="true" />
      ) : null}
      <div className="exercise-body">
        <h3><span className="exercise-n">{n}</span> {item.name}</h3>
        {dose ? <p className="exercise-dose">{dose}</p> : null}
        {item.instructions ? <p className="pre">{item.instructions}</p> : null}
        {item.notes ? <p className="exercise-note pre">{item.notes}</p> : null}
      </div>
    </article>
  );
}

function ProgrammeView({ programme }: { programme: Programme }) {
  const [day, setDay] = useState<WeekDay | null>(null);
  const days = weekDays(programme.sessions);
  const today = days[6]!;
  const images = useExerciseImages(programme.items.map((i) => i.image_path).filter((p): p is string => !!p));
  return (
    <section className="section programme" aria-label={programme.title}>
      <div className="card week-card">
        <h2>{programme.title}</h2>
        {programme.notes ? <p className="exercise-note pre">{programme.notes}</p> : null}
        <ol className="week" aria-label="The last 7 days">
          {days.map((d) => (
            <li key={d.date}>
              <button type="button" className={`week-day${d.session ? ` is-done feel-${d.session.feeling}` : ''}${d.isToday ? ' is-today' : ''}`}
                aria-label={`${d.label}: ${d.session ? `done, felt ${FEELING_LABEL[d.session.feeling].toLowerCase()}` : 'not done'}`} onClick={() => setDay(d)}>
                <span className="week-letter">{d.letter}</span>
                <span className="week-dot">{d.session ? <Icon name="check" size={16} /> : null}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="small">{weekText(days)}</p>
        {today.session ? (
          <button type="button" className="btn btn-secondary btn-block done-today" onClick={() => setDay(today)}>
            <Icon name="check" /> Done today · felt {FEELING_LABEL[today.session.feeling].toLowerCase()}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" onClick={() => setDay(today)}><Icon name="check" /> I did my exercises today</button>
        )}
        <p className="muted small">Forgot to tick a day? Tap it above (up to a week back).</p>
      </div>
      <div className="exercise-list">
        {programme.items.map((item, i) => <ExerciseCard key={item.id} item={item} n={i + 1} image={item.image_path ? images.data?.[item.image_path] : undefined} />)}
      </div>
      <Sheet open={!!day} onClose={() => setDay(null)} title={day ? `${day.label}: ${programme.title}` : ''}>
        {day ? <TickForm key={day.date} programme={programme} day={day} onDone={() => setDay(null)} /> : null}
      </Sheet>
    </section>
  );
}

export function ExercisesPage() {
  const q = useProgrammes();
  return (
    <div className="page">
      <PageHeader title="Exercises" sub="Your home programme from Kabelo" />
      {q.isError ? <p className="alert alert-error">{friendlyError(q.error)}</p> : null}
      {q.data && q.data.length === 0 ? (
        <div className="card empty-card">
          <p><strong>No exercises yet.</strong></p>
          <p className="muted small">After a visit, Kabelo adds your home exercises here, with pictures and how many to do.</p>
        </div>
      ) : null}
      {(q.data ?? []).map((p) => <ProgrammeView key={p.id} programme={p} />)}
      {q.data?.length ? <p className="muted small">Stop any exercise that causes sharp pain, and tell Kabelo. For an emergency, call 10177.</p> : null}
    </div>
  );
}
