'use client';

import { Bell, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { MobileSidebar, AccountMenu } from './Sidebar';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { notifications } from '@/lib/mock-data';

type TopNavProps = {
  email: string;
  plan: 'free' | 'pro';
  collapsed: boolean;
  onToggleCollapse: () => void;
};

/**
 * Sticky bar across the top of every dashboard route.
 *
 * Collapse lives here rather than in the sidebar so the control is reachable
 * from the same place on every page, and so the sidebar stays a pure
 * read-only view of the nav array.
 */
export function TopNav({ email, plan, collapsed, onToggleCollapse }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:px-4 dark:border-slate-800">
      <MobileSidebar email={email} plan={plan} />

      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:inline-flex"
        onClick={onToggleCollapse}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
      >
        {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      </Button>

      <div className="relative hidden min-w-0 flex-1 md:block md:max-w-xs">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Search dashboard"
          placeholder="Search…"
          className="h-9 pl-9 pr-14"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
          ⌘K
        </kbd>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Notifications (${notifications.length} unread)`}>
              <span className="relative">
              <Bell />
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-violet-500 ring-2 ring-background" />
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="text-sm">Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.map((item) => (
              <DropdownMenuItem key={item.id} className="items-start py-2.5 focus:bg-accent">
                <span className="min-w-0 space-y-1">
                  <span className="flex items-center justify-between gap-3 text-sm font-medium">
                    {item.title}
                    <span className="shrink-0 text-xs font-normal text-muted-foreground">
                      {item.time}
                    </span>
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground">{item.body}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <ThemeToggle />
        <AccountMenu email={email} />
      </div>
    </header>
  );
}
