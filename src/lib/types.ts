export interface Practice {
  practice_name: string;
  phone: string | null;
  alt_phone: string | null;
  email: string | null;
  address: string | null;
}

/** The signed-in patient, from go_me() */
export interface Me {
  first_name: string;
  preferred_name: string | null;
  last_name: string;
  file_no: string | null;
  phone: string | null;
  address: string | null;
  must_change_password: boolean;
  practice: Practice;
}

export type VisitKind = 'in_person' | 'home_visit' | 'virtual' | 'telephonic';
export type VisitStatus = 'booked' | 'arrived' | 'seen' | 'no_show' | 'cancelled';

export interface Visit {
  id: string;
  starts_at: string;
  duration_minutes: number;
  kind: VisitKind;
  status: VisitStatus;
  reason: string | null;
  clinician_name: string | null;
  address: string | null;
}

export type PreferredTime = 'morning' | 'afternoon' | 'late' | 'any';
export type RequestStatus = 'waiting' | 'booked' | 'declined' | 'withdrawn';

/** A home visit the patient asked for, from go_requests() */
export interface VisitRequest {
  id: string;
  preferred_date: string;
  preferred_time: PreferredTime;
  address: string;
  reason: string;
  status: RequestStatus;
  reply: string | null;
  created_at: string;
  decided_at: string | null;
  starts_at: string | null;
  clinician_name: string | null;
}

export type Feeling = 'easy' | 'ok' | 'hard';

export interface ExerciseSession {
  done_on: string;
  feeling: Feeling;
  note: string | null;
}

export interface ProgrammeExercise {
  id: string;
  name: string;
  instructions: string;
  image_path: string | null;
  sets: number | null;
  reps: number | null;
  hold_seconds: number | null;
  frequency: string | null;
  notes: string | null;
}

/** An active home exercise programme, from go_programmes() */
export interface Programme {
  id: string;
  title: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  items: ProgrammeExercise[];
  /** Days ticked off in the last six weeks, newest first */
  sessions: ExerciseSession[];
}

export type MeasureKind = 'pain' | 'rom' | 'function';
export type PlanStatus = 'active' | 'completed' | 'discharged';

/** A treatment plan as the patient sees it (go_progress()) */
export interface TreatmentPlan {
  id: string;
  condition: string;
  goals: string | null;
  status: PlanStatus;
  started_on: string;
  ended_on: string | null;
  planned_sessions: number | null;
  sessions_done: number;
}

/** A score Kabelo recorded (go_progress(); never his notes on it) */
export interface OutcomeMeasure {
  id: string;
  plan_id: string | null;
  measured_on: string;
  kind: MeasureKind;
  label: string;
  side: 'left' | 'right' | null;
  value: number;
  scale_max: number | null;
  unit: string | null;
  created_at: string;
}

export interface PainCheckin {
  checked_on: string;
  pain: number;
  note: string | null;
}

export interface Progress {
  plans: TreatmentPlan[];
  measures: OutcomeMeasure[];
  checkins: PainCheckin[];
}

export type ProofStatus = 'received' | 'accepted' | 'not_found';

export interface ProofSent {
  id: string;
  amount_cents: number;
  paid_on: string;
  reference?: string | null;
  status: ProofStatus;
  reply: string | null;
  created_at: string;
}

/** Who owes what on an invoice (the database's invoice_split()) */
export interface InvoiceSplit {
  paid_cents: number;
  scheme_paid_cents: number;
  patient_paid_cents: number;
  scheme_expected_cents: number;
  balance_cents: number;
  patient_owes_cents: number;
}

/** One of the patient's invoices, from go_invoices() */
export interface GoInvoice extends InvoiceSplit {
  id: string;
  number: string;
  status: 'issued' | 'void';
  bill_to: 'patient' | 'medical_aid';
  issue_date: string;
  due_date: string | null;
  total_cents: number;
  scheme_name: string | null;
  void_reason: string | null;
  first_service: string | null;
  description: string | null;
  proofs: ProofSent[];
}

export interface BankDetails {
  practice_name: string;
  bank_name: string | null;
  account_name: string | null;
  account_no: string | null;
  branch_code: string | null;
  account_type: string | null;
}
