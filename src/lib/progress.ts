// Treatment progress: scores grouped into one series per measure (and side), for the charts.
// Copied from knphysio-admin src/lib/progress.ts (without the scores form); keep the two in step.
import type { MeasureKind, OutcomeMeasure, TreatmentPlan } from './types';

export interface FunctionScale {
  label: string;
  name: string;
  scaleMax: number | null;
  unit: string;
  /** Which way is improvement */
  better: 'lower' | 'higher';
  hint: string;
}

/** Functional outcome scales offered when recording scores. */
export const FUNCTION_SCALES: FunctionScale[] = [
  { label: 'ODI', name: 'Oswestry Disability Index', scaleMax: 100, unit: '%', better: 'lower', hint: 'Low back: 0–100%' },
  { label: 'NDI', name: 'Neck Disability Index', scaleMax: 100, unit: '%', better: 'lower', hint: 'Neck: 0–100%' },
  { label: 'LEFS', name: 'Lower Extremity Functional Scale', scaleMax: 80, unit: '/80', better: 'higher', hint: 'Legs: 0–80' },
  { label: 'QuickDASH', name: 'QuickDASH', scaleMax: 100, unit: '/100', better: 'lower', hint: 'Arm, shoulder, hand: 0–100' },
  { label: 'PSFS', name: 'Patient-Specific Functional Scale', scaleMax: 10, unit: '/10', better: 'higher', hint: 'Average of the activities: 0–10' },
  { label: 'TUG', name: 'Timed Up and Go', scaleMax: null, unit: 's', better: 'lower', hint: 'Seconds' },
  { label: '6MWT', name: '6-minute walk test', scaleMax: null, unit: 'm', better: 'higher', hint: 'Metres' },
];

export const PLAN_STATUS_LABELS: Record<TreatmentPlan['status'], string> = {
  active: 'Under way',
  completed: 'Completed',
  discharged: 'Finished',
};

const KIND_ORDER: Record<MeasureKind, number> = { pain: 0, function: 1, rom: 2 };

export interface SeriesPoint {
  date: string;
  value: number;
  id: string;
}

export interface Series {
  key: string;
  kind: MeasureKind;
  label: string;
  side: 'left' | 'right' | null;
  title: string;
  unit: string;
  /** Fixed top of the y axis where the scale has one (pain 10, ODI 100…) */
  scaleMax: number | null;
  better: 'lower' | 'higher' | null;
  points: SeriesPoint[];
}

export function seriesTitle(m: Pick<OutcomeMeasure, 'kind' | 'label' | 'side'>): string {
  const side = m.side ? ` (${m.side === 'left' ? 'L' : 'R'})` : '';
  if (m.kind === 'pain') return `Pain${side}`;
  return `${m.label}${side}`;
}

export function betterDirection(m: Pick<OutcomeMeasure, 'kind' | 'label'>): 'lower' | 'higher' | null {
  if (m.kind === 'pain') return 'lower';
  if (m.kind === 'rom') return 'higher';
  return FUNCTION_SCALES.find((s) => s.label === m.label)?.better ?? null;
}

/** One series per measure and side, ordered pain, function, range of motion; points oldest first. */
export function buildSeries(measures: OutcomeMeasure[], planId?: string | null): Series[] {
  const map = new Map<string, Series>();
  const sorted = [...measures]
    .filter((m) => planId === undefined || m.plan_id === planId)
    .sort((a, b) => a.measured_on.localeCompare(b.measured_on) || a.created_at.localeCompare(b.created_at));
  for (const m of sorted) {
    const key = `${m.kind}|${m.label.toLowerCase()}|${m.side ?? ''}`;
    let s = map.get(key);
    if (!s) {
      s = {
        key, kind: m.kind, label: m.label, side: m.side, title: seriesTitle(m),
        unit: m.kind === 'rom' ? '°' : (m.unit ?? ''), scaleMax: m.scale_max, better: betterDirection(m), points: [],
      };
      map.set(key, s);
    }
    s.points.push({ date: m.measured_on, value: Number(m.value), id: m.id });
  }
  return [...map.values()].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.title.localeCompare(b.title));
}

export function formatScore(value: number, unit: string): string {
  const v = Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',');
  if (unit === '°') return `${v}°`;
  if (unit === '%') return `${v}%`;
  if (unit.startsWith('/')) return `${v}${unit}`;
  return unit ? `${v} ${unit}` : v;
}

export interface Change {
  from: number;
  to: number;
  delta: number;
  /** improved / worse / same, or null when the scale has no "better" direction */
  verdict: 'improved' | 'worse' | 'same' | null;
  text: string;
}

/** First versus latest score, in words: "7/10 → 3/10, improved by 4". */
export function seriesChange(s: Series): Change | null {
  if (s.points.length < 2) return null;
  const from = s.points[0]!.value;
  const to = s.points[s.points.length - 1]!.value;
  const delta = Math.round((to - from) * 10) / 10;
  let verdict: Change['verdict'] = null;
  if (delta === 0) verdict = 'same';
  else if (s.better) verdict = (delta < 0) === (s.better === 'lower') ? 'improved' : 'worse';
  const size = formatScore(Math.abs(delta), s.unit === '°' || s.unit === '%' ? s.unit : '');
  const words = verdict === 'same' ? 'no change' : verdict === 'improved' ? `improved by ${size}` : verdict === 'worse' ? `worse by ${size}` : `${delta > 0 ? 'up' : 'down'} ${size}`;
  return { from, to, delta, verdict, text: `${formatScore(from, s.unit)} → ${formatScore(to, s.unit)}, ${words}` };
}

/** Y-axis domain: the scale's own range where it has one; otherwise 0 to a round number above the highest value. */
export function yDomain(s: Pick<Series, 'scaleMax' | 'points' | 'kind'>): { min: number; max: number; ticks: number[] } {
  const values = s.points.map((p) => p.value);
  const lo = Math.min(0, ...values);
  if (s.scaleMax) {
    const step = s.scaleMax <= 10 ? 2 : s.scaleMax / 4;
    return { min: lo, max: s.scaleMax, ticks: ticksBetween(lo, s.scaleMax, step) };
  }
  const hi = Math.max(...values, 1);
  const step = niceStep(hi / 4);
  const max = Math.ceil(hi / step) * step;
  return { min: lo < 0 ? Math.floor(lo / step) * step : 0, max, ticks: ticksBetween(lo < 0 ? Math.floor(lo / step) * step : 0, max, step) };
}

function niceStep(raw: number): number {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return nice * pow;
}

function ticksBetween(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 10) / 10);
  return out;
}

/** "Session 4 of 6", or "4 sessions" when no number was planned. */
export function sessionsText(plan: Pick<TreatmentPlan, 'sessions_done' | 'planned_sessions'>): string {
  const done = plan.sessions_done;
  if (!plan.planned_sessions) return `${done} session${done === 1 ? '' : 's'}`;
  return `Session ${done} of ${plan.planned_sessions}`;
}

/** Fraction of planned sessions done, 0–1 (capped), or null with no plan number. */
export function sessionsFraction(plan: Pick<TreatmentPlan, 'sessions_done' | 'planned_sessions'>): number | null {
  if (!plan.planned_sessions) return null;
  return Math.min(1, plan.sessions_done / plan.planned_sessions);
}

// ---------------------------------------------------------------------------
// Plain names for patients (KN Physio Go only)
// ---------------------------------------------------------------------------

const PLAIN: Record<string, string> = {
  ODI: 'Back function (ODI)', NDI: 'Neck function (NDI)', LEFS: 'Leg function (LEFS)', QuickDASH: 'Arm and hand function (QuickDASH)',
  PSFS: 'Your chosen activities (PSFS)', TUG: 'Stand up and walk (TUG)', '6MWT': 'Six-minute walk',
  'Cervical flexion': 'Bending your neck forward', 'Cervical extension': 'Tilting your head back', 'Cervical rotation': 'Turning your head',
  'Cervical side flexion': 'Tilting your head sideways', 'Shoulder flexion': 'Lifting your arm forward', 'Shoulder abduction': 'Lifting your arm sideways',
  'Shoulder external rotation': 'Turning your arm out', 'Shoulder internal rotation': 'Turning your arm in', 'Elbow flexion': 'Bending your elbow',
  'Elbow extension': 'Straightening your elbow', 'Wrist flexion': 'Bending your wrist down', 'Wrist extension': 'Bending your wrist back',
  'Lumbar flexion': 'Bending forward', 'Lumbar extension': 'Bending backward', 'Hip flexion': 'Lifting your knee up', 'Hip abduction': 'Moving your leg out',
  'Hip internal rotation': 'Turning your hip in', 'Hip external rotation': 'Turning your hip out', 'Knee flexion': 'Bending your knee',
  'Knee extension': 'Straightening your knee', 'Ankle dorsiflexion': 'Pulling your foot up', 'Ankle plantarflexion': 'Pointing your foot down',
  'Straight leg raise': 'Lifting your straight leg',
};

/** "Lumbar flexion (L)" -> "Bending forward (left)"; unknown measures keep their name. */
export function plainTitle(s: Pick<Series, 'kind' | 'label' | 'side'>): string {
  const side = s.side ? ` (${s.side})` : '';
  if (s.kind === 'pain') return `Pain${side}`;
  return `${PLAIN[s.label] ?? s.label}${side}`;
}
