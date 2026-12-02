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
