import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AppProviders } from '@/components/providers/AppProviders';

import './globals.css';

// Self-hosted via next/font: no request to fonts.googleapis.com at runtime,
// no layout shift while it loads.
const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: 'Beyondernext',
    template: '%s | Beyondernext',
  },
  description:
    'Next.js boilerplate with Supabase auth, seven payment providers, Firebase analytics, and a dashboard already wired up.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: next-themes sets the class on <html> before
    // hydration. React will otherwise complain about the server/client diff
    // on every load for a change we made on purpose.
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
