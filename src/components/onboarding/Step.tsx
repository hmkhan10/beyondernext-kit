import { FadeIn } from '@/components/FadeIn';

type StepProps = {
  number: string;
  title: string;
  description: string;
  children: React.ReactNode;
};

/**
 * One numbered block of the onboarding hub.
 *
 * Server component: only <FadeIn> is a client boundary, so the copy inside
 * each step stays in the RSC payload instead of shipping as JS.
 */
export function Step({ number, title, description, children }: StepProps) {
  return (
    <FadeIn>
      <section className="overflow-hidden rounded-lg border border-border bg-card/70 backdrop-blur-xl">
        <header className="flex items-start gap-4 border-b border-border px-5 py-4">
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background font-mono text-xs text-primary"
            aria-hidden
          >
            {number}
          </span>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Step {number}: {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </header>

        <div className="px-5 py-5">{children}</div>
      </section>
    </FadeIn>
  );
}
