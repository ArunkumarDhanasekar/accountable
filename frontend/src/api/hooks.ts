import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { getLocalToday, type ContactStatus } from '../lib/format';

export function useInvalidateCrm() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['organizations'] });
    void queryClient.invalidateQueries({ queryKey: ['contacts'] });
    void queryClient.invalidateQueries({ queryKey: ['deals'] });
  };
}

export function useDashboard() {
  const today = getLocalToday();
  return useQuery({
    queryKey: ['dashboard', today],
    queryFn: () => api.getDashboard(today),
  });
}

export function useOrganizations() {
  return useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.listOrganizations(),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ['organizations', id],
    queryFn: () => api.getOrganization(id),
    enabled: Number.isFinite(id),
  });
}

export function useContacts(status: ContactStatus | 'all' = 'all') {
  return useQuery({
    queryKey: ['contacts', status],
    queryFn: () => api.listContacts(status),
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: ['contacts', 'detail', id],
    queryFn: () => api.getContact(id),
    enabled: Number.isFinite(id),
  });
}

export function useDeals(view: 'table' | 'board' = 'table') {
  return useQuery({
    queryKey: ['deals', view],
    queryFn: () => api.listDeals(view),
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: ['deals', 'detail', id],
    queryFn: () => api.getDeal(id),
    enabled: Number.isFinite(id),
  });
}

export function useToggleFollowUp() {
  const invalidate = useInvalidateCrm();
  return useMutation({
    mutationFn: ({ id, followUpDone }: { id: number; followUpDone: boolean }) =>
      api.toggleFollowUp(id, followUpDone),
    onSuccess: invalidate,
  });
}
