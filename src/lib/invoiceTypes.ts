// The invoice as go_invoice() returns it: the same shape the admin app's invoice PDF reads, with only the
// fields the PDF and this app use. Snapshots are frozen when the invoice is issued.

export interface Patient {
  first_name: string;
  last_name: string;
  file_no: string | null;
  id_number: string | null;
  date_of_birth: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
}

export interface Membership {
  plan: string | null;
  member_no: string;
  dependant_code: string | null;
  is_main_member: boolean;
  main_member_name: string | null;
  main_member_id_number: string | null;
}

export interface PracticeSettings {
  practice_name: string;
  legal_name: string | null;
  practice_no: string | null;
  registration_no: string | null;
  vat_registered: boolean;
  vat_no: string | null;
  address: string | null;
  phone: string | null;
  alt_phone: string | null;
  email: string | null;
  bank_name: string | null;
  account_name: string | null;
  account_no: string | null;
  branch_code: string | null;
  account_type: string | null;
  invoice_footer: string | null;
}

export type InvoiceStatusDb = 'draft' | 'issued' | 'void';
export type BillTo = 'patient' | 'medical_aid';
export type Payer = 'patient' | 'medical_aid';
export type PaymentMethod = 'eft' | 'cash' | 'card' | 'other';
export type ClaimStatus = 'submitted' | 'paid' | 'part_paid' | 'rejected';

export interface InvoiceLine {
  id: string;
  position: number;
  service_date: string | null;
  description: string;
  tariff_code: string | null;
  icd10_codes: string[];
  nappi_code: string | null;
  quantity: number;
  unit_price_cents: number;
  amount_cents: number;
}

export interface Payment {
  id: string;
  payer: Payer;
  claim_id: string | null;
  paid_on: string;
  amount_cents: number;
  method: PaymentMethod;
  reference: string | null;
}

export interface Claim {
  id: string;
  submitted_on: string;
  claimed_cents: number;
  status: ClaimStatus;
  scheme_reference: string | null;
  rejection_reason: string | null;
}

export interface InvoiceWithDetails {
  id: string;
  number: string | null;
  status: InvoiceStatusDb;
  bill_to: BillTo;
  patient_snapshot: Patient | null;
  membership_snapshot: (Membership & { scheme_name: string }) | null;
  seller_snapshot: PracticeSettings | null;
  issue_date: string | null;
  due_date: string | null;
  notes: string | null;
  vat_rate_bp: number;
  subtotal_cents: number;
  vat_cents: number;
  total_cents: number;
  void_reason: string | null;
  voided_at: string | null;
  invoice_lines: InvoiceLine[];
  payments: Payment[];
  claims: Claim[];
}
