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
