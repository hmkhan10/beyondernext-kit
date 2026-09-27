import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

/**
 * Pricing table. Structure follows OpenDesign's card contract (DESIGN.md
 * §4 → Cards & Containers): translucent surface, 1px hairline border, 8px
 * radius, and depth from the luminance step instead of a drop shadow. The
 * highlighted plan changes only its border and one label — the rest of the
 * row stays identical so the eye compares features, not decoration.
 *
 * `cta` is a slot. Pass a shadcn `<Button>`; this component owns layout,
 * the button owns the action.
 */

export type PricingPlan = {
  name: string;
  price: string;
  /** Billing period or unit: "one-time", "/ month", "per seat". */
  period?: string;
  summary?: string;
  features: readonly string[];
  highlighted?: boolean;
  /** Short label on the highlighted plan: "Most chosen". */
  badge?: string;
  cta?: ReactNode;
  /** Small print under every plan. */
  footnote?: string;
};

type PricingTableProps = {
  plans: readonly PricingPlan[];
  className?: string;
};

export function PricingTable({ plans, className }: PricingTableProps) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {plans.map((plan) => (
        <div
          key={plan.name}
          className={cn(
            'flex flex-col rounded-lg border bg-card p-6 transition-colors duration-200',
            plan.highlighted ? 'border-primary/50 bg-surface' : 'border-border'
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xl font-semibold text-foreground">{plan.name}</h3>
            {plan.badge ? (
              <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {plan.badge}
              </span>
            ) : null}
          </div>

          {plan.summary ? (
            <p className="mt-1 text-sm text-muted-foreground">{plan.summary}</p>
          ) : null}

          <p className="mt-5 flex items-baseline gap-1.5">
            <span className="text-4xl font-medium tabular-nums text-foreground">{plan.price}</span>
            {plan.period ? (
              <span className="text-sm text-muted-foreground">{plan.period}</span>
            ) : null}
          </p>

          <ul className="mt-6 flex-1 space-y-2.5">
            {plan.features.map((feature) => (
              <li key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>

          {plan.cta ? <div className="mt-6">{plan.cta}</div> : null}
          {plan.footnote ? (
            <p className="mt-3 text-xs text-muted-foreground">{plan.footnote}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
