import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Feature grid. Structure from OpenDesign's linear-app fixture
 * (components.html → data-od-id="features"): three columns on desktop, two
 * below 1024px, one below 640px, cards at radius 8px on the surface step
 * with a hover lift to the next luminance step rather than a shadow.
 */

export type Feature = {
  title: string;
  description: string;
  /** Optional leading mark — a lucide icon or a short text label. */
  icon?: ReactNode;
};

type FeatureGridProps = {
  features: readonly Feature[];
  /** Two columns instead of three. Use when the set is short. */
  dense?: boolean;
  className?: string;
};

export function FeatureGrid({ features, dense, className }: FeatureGridProps) {
  return (
    <div
      className={cn(
        'grid gap-4 sm:grid-cols-2',
        !dense && 'lg:grid-cols-3',
        className
      )}
    >
      {features.map((feature) => (
        <article
          key={feature.title}
          className="rounded-lg border border-border bg-surface p-6 transition-colors duration-200 hover:bg-surface-2"
        >
          {feature.icon ? <div className="mb-4 text-foreground">{feature.icon}</div> : null}
          <h3 className="text-xl font-semibold text-foreground">{feature.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {feature.description}
          </p>
        </article>
      ))}
    </div>
  );
}
