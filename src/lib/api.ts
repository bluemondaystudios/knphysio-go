// KN Physio Go talks to the database only through the go_* functions: they return the signed-in patient's own
// information and nothing else. The patients' tables themselves are closed to this app.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requireSupabase } from './supabase';
import type { Me, PreferredTime, Visit, VisitRequest } from './types';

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
