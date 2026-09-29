'use client';

import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type PricingTier = {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  highlighted?: boolean;
};

const TIERS: PricingTier[] = [
  {
    name: 'Starter',
    price: '$0',
    period: '/month',
    description: 'For side projects and early ideas.',
    features: ['1 project', 'Community support', 'Basic analytics'],
    cta: 'Get started',
  },
  {
    name: 'Pro',
    price: '$29',
    period: '/month',
    description: 'For growing teams and production apps.',
    features: ['Unlimited projects', 'Priority support', 'Advanced analytics', 'Custom domains'],
    cta: 'Start free trial',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    price: '$99',
    period: '/month',
    description: 'For organizations with advanced needs.',
    features: ['Everything in Pro', 'Dedicated support', 'SLA', 'SSO'],
    cta: 'Contact sales',
  },
];

export function PricingCard() {
  return (
    <section className="py-16">
      <div className="mx-auto max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <h2 className="text-3xl font-bold tracking-tight text-stone-100">Simple, transparent pricing</h2>
          <p className="mt-2 text-stone-400">Choose the plan that fits your needs.</p>
        </motion.div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {TIERS.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              whileHover={{ y: -4 }}
              className={cn(
                'rounded-xl border p-6',
                tier.highlighted
                  ? 'border-red-500/50 bg-red-500/5'
                  : 'border-stone-800 bg-stone-900/50'
              )}
            >
              <h3 className="text-lg font-semibold text-stone-100">{tier.name}</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-4xl font-bold text-stone-100">{tier.price}</span>
                <span className="text-stone-400">{tier.period}</span>
              </div>
              <p className="mt-2 text-sm text-stone-400">{tier.description}</p>

              <ul className="mt-6 space-y-3">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2 text-sm text-stone-300">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {feature}
                  </li>
                ))}
              </ul>

              <Button
                className={cn(
                  'mt-6 w-full',
                  tier.highlighted
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-stone-800 text-stone-100 hover:bg-stone-700'
                )}
              >
                {tier.cta}
              </Button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
