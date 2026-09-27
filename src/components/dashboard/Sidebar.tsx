'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUp,
  BarChart3,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  Settings,
  Users,
} from 'lucide-react';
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

// One array drives the desktop rail, the mobile sheet, and the active-state
// check. Add a route here and it appears in both — that's the whole trick.
const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/users', label: 'Users', icon: Users },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
] as const;

/**
 * Longest matching href wins.
 *
 * A plain `startsWith` would mark "Dashboard" active on `/dashboard/users`
 * too, because every route lives under `/dashboard`. Comparing match lengths
 * fixes that without needing a special case for the parent route.
 */
function activeHref(pathname: string): string {
  let best = '';

  for (const item of NAV_ITEMS) {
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
        const isActive = active === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              collapsed && 'justify-center px-2',
              isActive
                ? 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-200'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {isActive && !collapsed ? (
              <span
                className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-violet-500"
                aria-hidden
              />
            ) : null}
            <item.icon className="h-4 w-4 shrink-0" />
            {!collapsed ? <span>{item.label}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function UpgradeCta({ plan, collapsed }: { plan: 'free' | 'pro'; collapsed?: boolean }) {
  if (collapsed) {
    return plan === 'free' ? (
      <Button asChild size="sm" className="w-full px-0" aria-label="Upgrade to Pro">
        <Link href="/dashboard/billing">
          <ArrowUp className="h-4 w-4" aria-hidden />
        </Link>
      </Button>
    ) : null;
  }

  if (plan === 'pro') {
    return (
      <div className="rounded-md border border-violet-500/30 bg-violet-500/10 px-3 py-2">
        <p className="text-xs font-medium text-violet-700 dark:text-violet-200">You&apos;re on Pro.</p>
        <Link
          href="/dashboard/billing"
          className="text-xs text-muted-foreground underline underline-offset-4"
        >
          Manage billing
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-md border bg-accent/40 px-3 py-3">
      <p className="text-xs font-medium">Free plan</p>
      <Button asChild variant="gradient" size="sm" className="mt-2 w-full">
        <Link href="/dashboard/billing">Upgrade</Link>
      </Button>
    </div>
  );
}

/** FastFly wordmark. Hidden when the rail is collapsed — the icon alone reads as "home". */
function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/dashboard"
      className={cn('flex items-center gap-2.5', collapsed && 'justify-center')}
      aria-label="FastFly dashboard"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-violet-500 to-blue-500 text-white shadow-sm shadow-violet-500/30">
        <Plane className="h-4 w-4" aria-hidden />
      </span>
      {!collapsed ? (
        <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          FastFly
        </span>
      ) : null}
    </Link>
  );
}

/**
 * Desktop rail. Hidden below lg — `MobileSidebar` covers small screens.
 *
 * The account menu moved up to `TopNav`; the rail keeps the upgrade card
 * because that is the one thing people look for right under the nav.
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

      <div className={cn('space-y-3 border-t border-slate-200 p-3 dark:border-slate-800', collapsed && 'px-2')}>
        <UpgradeCta plan={plan} collapsed={collapsed} />
        {!collapsed ? (
          <>
            <Separator />
            <p className="truncate text-xs text-muted-foreground" title={email}>
              {email}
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
            FastFly
          </SheetTitle>
        </SheetHeader>

        <div className="p-3">
          <NavLinks pathname={pathname} collapsed={false} />
        </div>

        <div className="space-y-3 border-t p-3">
          <UpgradeCta plan={props.plan} />
          <Separator />
          <AccountMenu email={props.email} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Avatar dropdown: profile, billing, sign out. Rendered by `TopNav`. */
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
          <Link href="/dashboard/billing">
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
