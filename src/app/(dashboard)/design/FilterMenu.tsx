'use client';

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const RANGES = ['Last 7 days', 'Last 30 days', 'Last 90 days'] as const;

/**
 * Date-range filter. The only reason this is a client component is the
 * selection state — the page that embeds it stays a server component.
 */
export function FilterMenu() {
  const [range, setRange] = useState<(typeof RANGES)[number]>('Last 30 days');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          {range}
          <ChevronDown className="h-4 w-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>Date range</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {RANGES.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => setRange(option)}>
            <Check
              className={cn('mr-2 h-4 w-4', option === range ? 'opacity-100' : 'opacity-0')}
              aria-hidden
            />
            {option}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
