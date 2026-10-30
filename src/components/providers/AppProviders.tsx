'use client';

import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from 'next-themes';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ReactQueryProvider } from '@/components/providers/ReactQueryProvider';

/**
 * Client-side context stack. The root layout wraps everything in this so no
 * page has to remember which providers it needs.
 *
 * `attribute="class"` is required for Tailwind's `dark:` variant, next-themes
 * toggles the `dark` class on <html>. Without it dark mode silently does
 * nothing.
 *
 * MotionConfig reducedMotion="user" is the framer-motion half of the
 * reduced-motion contract; the CSS half is the media query in globals.css.
 * Both are needed or only half the animations respect the setting.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider
        attribute="class"
        // Dark by default so the dashboard matches the marketing site on first
        // load. Visitors can still switch, the toggle in the top bar persists
        // the choice to a cookie.
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
      >
        {/* Radix tooltips throw during SSR without an ancestor provider.
            Mounted once here so any page can use <Tooltip> directly ,
            the sidebar keeps its own for its shorter delay. */}
        <TooltipProvider delayDuration={200}>
          {/* TanStack Query cache, for the hooks in
              src/lib/hooks/use-dashboard-stats-tanstack.ts. SWR stays the
              default in the dashboard panel; users can pick either per page. */}
          <ReactQueryProvider>{children}</ReactQueryProvider>
        </TooltipProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
