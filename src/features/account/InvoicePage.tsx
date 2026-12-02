import { useState } from 'react';
import { useParams } from 'react-router';
import { useInvoice, useSendProof } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { formatDate, todayISO } from '../../lib/dates';
import { centsToDecimal, formatZAR, parseZAR } from '../../lib/money';
import { attempt } from '../../lib/attempt';
import { useOnline } from '../../lib/useOnline';
import { logoDataUrl } from '../../lib/logo';
import type { ProofSent } from '../../lib/types';
import { PageHeader } from '../../ui/PageHeader';
import { Field } from '../../ui/Field';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { BankCard } from './AccountPage';

const PROOF_LABEL: Record<ProofSent['status'], string> = { received: 'Being checked', accepted: 'Payment received', not_found: 'Not received' };
const PROOF_TONE: Record<ProofSent['status'], string> = { received: 'blue', accepted: 'green', not_found: 'red' };
const CLAIM_LABEL = { submitted: 'Claimed, waiting for the medical aid', paid: 'Paid by the medical aid', part_paid: 'Partly paid by the medical aid', rejected: 'Rejected by the medical aid' } as const;

function ProofForm({ invoiceId, owes, reference, onDone }: { invoiceId: string; owes: number; reference: string; onDone: () => void }) {
  const online = useOnline();
  const send = useSendProof();
  const [amount, setAmount] = useState(owes > 0 ? centsToDecimal(owes) : '');
  const [paidOn, setPaidOn] = useState(todayISO());
  const [ref, setRef] = useState(reference);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <form className="form" noValidate onSubmit={(e) => {
      e.preventDefault();
      const cents = parseZAR(amount);
      if (!cents || cents <= 0) return setError('Enter the amount you paid.');
      if (!file) return setError('Add a photo or screenshot of the proof of payment.');
      setError(null);
      void attempt(async () => { await send.mutateAsync({ invoiceId, amountCents: cents, paidOn, reference: ref.trim() || null, note: note.trim() || null, file }); onDone(); });
    }}>
      <label className={`btn btn-secondary btn-block file-pick${file ? ' has-file' : ''}`}>
        <Icon name={file ? 'check' : 'camera'} /> {file ? file.name : 'Add the proof (photo, screenshot or PDF)'}
        <input type="file" accept="image/*,application/pdf" className="visually-hidden" aria-label="Proof of payment file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <div className="row-2">
        <Field id="pf-amount" label="Amount paid"><input id="pf-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field id="pf-date" label="Date paid"><input id="pf-date" className="input" type="date" max={todayISO()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /></Field>
      </div>
      <Field id="pf-ref" label="Reference you used" optional><input id="pf-ref" className="input" value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
      <Field id="pf-note" label="Note" optional hint="For example: paid from my husband's account"><input id="pf-note" className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {error ? <p className="alert alert-error" role="alert">{error}</p> : null}
      {send.isError ? <p className="alert alert-error" role="alert">{friendlyError(send.error)}</p> : null}
      <button type="submit" className="btn btn-primary btn-block" disabled={!online || send.isPending}>{send.isPending ? 'Sending…' : 'Send proof of payment'}</button>
    </form>
  );
}

export function InvoicePage() {
  const { id } = useParams();
  const q = useInvoice(id);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  if (q.isError) return <div className="page"><PageHeader title="Invoice" back="/account" /><p className="alert alert-error">{friendlyError(q.error)}</p></div>;
  if (!q.data) return <div className="page" aria-busy="true" />;
  const inv = q.data;
  const s = inv.split;
  const open = inv.status === 'issued';
  const waiting = inv.proofs.some((p) => p.status === 'received');

  async function downloadPdf() {
    setPdfBusy(true);
    setPdfError(null);
    try {
      const [{ buildInvoicePdf }, logo] = await Promise.all([import('../../lib/pdf/invoicePdf'), logoDataUrl()]);
      const blob = buildInvoicePdf({ invoice: inv, logoDataUrl: logo }).output('blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.number}.pdf`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setPdfError(friendlyError(e));
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeader title={inv.number ?? 'Invoice'} back="/account" sub={`${formatDate(inv.issue_date!)}${inv.due_date && open ? ` · due ${formatDate(inv.due_date)}` : ''}`} />
      {inv.status === 'void' ? <p className="alert alert-warn">This invoice was cancelled{inv.void_reason ? `: ${inv.void_reason}` : ''}. You don't owe anything on it.</p> : null}
      {sent ? <p className="alert alert-info" role="status">Thank you. Kabelo will check your proof of payment and update this invoice.</p> : null}

      <ul className="list card invoice-lines">
        {inv.invoice_lines.map((l) => (
          <li key={l.id} className="list-row static">
            <span className="list-main wrap"><strong>{l.description}</strong>{l.service_date ? <span className="muted small">{formatDate(l.service_date)}{Number(l.quantity) !== 1 ? ` · ${l.quantity} ×` : ''}</span> : null}</span>
            <span>{formatZAR(Number(l.amount_cents))}</span>
          </li>
        ))}
      </ul>

      <dl className="details card totals">
        {Number(inv.vat_cents) > 0 ? <div><dt>VAT</dt><dd>{formatZAR(Number(inv.vat_cents))}</dd></div> : null}
        <div><dt>Total</dt><dd><strong>{formatZAR(Number(inv.total_cents))}</strong></dd></div>
        {s.scheme_paid_cents > 0 ? <div><dt>{inv.membership_snapshot?.scheme_name ?? 'Medical aid'} paid</dt><dd>{formatZAR(s.scheme_paid_cents)}</dd></div> : null}
        {s.patient_paid_cents > 0 ? <div><dt>You paid</dt><dd>{formatZAR(s.patient_paid_cents)}</dd></div> : null}
        {s.scheme_expected_cents > 0 ? <div><dt>Waiting for {inv.membership_snapshot?.scheme_name ?? 'medical aid'}</dt><dd>{formatZAR(s.scheme_expected_cents)}</dd></div> : null}
        {open ? <div className="owes-row"><dt>You owe</dt><dd><strong>{formatZAR(s.patient_owes_cents)}</strong></dd></div> : null}
      </dl>

      {inv.claims.length ? (
        <section className="section">
          <h2>Medical aid</h2>
          <ul className="plain-list small">
            {inv.claims.map((c) => <li key={c.id}>{CLAIM_LABEL[c.status]} ({formatZAR(Number(c.claimed_cents))} claimed {formatDate(c.submitted_on)}){c.rejection_reason ? `: ${c.rejection_reason}` : ''}</li>)}
          </ul>
        </section>
      ) : null}

      <div className="stack">
        {open && s.patient_owes_cents > 0 && !waiting ? (
          <button type="button" className="btn btn-primary btn-block" onClick={() => setSending(true)}><Icon name="upload" /> I've paid: send proof of payment</button>
        ) : null}
        <button type="button" className="btn btn-secondary btn-block" disabled={pdfBusy} onClick={() => void downloadPdf()}><Icon name="download" /> {pdfBusy ? 'Making the PDF…' : 'Download invoice (PDF)'}</button>
        {pdfError ? <p className="alert alert-error" role="alert">Couldn't make the PDF. {pdfError}</p> : null}
      </div>

      {open && s.patient_owes_cents > 0 && !waiting ? <BankCard reference={inv.number ?? undefined} /> : null}

      {inv.proofs.length ? (
        <section className="section">
          <h2>Proof of payment you sent</h2>
          <ul className="list card">
            {inv.proofs.map((p) => (
              <li key={p.id} className="list-row static">
                <span className="list-main wrap">
                  <strong>{formatZAR(Number(p.amount_cents))} paid {formatDate(p.paid_on)}</strong>
                  <span className="muted small">Sent {formatDate(p.created_at.slice(0, 10))}</span>
                  {p.reply ? <span className="request-reply small pre">{p.reply}</span> : null}
                </span>
                <span className={`pill pill-${PROOF_TONE[p.status]}`}>{PROOF_LABEL[p.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Sheet open={sending} onClose={() => setSending(false)} title="Send proof of payment">
        {sending ? <ProofForm invoiceId={inv.id} owes={s.patient_owes_cents} reference={inv.number ?? ''} onDone={() => { setSending(false); setSent(true); }} /> : null}
      </Sheet>
    </div>
  );
}
