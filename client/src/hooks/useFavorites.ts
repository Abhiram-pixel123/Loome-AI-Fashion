import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/ui/Toast';
import type { ProductCard } from '../types';

export function useFavorites() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const toast = useToast();
  const q = useQuery({
    queryKey: ['favorites'],
    queryFn: () => api.get<{ items: ProductCard[]; ids: string[] }>('/me/favorites'),
    enabled: user?.role === 'CUSTOMER',
    staleTime: 60_000,
  });
  const ids = new Set(q.data?.ids ?? []);
  const m = useMutation({
    mutationFn: (id: string) => (ids.has(id) ? api.del(`/me/favorites/${id}`) : api.post(`/me/favorites/${id}`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
    onError: (e) => toast.error(e),
  });
  return {
    ids,
    items: q.data?.items ?? [],
    query: q,
    toggle: (id: string) => {
      if (!user) return nav('/login?next=' + encodeURIComponent(location.pathname));
      if (user.role !== 'CUSTOMER') return toast.error('Favorites are available on customer accounts.');
      m.mutate(id);
    },
  };
}
