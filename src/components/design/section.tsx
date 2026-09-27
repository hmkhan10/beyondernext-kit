import { cn } from '@/lib/utils';

/**
 * Layout primitives from OpenDesign's linear-app system
 * (design-systems/linear-app/components.html → .container, section,
 * .stack-N) and the section rhythm in DESIGN.md §Whitespace Philosophy:
 * 80px desktop, 48px tablet, 32px phone.
 *
 * Sections separate with space, not with a divider line — pass `divider`
 * only when two bands genuinely need an edge.
 */

type ContainerProps = React.ComponentPropsWithoutRef<'div'>;

export function Container({ className, ...props }: ContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full max-w-[1200px] px-3 sm:px-4 lg:px-6', className)}
      {...props}
    />
  );
}

type SectionProps = React.ComponentPropsWithoutRef<'section'> & {
  /** 1px rule above the band. Default is no rule. */
  divider?: boolean;
  /** Skip the vertical rhythm — for bands inside an already padded shell. */
  flush?: boolean;
};

export function Section({ className, divider, flush, ...props }: SectionProps) {
  return (
    <section
      className={cn(
        !flush && 'py-8 md:py-12 lg:py-20',
        divider && 'border-t border-border',
        className
      )}
      {...props}
    />
  );
}

type SectionHeadingProps = {
  /** Uppercase label above the title. Keeps the title short. */
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** `h1` on a route's only heading, `h2` once the page already has an h1. */
  as?: 'h1' | 'h2' | 'h3';
  align?: 'left' | 'center';
  className?: string;
};

/**
 * OpenDesign's typography contract in one place: weight 510 for emphasis,
 * tight leading, and tracking that comes from the Tailwind size step rather
 * than being re-declared per page.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  as: Heading = 'h2',
  align = 'left',
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'max-w-[62ch] space-y-3',
        align === 'center' && 'mx-auto text-center',
        className
      )}
    >
      {eyebrow ? (
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="text-2xl font-medium text-foreground">{title}</Heading>
      {description ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}
