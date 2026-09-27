import { cn } from '@/lib/utils';
import { Container } from '@/components/design/section';

/**
 * Hero band. Structure follows OpenDesign's linear-app fixture
 * (components.html → data-od-id="hero"): a 1.2fr / 1fr split that collapses
 * to one column at 1024px, display type at weight 510, and a lead paragraph
 * that sits back at weight 400 in the muted colour.
 *
 * `actions` and `aside` are slots. Put shadcn `<Button>` elements in
 * `actions` — the hero owns hierarchy, the button owns the click target.
 */

type HeroProps = {
  eyebrow?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
  /** Right-hand column: a card, a screenshot, a code block. */
  aside?: React.ReactNode;
  className?: string;
};

export function Hero({ eyebrow, title, lead, actions, aside, className }: HeroProps) {
  return (
    <Container className={cn('py-8 md:py-12 lg:py-20', className)}>
      <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
        <div className="space-y-4">
          {eyebrow ? (
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {eyebrow}
            </p>
          ) : null}

          <h1 className="text-4xl font-medium leading-none text-foreground lg:text-5xl">
            {title}
          </h1>

          {lead ? (
            <p className="max-w-[54ch] text-lg leading-relaxed text-muted-foreground">{lead}</p>
          ) : null}

          {actions ? <div className="flex flex-wrap gap-3 pt-2">{actions}</div> : null}
        </div>

        {aside ? <div className="min-w-0">{aside}</div> : null}
      </div>
    </Container>
  );
}
