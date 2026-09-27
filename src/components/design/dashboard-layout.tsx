import { cn } from '@/lib/utils';

/**
 * Page frame for dashboard routes: header band, action row, content.
 *
 * OpenDesign owns the frame — hierarchy, the hairline under the header, the
 * column width. Everything the user can click goes in `actions` as shadcn
 * components (`<Button>`, `<DropdownMenu>`), which is what keeps the two
 * libraries looking like one product: the frame never renders a control of
 * its own.
 */

type DashboardLayoutProps = {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Right-hand controls. One row on desktop, wrapped below the title. */
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function DashboardLayout({
  eyebrow,
  title,
  description,
  actions,
  children,
  className,
}: DashboardLayoutProps) {
  return (
    <div className={cn('mx-auto w-full max-w-[1200px] space-y-6', className)}>
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          {eyebrow ? (
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {eyebrow}
            </p>
          ) : null}

          <h1 className="text-2xl font-medium text-foreground">{title}</h1>

          {description ? (
            <p className="max-w-[62ch] text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>

        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </header>

      <div className="space-y-6">{children}</div>
    </div>
  );
}
