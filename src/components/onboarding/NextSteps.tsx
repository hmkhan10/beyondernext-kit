import { BookOpen, LifeBuoy } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Server component on purpose: these URLs come from process.env, so they
 * don't need to be NEXT_PUBLIC_ and don't ship to the browser.
 */
const DOCS_URL =
  process.env.NEXT_PUBLIC_DOCS_URL ??
  'https://github.com/hmkhan10/beyondernext/blob/main/apps/kit/README.md';
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? 'support@beyondernext.dev';

export function NextSteps() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild variant="gradient">
        <a href={DOCS_URL} target="_blank" rel="noreferrer">
          <BookOpen className="h-4 w-4" aria-hidden />
          Read the Full Documentation
        </a>
      </Button>

      <Button asChild variant="ghost-glow">
        <a href={`mailto:${SUPPORT_EMAIL}`}>
          <LifeBuoy className="h-4 w-4" aria-hidden />
          Contact support
        </a>
      </Button>
    </div>
  );
}
