/**
 * Shared plain-fetch JSON fetcher for client-side data hooks.
 * Used by both the SWR and TanStack Query variants so the two
 * libraries stay behaviorally identical and only differ by API.
 */
export async function fetcher<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch');
  return res.json() as Promise<T>;
}
