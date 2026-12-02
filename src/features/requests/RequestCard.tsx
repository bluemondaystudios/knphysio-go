import { useWithdrawRequest } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { attempt } from '../../lib/attempt';
import { useOnline } from '../../lib/useOnline';
import { REQUEST_LABEL, REQUEST_TONE, wantedText } from '../../lib/requests';
import { visitDay } from '../../lib/visits';
import type { VisitRequest } from '../../lib/types';

const hhmm = (ts: string) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function RequestCard({ r }: { r: VisitRequest }) {
  const online = useOnline();
  const withdraw = useWithdrawRequest();
  return (
    <article className={`card request request-${r.status}`} aria-label={`Home visit request: ${REQUEST_LABEL[r.status]}`}>
      <div className="visit-head">
        <span className="visit-when">
          <strong>You asked for</strong>
          <span>{wantedText(r)}</span>
        </span>
        <span className={`pill pill-${REQUEST_TONE[r.status]}`}>{REQUEST_LABEL[r.status]}</span>
      </div>
      <p className="muted small">{r.reason}</p>
      {r.status === 'waiting' ? <p className="small">Kabelo will reply here, and usually on WhatsApp too.</p> : null}
      {r.status === 'booked' && r.starts_at ? (
        <p className="request-answer"><strong>Booked for {visitDay(r.starts_at)} at {hhmm(r.starts_at)}</strong>{r.clinician_name ? ` with ${r.clinician_name}` : ''}. It's in your visits.</p>
      ) : null}
      {r.reply && r.status !== 'waiting' ? <p className="request-reply pre">{r.reply}</p> : null}
      {r.status === 'waiting' ? (
        <button type="button" className="btn btn-link btn-danger-text" disabled={!online || withdraw.isPending}
          onClick={() => { if (window.confirm('Withdraw this request? Kabelo won’t book it.')) void attempt(() => withdraw.mutateAsync(r.id)); }}>
          Withdraw request
        </button>
      ) : null}
      {withdraw.isError ? <p className="alert alert-error" role="alert">{friendlyError(withdraw.error)}</p> : null}
    </article>
  );
}
