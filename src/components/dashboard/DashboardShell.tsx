'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { DashboardFooter } from './DashboardFooter';

type DashboardShellProps = {
  email: string;
  plan: 'free' | 'pro';
  children: React.ReactNode;
};

/**
 * Client shell: sidebar + top bar + main + footer.
 *
 * The layout stays a server component (it reads the profile) and hands the
 * interactive bits down here. Two reasons: the collapse flag only makes sense
 * in the browser, and remounting `main` on navigation is how the route
 * transition gets its `key` without an AnimatePresence wrapper fighting Next's
 * own router.
 *
 * The transition is deliberately small — opacity plus six pixels. Anything
 * longer makes navigating feel slow when you are clicking between tables.
 */
export function DashboardShell({ email, plan, children }: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar email={email} plan={plan} collapsed={collapsed} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          email={email}
          plan={plan}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((value) => !value)}
        />

        <motion.main
          key={pathname}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="flex-1 p-4 sm:p-6"
        >
          {children}
        </motion.main>

        <DashboardFooter />
      </div>
    </div>
  );
}
