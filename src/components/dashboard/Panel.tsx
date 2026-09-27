import { cn } from '@/lib/utils';

/**
 * The panel skin every demo card uses.
 *
 * Light side first, then the `dark:` override — this is the exact look the
 * spec calls for (`slate-900/50`, `backdrop-blur`, `slate-800` border) while
 * still rendering correctly if someone flips the theme toggle in the top bar.
 */
export const PANEL_CLASSES =
  'rounded-lg border border-slate-200 bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:border-slate-800 dark:bg-slate-900/50 dark:supports-[backdrop-filter]:bg-slate-900/40';

export const PANEL_HOVER_CLASSES =
  'transition-all duration-200 ease-out hover:border-violet-500/50 hover:shadow-lg hover:shadow-violet-500/10';

type PanelProps = {
  children: React.ReactNode;
  className?: string;
  /** Adds the violet border/shadow transition used on hover. */
  interactive?: boolean;
};

export function Panel({ children, className, interactive = false }: PanelProps) {
  return <div className={cn(PANEL_CLASSES, interactive && PANEL_HOVER_CLASSES, className)}>{children}</div>;
}
