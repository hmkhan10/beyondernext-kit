'use client';

import useSWR from 'swr';

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json();
};

export function useDashboardStats() {
  const { data, error, isLoading, mutate } = useSWR('/api/dashboard/stats', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
  });

  return { data, error, isLoading, mutate };
}
