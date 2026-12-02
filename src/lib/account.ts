// The patient's account: what each invoice's state is in plain words, and what they owe in total.
import { formatZAR } from './money';
import type { BankDetails, GoInvoice, InvoiceSplit } from './types';

export type Tone = 'green' | 'amber' | 'red' | 'grey' | 'blue';

/** Amounts arrive from the database as numbers or numeric strings. */
export function toCents<T extends InvoiceSplit & { total_cents: number }>(i: T): T {
  return {
    ...i, total_cents: Number(i.total_cents), paid_cents: Number(i.paid_cents), scheme_paid_cents: Number(i.scheme_paid_cents),
    patient_paid_cents: Number(i.patient_paid_cents), scheme_expected_cents: Number(i.scheme_expected_cents),
    balance_cents: Number(i.balance_cents), patient_owes_cents: Number(i.patient_owes_cents),
  };
}

export function isOverdue(i: Pick<GoInvoice, 'due_date' | 'patient_owes_cents' | 'status'>, todayIso: string): boolean {
  return i.status === 'issued' && i.patient_owes_cents > 0 && !!i.due_date && i.due_date < todayIso;
}

export function proofWaiting(i: Pick<GoInvoice, 'proofs'>): boolean {
  return i.proofs.some((p) => p.status === 'received');
}

/** "You owe R 650,00", "Proof sent: being checked", "Waiting for Discovery Health", "Paid", "Cancelled". */
export function invoiceState(i: GoInvoice, todayIso: string): { label: string; tone: Tone } {
  if (i.status === 'void') return { label: 'Cancelled', tone: 'grey' };
  if (i.patient_owes_cents > 0 && proofWaiting(i)) return { label: 'Proof sent: being checked', tone: 'blue' };
  if (i.patient_owes_cents > 0) return { label: `${isOverdue(i, todayIso) ? 'Overdue: you' : 'You'} owe ${formatZAR(i.patient_owes_cents)}`, tone: isOverdue(i, todayIso) ? 'red' : 'amber' };
  if (i.scheme_expected_cents > 0) return { label: `Waiting for ${i.scheme_name ?? 'your medical aid'}`, tone: 'grey' };
  return { label: 'Paid', tone: 'green' };
}

/** What the patient owes across open invoices, leaving out ones whose proof is being checked. */
export function totalOwed(list: GoInvoice[]): { owed: number; checking: number; count: number } {
  const open = list.filter((i) => i.status === 'issued' && i.patient_owes_cents > 0);
  const checking = open.filter(proofWaiting);
  const owing = open.filter((i) => !proofWaiting(i));
  return { owed: owing.reduce((s, i) => s + i.patient_owes_cents, 0), checking: checking.reduce((s, i) => s + i.patient_owes_cents, 0), count: owing.length };
}

/** Bank details as label/value rows; empty when the practice hasn't filled them in. */
export function bankRows(b: BankDetails | null | undefined): [string, string][] {
  if (!b) return [];
  const rows: [string, string | null][] = [['Bank', b.bank_name], ['Account name', b.account_name], ['Account number', b.account_no], ['Branch code', b.branch_code], ['Account type', b.account_type]];
  return rows.filter((r): r is [string, string] => !!r[1] && r[1].trim() !== '');
}

/** The file type the database expects for an uploaded proof, or null when it isn't a photo or PDF. */
export function proofFileType(file: Pick<File, 'type' | 'name'>): 'jpg' | 'pdf' | null {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf';
  if (file.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(file.name)) return 'jpg';
  return null;
}

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
