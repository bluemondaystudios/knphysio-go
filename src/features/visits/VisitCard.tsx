import { KIND_LABEL, STATUS_LABEL, STATUS_TONE, visitDay, visitTime } from '../../lib/visits';
import type { Visit } from '../../lib/types';
import { Icon } from '../../ui/Icon';

export function VisitCard({ v, big }: { v: Visit; big?: boolean }) {
  return (
    <article className={`card visit${big ? ' visit-big' : ''}${v.status === 'cancelled' ? ' visit-cancelled' : ''}`}>
      <div className="visit-head">
        <span className="visit-when">
          <strong>{visitDay(v.starts_at)}</strong>
          <span>{visitTime(v)}</span>
        </span>
        <span className={`pill pill-${STATUS_TONE[v.status]}`}>{STATUS_LABEL[v.status]}</span>
      </div>
      <p className="visit-what">{KIND_LABEL[v.kind]}{v.clinician_name ? ` with ${v.clinician_name}` : ''}</p>
      {v.reason ? <p className="muted small">{v.reason}</p> : null}
      {v.address && v.kind === 'home_visit' ? <p className="visit-address small"><Icon name="home" size={16} /> <span className="pre">{v.address}</span></p> : null}
    </article>
  );
}
