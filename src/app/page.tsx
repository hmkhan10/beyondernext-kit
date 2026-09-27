import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

// Server Component by default. This page does no data fetching and needs no
// client JS — don't add 'use client' to it for fun.
export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Beyondernext</CardTitle>
          <CardDescription>
            Kit is running. Next step is wiring your Supabase keys into
            <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">.env.local</code>
            and pasting <code className="rounded bg-muted px-1 py-0.5 text-xs">supabase/schema.sql</code>{' '}
            into the SQL editor.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
