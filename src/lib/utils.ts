import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Standard shadcn helper. `cn('px-4', 'px-8')` => 'px-8': tailwind-merge
// resolves the conflict, clsx handles the conditional strings.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats an integer cent amount as a dollar string.
 * Stripe sends integers. Humans read "$12.00". Do the conversion in one
 * place instead of writing `.toFixed(2)` and a `/ 100` in twelve files.
 */
export function formatAmountFromCents(cents: number, currency = 'usd') {
  const units = cents / 100;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(units);
}
