import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'press-ripple inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-300',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline:
          'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
        // Demo variants. They reach for the brand ramp instead of the neutral
        // tokens on purpose — these are the call-to-action styles, and the
        // accent is reserved for exactly this.
        //
        // `bg-[length:200%]` + the position slide is what animates the
        // gradient on hover: two background positions, no repaint of the
        // text layer, so it stays on the compositor.
        gradient:
          'bg-gradient-to-r from-brand-500 via-brand-400 to-brand-600 bg-[length:200%_100%] bg-[position:0%_50%] text-primary-foreground shadow-md shadow-brand-500/25 hover:bg-[position:100%_50%] hover:shadow-lg hover:shadow-brand-500/45 hover:scale-105 active:scale-95 [&:hover>svg]:scale-110',
        // Pill-shaped CTA with an inner highlight so the fill reads as a
        // surface rather than as a flat colour block.
        bubble:
          'rounded-full bg-gradient-to-r from-brand-500 via-brand-400 to-brand-600 bg-[length:200%_100%] bg-[position:0%_50%] text-primary-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.3),0_8px_20px_-10px_hsl(var(--brand-500)/0.8)] hover:bg-[position:100%_50%] hover:scale-105 hover:shadow-[inset_0_1px_0_hsl(0_0%_100%/0.35),0_0_20px_hsl(var(--brand-500)/0.45)] active:scale-95 [&:hover>svg]:scale-110',
        // The "lit" state: brand wash in, 20px halo out. Used wherever the
        // button is the loudest thing on screen.
        glow:
          'border border-brand-500/40 bg-brand-500/10 text-brand-600 dark:text-brand-300 hover:border-brand-500 hover:bg-brand-500/15 hover:shadow-[0_0_20px_hsl(var(--brand-500)/0.3)] active:scale-95 [&:hover>svg]:scale-110',
        glass:
          'border border-white/10 bg-white/5 text-foreground backdrop-blur-md hover:border-white/20 hover:bg-white/10 active:scale-95',
        'outline-glow':
          'border border-brand-500/50 bg-brand-500/5 text-brand-600 hover:border-brand-500 hover:bg-brand-500/10 hover:shadow-[0_0_20px_hsl(var(--brand-500)/0.28)] dark:text-brand-300 dark:hover:text-brand-200 active:scale-95',
        'ghost-glow':
          'border border-border bg-background/60 text-foreground hover:bg-accent hover:text-accent-foreground',
        // Warm dashboard CTA. The dashboard is deliberately free of the brand
        // blue — amber on stone is its accent — so its primary action needs a
        // variant that does not reach for the ramp.
        warm: 'rounded-full bg-gradient-to-r from-amber-300 to-orange-400 text-stone-950 shadow-[0_8px_20px_-10px_rgba(251,146,60,0.8)] hover:from-amber-200 hover:to-orange-300 hover:shadow-[0_0_20px_rgba(251,191,36,0.35)] active:scale-95 [&:hover>svg]:scale-110',
        'warm-outline':
          'border border-amber-400/40 bg-amber-400/5 text-amber-200 hover:border-amber-300 hover:bg-amber-400/10 hover:shadow-[0_0_16px_rgba(251,191,36,0.25)] active:scale-95',
      },
      size: {
        // Shape comes from the variant (bubble is a pill), so the size stops
        // deliberately do not set a radius — two conflicting `rounded-*`
        // classes in one string is how a pill quietly renders as a rectangle.
        default: 'h-10 px-4 py-2',
        sm: 'h-9 px-3',
        lg: 'h-11 px-8',
        xl: 'h-12 px-8 text-base',
        icon: 'h-10 w-10',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
