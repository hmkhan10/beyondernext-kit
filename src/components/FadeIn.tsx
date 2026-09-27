'use client';

import { motion, useReducedMotion } from 'framer-motion';

type FadeInProps = {
  children: React.ReactNode;
  /** Seconds before it starts. Stagger the onboarding steps slightly so they don't pop in as one block. */
  delay?: number;
  className?: string;
};

/**
 * The animation primitive for the onboarding steps.
 *
 * 12px of travel and a 500ms fade — enough that the steps read as a
 * sequence, not so much that anyone waiting on a clone command notices.
 *
 * `whileInView` + `once: true` plays it the first time it scrolls into
 * view. Reduced-motion users get the content immediately, untransformed.
 */
export function FadeIn({ children, delay = 0, className }: FadeInProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
    >
      {children}
    </motion.div>
  );
}
