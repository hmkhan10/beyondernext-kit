import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'brand' | 'success' | 'warn' | 'danger' | 'info';

type AnimatedIconProps = {
  /**
   * The icon as an element (`<Users />`), not the component reference.
   * A reference is a function, and functions cannot cross a
   * server → 'use client' boundary — the page would fail to render.
   */
  icon: ReactNode;
  /** Gradient ring + tint. One ramp per meaning, so colour still carries information. */
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

const TONES: Record<Tone, string> = {
  brand:
    'bg-gradient-to-br from-brand-500/25 to-brand-500/5 text-brand-600 ring-brand-500/30 dark:text-brand-300',
  success:
    'bg-gradient-to-br from-emerald-500/25 to-emerald-500/5 text-emerald-600 ring-emerald-500/30 dark:text-emerald-400',
  warn: 'bg-gradient-to-br from-amber-500/25 to-orange-500/5 text-amber-600 ring-amber-500/30 dark:text-amber-400',
  danger: 'bg-gradient-to-br from-red-500/25 to-rose-500/5 text-red-600 ring-red-500/30 dark:text-red-400',
  info: 'bg-gradient-to-br from-sky-500/25 to-cyan-500/5 text-sky-600 ring-sky-500/30 dark:text-sky-400',
};

const SIZES = {
  sm: { box: 'h-8 w-8 rounded-lg', icon: '[&_svg]:h-4 [&_svg]:w-4' },
  md: { box: 'h-10 w-10 rounded-xl', icon: '[&_svg]:h-5 [&_svg]:w-5' },
  lg: { box: 'h-12 w-12 rounded-2xl', icon: '[&_svg]:h-6 [&_svg]:w-6' },
} as const;

/**
 * Icon in a gradient ring instead of a bare glyph.
 *
 * The float is a transform-only loop (±2px) so it never costs layout, and it
 * pauses under prefers-reduced-motion via the global switch in globals.css.
 * The `group-hover` scale means every parent that wants the hover reaction
 * only has to add `group` — the icon does not need to be a client component.
 */
export function AnimatedIcon({
  icon,
  tone = 'brand',
  size = 'md',
  className,
}: AnimatedIconProps) {
  const tones = SIZES[size];

  return (
    <span
      className={cn(
        'icon-float inline-flex shrink-0 items-center justify-center ring-1 backdrop-blur',
        tones.box,
        TONES[tone],
        className
      )}
      aria-hidden
    >
      <span
        className={cn(
          'inline-flex transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3',
          tones.icon
        )}
      >
        {icon}
      </span>
    </span>
  );
}
