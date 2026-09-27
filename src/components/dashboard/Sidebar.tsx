'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BookOpen, CreditCard, LogOut, Menu, Rocket, Settings } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

type SidebarProps = {
  email: string;
  plan: 'free' | 'pro';
  /** Icon-only rail. The shell owns the flag so the top bar can flip it. */
  collapsed?: boolean;
};

/**
 * Documentation points at the README by default. A seller who writes real
 * docs sets NEXT_PUBLIC_DOCS_URL and it follows — no code change, no
 * placeholder link shipped to buyers.
 */
const DOCS_URL =
  process.env.NEXT_PUBLIC_DOCS_URL ??
  'https://github.com/hmkhan10/beyondernext/blob/main/apps/kit/README.md';

// One array drives the desktop rail, the mobile sheet, and the active-state
// check. Add a route here and it appears in both — that's the whole trick.
const NAV_ITEMS = [
  { href: '/', label: 'Onboarding', icon: Rocket },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: DOCS_URL, label: 'Documentation', icon: BookOpen, external: true },
] as const;

/**
 * Longest matching href wins.
 *
 * Only internal items take part: `/` would otherwise claim every pathname
 * as "active" if it were matched with startsWith.
 */
function activeHref(pathname: string): string {
  let best = '';

  for (const item of NAV_ITEMS) {
    if ('external' in item && item.external) continue;
    const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (matches && item.href.length > best.length) best = item.href;
  }

  return best;
}

function NavLinks({
  pathname,
  collapsed,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const active = activeHref(pathname);

  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const isActive = !('external' in item && item.external) && active === item.href;
        const className = cn(
          'relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
          collapsed && 'justify-center px-2',
          isActive
            ? 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
        );

        const content = (
          <>
            {isActive && !collapsed ? (
              <span
                className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-violet-500"
                aria-hidden
              />
            ) : null}
            <item.icon className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>{item.label}</span> : null}
          </>
        );

        if ('external' in item && item.external) {
          return (
            <a
              key={item.label}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              title={collapsed ? item.label : undefined}
              className={className}
            >
              {content}
            </a>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-current={isActive ? 'page' : undefined}
            className={className}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}

/** Beyondernext wordmark. Hidden when the rail is collapsed — the icon alone reads as "home". */
function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={cn('flex items-center gap-2.5', collapsed && 'justify-center')}
      aria-label="Beyondernext onboarding"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-violet-500 to-blue-500 text-white shadow-sm shadow-violet-500/30">
        <Rocket className="h-4 w-4" aria-hidden />
      </span>
      {!collapsed ? (
        <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Beyondernext
        </span>
      ) : null}
    </Link>
  );
}

/**
 * Desktop rail. Hidden below lg — `MobileSidebar` covers small screens.
 *
 * Three destinations, no upgrade card: after a one-time purchase there is
 * nothing to upsell here, and a "Free plan" nudge would read as a refund
 * reason rather than an offer.
 */
export function Sidebar({ collapsed = false, plan, email }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        'hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white/70 backdrop-blur transition-[width] duration-200 lg:flex dark:border-slate-800 dark:bg-slate-950/60',
        collapsed && 'w-16'
      )}
    >
      <div
        className={cn(
          'flex h-14 items-center border-b border-slate-200 px-4 dark:border-slate-800',
          collapsed && 'justify-center px-2'
        )}
      >
        <Brand collapsed={collapsed} />
        {!collapsed ? (
          <Badge variant={plan === 'pro' ? 'default' : 'secondary'} className="ml-auto">
            {plan}
          </Badge>
        ) : null}
      </div>

      <div className={cn('flex-1 overflow-y-auto p-3', collapsed && 'px-2')}>
        <NavLinks pathname={pathname} collapsed={collapsed} />
      </div>

      <div
        className={cn('space-y-3 border-t border-slate-200 p-3 dark:border-slate-800', collapsed && 'px-2')}
      >
        {!collapsed ? (
          <>
            <p className="truncate text-xs text-muted-foreground" title={email}>
              {email}
            </p>
            <p className="text-xs text-muted-foreground">
              <Link href="/settings" className="underline underline-offset-4 hover:text-foreground">
                Manage account
              </Link>
            </p>
          </>
        ) : null}
      </div>
    </aside>
  );
}

/** Mobile trigger. Render this in the top bar, left of the search field. */
export function MobileSidebar(props: SidebarProps) {
  const pathname = usePathname();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="h-14 border-b px-4">
          <SheetTitle className="flex h-full items-center text-sm font-semibold tracking-tight">
            Beyondernext
          </SheetTitle>
        </SheetHeader>

        <div className="p-3">
          <NavLinks pathname={pathname} collapsed={false} />
        </div>

        <div className="space-y-3 border-t p-3">
          <Separator />
          <AccountMenu email={props.email} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Avatar dropdown: billing, sign out. Rendered by `TopNav`. */
export function AccountMenu({ email }: { email: string }) {
  const router = useRouter();

  async function signOut() {
    await createClient().auth.signOut();
    // refresh() forces the server to re-render with the session cookie gone.
    // Without it the client cache still thinks you're signed in.
    router.push('/login');
    router.refresh();
  }

  const initial = (email ?? '?').slice(0, 1).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center rounded-md px-1 py-1 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Open account menu"
        >
          <Avatar className="h-8 w-8">
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <CreditCard className="mr-2 h-4 w-4" />
            Billing
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={signOut}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
