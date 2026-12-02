// KN Physio Go talks to the database only through the go_* functions: they return the signed-in patient's own
// information and nothing else. The patients' tables themselves are closed to this app.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requireSupabase } from './supabase';
import type { BankDetails, Feeling, GoInvoice, InvoiceSplit, Me, PreferredTime, Programme, Progress, ProofSent, Visit, VisitRequest } from './types';
import type { InvoiceWithDetails } from './invoiceTypes';
import { MAX_PDF_BYTES, proofFileType, toCents } from './account';
import { compressPhoto } from './images';

export function useMe(enabled: boolean) {
  return useQuery({
    queryKey: ['me'],
    enabled,
    retry: false,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_me');
      if (error) throw error;
      return data as Me;
    },
  });
}

export function useVisits() {
  return useQuery({
    queryKey: ['visits'],
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_visits');
      if (error) throw error;
      return data as Visit[];
    },
  });
}

/** Sets the patient's own password, then records that the temporary one is gone. */
export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (password: string) => {
      const sb = requireSupabase();
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
      const done = await sb.rpc('go_password_changed');
      if (done.error) throw done.error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['me'] }),
  });
}

/** The patient's home visit requests: waiting ones, and those answered in the last three months. */
export function useRequests() {
  return useQuery({
    queryKey: ['requests'],
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_requests');
      if (error) throw error;
      return data as VisitRequest[];
    },
  });
}

export interface RequestInput {
  date: string;
  time: PreferredTime;
  address: string;
  reason: string;
  phone: string | null;
}

export function useRequestVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: RequestInput) => {
      const { data, error } = await requireSupabase().rpc('go_request_visit', { p_date: v.date, p_time: v.time, p_address: v.address, p_reason: v.reason, p_phone: v.phone });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['requests'] }),
  });
}

export function useWithdrawRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await requireSupabase().rpc('go_withdraw_request', { p_request_id: id });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['requests'] }),
  });
}

/** The patient's active home exercise programmes, with the last six weeks of ticks. */
export function useProgrammes() {
  return useQuery({
    queryKey: ['programmes'],
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_programmes');
      if (error) throw error;
      return data as Programme[];
    },
  });
}

/** Short-lived links to the exercise pictures (the bucket is private; patients can open only their own programme's). */
export function useExerciseImages(paths: string[]) {
  const unique = [...new Set(paths)].sort();
  return useQuery({
    queryKey: ['exercise-images', unique],
    enabled: unique.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await requireSupabase().storage.from('exercise-images').createSignedUrls(unique, 3600);
      if (error) throw error;
      return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl])) as Record<string, string>;
    },
  });
}

export function useLogSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { programmeId: string; date: string; feeling: Feeling; note: string | null }) => {
      const { error } = await requireSupabase().rpc('go_log_session', { p_programme_id: v.programmeId, p_done_on: v.date, p_feeling: v.feeling, p_note: v.note });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['programmes'] }),
  });
}

export function useUndoSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { programmeId: string; date: string }) => {
      const { error } = await requireSupabase().rpc('go_undo_session', { p_programme_id: v.programmeId, p_done_on: v.date });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['programmes'] }),
  });
}

/** The patient's treatment plans, Kabelo's scores and their own pain check-ins. */
export function useProgress() {
  return useQuery({
    queryKey: ['progress'],
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_progress');
      if (error) throw error;
      return data as Progress;
    },
  });
}

export function usePainCheckin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { pain: number; note: string | null }) => {
      const { error } = await requireSupabase().rpc('go_pain_checkin', { p_pain: v.pain, p_note: v.note });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['progress'] }),
  });
}

/** The patient's issued and cancelled invoices (two years), with what they owe on each. */
export function useInvoices() {
  return useQuery({
    queryKey: ['invoices'],
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_invoices');
      if (error) throw error;
      return (data as GoInvoice[]).map(toCents);
    },
  });
}

/** One invoice with its lines, payments and claims (the shape the invoice PDF reads). */
export function useInvoice(id: string | undefined) {
  return useQuery({
    queryKey: ['invoice', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_invoice', { p_invoice_id: id });
      if (error) throw error;
      const inv = data as InvoiceWithDetails & { split: InvoiceSplit; proofs: ProofSent[] };
      return { ...inv, split: toCents({ ...inv.split, total_cents: Number(inv.total_cents) }) };
    },
  });
}

export function useBankDetails() {
  return useQuery({
    queryKey: ['bank'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('go_bank_details');
      if (error) throw error;
      return data as BankDetails;
    },
  });
}

export interface ProofInput {
  invoiceId: string;
  amountCents: number;
  paidOn: string;
  reference: string | null;
  note: string | null;
  file: File;
}

/** Registers the proof (the database gives the path), then uploads the photo (compressed) or PDF to that path. */
export function useSendProof() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: ProofInput) => {
      const type = proofFileType(v.file);
      if (!type) throw new Error('Send a photo or a PDF of the proof of payment.');
      if (type === 'pdf' && v.file.size > MAX_PDF_BYTES) throw new Error('That PDF is too big (over 5 MB). Send a screenshot or photo instead.');
      const body = type === 'jpg' ? await compressPhoto(v.file) : v.file;
      const sb = requireSupabase();
      const { data: path, error } = await sb.rpc('go_add_payment_proof', {
        p_invoice_id: v.invoiceId, p_amount_cents: v.amountCents, p_paid_on: v.paidOn, p_reference: v.reference, p_note: v.note, p_file_type: type,
      });
      if (error) throw error;
      const up = await sb.storage.from('payment-proofs').upload(path as string, body, { contentType: type === 'pdf' ? 'application/pdf' : 'image/jpeg', upsert: false });
      if (up.error) throw new Error("Your details were sent, but the file didn't upload. Check your connection and send it again, or WhatsApp it to Kabelo.");
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      void qc.invalidateQueries({ queryKey: ['invoice'] });
    },
  });
}
