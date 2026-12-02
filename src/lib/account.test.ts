import { describe, expect, it } from 'vitest';
import { bankRows, invoiceState, proofFileType, toCents, totalOwed } from './account';
import type { GoInvoice } from './types';

const inv = (p: Partial<GoInvoice>): GoInvoice => ({
  id: 'i', number: 'INV-0001', status: 'issued', bill_to: 'patient', issue_date: '2026-11-20', due_date: '2026-11-27', total_cents: 65000,
  scheme_name: null, void_reason: null, first_service: null, description: null, proofs: [],
  paid_cents: 0, scheme_paid_cents: 0, patient_paid_cents: 0, scheme_expected_cents: 0, balance_cents: 65000, patient_owes_cents: 65000, ...p,
});
const sp = (s: string) => s.replace(/[  ]/g, ' ');

describe('account', () => {
  it('says what each invoice needs, in words', () => {
    expect(sp(invoiceState(inv({}), '2026-11-25').label)).toBe('You owe R 650,00');
    expect(invoiceState(inv({}), '2026-12-02')).toMatchObject({ tone: 'red' });
    expect(sp(invoiceState(inv({}), '2026-12-02').label)).toBe('Overdue: you owe R 650,00');
    expect(invoiceState(inv({ proofs: [{ id: 'p', amount_cents: 65000, paid_on: '2026-12-01', status: 'received', reply: null, created_at: '' }] }), '2026-12-02').label).toBe('Proof sent: being checked');
    expect(invoiceState(inv({ patient_owes_cents: 0, scheme_expected_cents: 65000, scheme_name: 'Bonitas' }), '2026-12-02').label).toBe('Waiting for Bonitas');
    expect(invoiceState(inv({ patient_owes_cents: 0, balance_cents: 0 }), '2026-12-02')).toEqual({ label: 'Paid', tone: 'green' });
    expect(invoiceState(inv({ status: 'void' }), '2026-12-02').label).toBe('Cancelled');
  });

  it('adds up what is owed, apart from proofs being checked', () => {
    const t = totalOwed([inv({}), inv({ id: 'b', patient_owes_cents: 20000 }), inv({ id: 'c', proofs: [{ id: 'p', amount_cents: 1, paid_on: '', status: 'received', reply: null, created_at: '' }] }), inv({ id: 'd', status: 'void' })]);
    expect(t).toEqual({ owed: 85000, checking: 65000, count: 2 });
  });

  it('reads amounts that arrive as strings', () => {
    expect(toCents(inv({ total_cents: '65000' as unknown as number, patient_owes_cents: '100' as unknown as number })).patient_owes_cents).toBe(100);
  });

  it('lists only the bank details filled in', () => {
    expect(bankRows({ practice_name: 'KN', bank_name: 'FNB', account_name: 'KN Physio', account_no: '62000000000', branch_code: '250655', account_type: null })).toHaveLength(4);
    expect(bankRows(null)).toEqual([]);
  });

  it('accepts photos and PDFs only', () => {
    expect(proofFileType({ type: 'image/jpeg', name: 'a.jpg' })).toBe('jpg');
    expect(proofFileType({ type: '', name: 'slip.PDF' })).toBe('pdf');
    expect(proofFileType({ type: 'text/plain', name: 'a.txt' })).toBeNull();
  });
});
