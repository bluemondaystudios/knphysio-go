// KN Physio Go talks to the database only through the go_* functions: they return the signed-in patient's own
// information and nothing else. The patients' tables themselves are closed to this app.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requireSupabase } from './supabase';
import type { Me, Visit } from './types';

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
