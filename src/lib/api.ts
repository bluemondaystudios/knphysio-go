// KN Physio Go talks to the database only through the go_* functions: they return the signed-in patient's own
// information and nothing else. The patients' tables themselves are closed to this app.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requireSupabase } from './supabase';
import type { Feeling, Me, PreferredTime, Programme, Progress, Visit, VisitRequest } from './types';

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
