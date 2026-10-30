import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">404</h1>
        <p className="text-sm text-muted-foreground">That page doesn&apos;t exist.</p>
        <Link
          href="/"
          className="inline-block text-sm text-foreground underline underline-offset-4"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
