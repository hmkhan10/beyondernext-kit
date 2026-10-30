import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import { AppProviders } from '@/components/providers/AppProviders';
import { JsonLd, softwareApplicationSchema, organizationSchema } from '@/components/seo/json-ld';
import { isSettled } from '@/lib/env';
import { generateSeoMetadata } from '@/lib/seo';

import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = generateSeoMetadata({
  title: 'Your App',
  description: 'Your App keeps projects, billing, and account settings in one place.',
});

const REQUIRED_ENV = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'];

function missingEnv(): string[] {
  return REQUIRED_ENV.filter((key) => !isSettled(process.env[key]));
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const missing = missingEnv();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        {missing.length > 0 && (
          <div className="bg-destructive/15 px-4 py-2 text-center text-xs font-medium text-destructive">
            Missing {missing.join(', ')}. Copy .env.example to .env.local, fill the
            Supabase block, and restart the dev server.
          </div>
        )}
        <JsonLd schema={[softwareApplicationSchema, organizationSchema]} />
        <AppProviders>{children}</AppProviders>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
