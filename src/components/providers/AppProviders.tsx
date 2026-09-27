'use client';

import { ThemeProvider } from 'next-themes';
import { AnalyticsProvider } from './AnalyticsProvider';

/**
 * Client-side context stack. The root layout wraps everything in this so no
 * page has to remember which providers it needs.
 *
 * `attribute="class"` is required for Tailwind's `dark:` variant — next-themes
 * toggles the `dark` class on <html>. Without it dark mode silently does
 * nothing.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      // Dark by default so the dashboard matches the marketing site on first
      // load. Visitors can still switch — the toggle in the top bar persists
      // the choice to a cookie.
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      <AnalyticsProvider>{children}</AnalyticsProvider>
    </ThemeProvider>
  );
}
