import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import { AppProviders } from '@/components/providers/AppProviders';
import { JsonLd, softwareApplicationSchema, organizationSchema } from '@/components/seo/json-ld';
import { generateSeoMetadata } from '@/lib/seo';

import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = generateSeoMetadata({
  title: 'FastFly',
  description: 'Production-ready Next.js boilerplate with auth, payments, and a dashboard already wired up.',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <JsonLd schema={[softwareApplicationSchema, organizationSchema]} />
        <AppProviders>{children}</AppProviders>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
