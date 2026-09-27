/**
 * Footer for the dashboard demo.
 *
 * The "Built on Beyondernext" line is the required attribution — keep the
 * markup and wording identical in the site footer, or the two demos drift.
 */
export function DashboardFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 px-4 py-4 sm:px-6 dark:border-slate-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          FastFly — sample data for the Beyondernext dashboard demo.
        </p>
        <p className="text-sm text-slate-500">
          Built on{' '}
          <a
            href="https://beyondernext.vercel.app"
            className="text-purple-400 hover:text-purple-300 underline underline-offset-4"
            target="_blank"
            rel="noreferrer"
          >
            Beyondernext
          </a>
        </p>
      </div>
    </footer>
  );
}
