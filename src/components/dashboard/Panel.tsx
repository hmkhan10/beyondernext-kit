import { cn } from '@/lib/utils';

/**
 * The panel skin every demo card uses.
 *
 * One class list for both themes: `--card` is white in light mode and the
 * OpenDesign surface step in dark, so the panel never needs a `dark:`
 * override and cannot drift from the token file when someone retunes it.
 */
export const PANEL_CLASSES =
  'rounded-lg border border-border bg-card/70 backdrop-blur supports-[backdrop-filter]:bg-card/60';

export const PANEL_HOVER_CLASSES =
  'transition-all duration-200 ease-out hover:border-brand-500/50 hover:shadow-lg hover:shadow-brand-500/10';

type PanelProps = {
  children: React.ReactNode;
  className?: string;
  /** Adds the brand border/shadow transition used on hover. */
  interactive?: boolean;
};

export function Panel({ children, className, interactive = false }: PanelProps) {
  return <div className={cn(PANEL_CLASSES, interactive && PANEL_HOVER_CLASSES, className)}>{children}</div>;
}
