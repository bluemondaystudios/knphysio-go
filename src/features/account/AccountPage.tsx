import { useState } from 'react';
import { Link } from 'react-router';
import { useBankDetails, useInvoices } from '../../lib/api';
import { friendlyError } from '../../lib/supabase';
import { formatDate, todayISO } from '../../lib/dates';
import { formatZAR } from '../../lib/money';
import { bankRows, invoiceState, totalOwed } from '../../lib/account';
import type { GoInvoice } from '../../lib/types';
import { PageHeader } from '../../ui/PageHeader';
import { Icon } from '../../ui/Icon';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-link btn-sm" aria-label={`Copy ${label}`}
      onClick={() => void navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

/** The practice's bank details, each with a Copy button, and the reference to use. */
export function BankCard({ reference }: { reference?: string }) {
  const bank = useBankDetails();
  const rows = bankRows(bank.data);
  if (bank.isError) return <p className="alert alert-error">{friendlyError(bank.error)}</p>;
  if (!bank.data) return null;
  return (
    <div className="card bank-card">
      <h3>How to pay</h3>
      {rows.length === 0 ? <p className="muted small">The practice's bank details aren't in the app yet. WhatsApp Kabelo for them.</p> : (
        <dl className="bank-rows">
          {rows.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd><span>{v}</span>{k === 'Account number' || k === 'Branch code' ? <CopyButton text={v} label={k.toLowerCase()} /> : null}</dd></div>
          ))}
          <div><dt>Reference</dt><dd><strong>{reference ?? 'Your invoice number'}</strong>{reference ? <CopyButton text={reference} label="reference" /> : null}</dd></div>
        </dl>
      )}
      <p className="muted small">After paying, send your proof of payment from the invoice, so Kabelo can match it.</p>
    </div>
  );
}

function InvoiceRow({ i }: { i: GoInvoice }) {
  const state = invoiceState(i, todayISO());
  return (
    <li>
      <Link to={`/account/${i.id}`} className="list-row">
        <span className="list-main wrap">
          <strong>{i.number} · {formatZAR(i.total_cents)}</strong>
          <span className="muted small">{formatDate(i.issue_date)}{i.description ? ` · ${i.description}` : ''}</span>
        </span>
        <span className={`pill pill-${state.tone}`}>{state.label}</span>
        <Icon name="chevron" className="muted" />
      </Link>
    </li>
  );
}

export function AccountPage() {
  const q = useInvoices();
  const list = q.data ?? [];
  const t = totalOwed(list);
  return (
    <div className="page">
      <PageHeader title="Invoices and payments" back="/me" />
      {q.isError ? <p className="alert alert-error">{friendlyError(q.error)}</p> : null}
      {q.data ? (
        <div className={`card owed-card${t.owed > 0 ? ' is-owing' : ''}`} role="status">
          {t.owed > 0 ? (
            <><span className="owed-label">You owe</span><strong className="owed-amount">{formatZAR(t.owed)}</strong>
              <span className="muted small">on {t.count === 1 ? '1 invoice' : `${t.count} invoices`}</span></>
          ) : <><span className="owed-label">Nothing to pay right now</span><span className="muted small">Thank you!</span></>}
          {t.checking > 0 ? <span className="small">{formatZAR(t.checking)} more is being checked against your proof of payment.</span> : null}
        </div>
      ) : null}
      {t.owed > 0 ? <BankCard /> : null}
      <section className="section">
        <h2>Your invoices</h2>
        {q.data && list.length === 0 ? <p className="muted">No invoices yet. After a visit, Kabelo's invoice appears here.</p> : null}
        {list.length ? <ul className="list card">{list.map((i) => <InvoiceRow key={i.id} i={i} />)}</ul> : null}
        <p className="muted small">Invoices from the last two years. Medical aid invoices show what your scheme paid and what's left for you.</p>
      </section>
    </div>
  );
}
