'use client';

import { CalendarDays } from 'lucide-react';
import { differenceInDays, subDays } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { cn } from '@/lib/utils';
import { isoDate } from '@/lib/mock-data';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export type RangeValue =
  | { preset: '7d' | '30d' | '90d'; from: null; to: null }
  | { preset: 'custom'; from: string; to: string };

/** Inclusive day count behind a selection — what the charts slice with. */
export function rangeToDays(range: RangeValue): number {
  if (range.preset !== 'custom') return Number(range.preset.slice(0, -1));
  const days = differenceInDays(new TZDate(range.to, 'UTC'), new TZDate(range.from, 'UTC')) + 1;
  return Math.max(1, days);
}

/** Default custom window: 60 days ending today, in UTC for a stable server render. */
export function defaultCustomRange(): { from: string; to: string } {
  const today = new TZDate(Date.now(), 'UTC');
  return { from: isoDate(subDays(today, 60)), to: isoDate(today) };
}

type DateRangePickerProps = {
  value: RangeValue;
  onChange: (value: RangeValue) => void;
  className?: string;
};

const PRESETS: Array<{ value: RangeValue['preset']; label: string }> = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom range' },
];

/**
 * Preset dropdown plus native date inputs for the custom case.
 *
 * Native `<input type="date">` rather than a custom calendar: it is free,
 * keyboard accessible, and localises itself. The picky part is that the
 * values must be `yyyy-MM-dd` or Safari will silently show an empty field.
 */
export function DateRangePicker({ value, onChange, className }: DateRangePickerProps) {
  const custom = value.preset === 'custom' ? value : null;

  function handlePreset(preset: string) {
    if (preset === 'custom') {
      onChange({ preset: 'custom', ...defaultCustomRange() });
      return;
    }
    onChange({ preset: preset as '7d' | '30d' | '90d', from: null, to: null });
  }

  return (
    <div className={cn('flex flex-wrap items-end gap-3', className)}>
      <div className="space-y-1.5">
        <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          Date range
        </Label>
        <Select value={value.preset} onValueChange={handlePreset}>
          <SelectTrigger className="h-9 w-40" aria-label="Select date range">
            <SelectValue placeholder="Range" />
          </SelectTrigger>
          <SelectContent>
            {PRESETS.map((preset) => (
              <SelectItem key={preset.value} value={preset.value}>
                {preset.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {custom ? (
        <div className="flex items-end gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="range-from" className="text-xs text-muted-foreground">
              From
            </Label>
            <input
              id="range-from"
              type="date"
              value={custom.from}
              max={custom.to}
              onChange={(event) =>
                onChange({ preset: 'custom', from: event.target.value, to: custom.to })
              }
              className="flex h-9 rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="range-to" className="text-xs text-muted-foreground">
              To
            </Label>
            <input
              id="range-to"
              type="date"
              value={custom.to}
              min={custom.from}
              onChange={(event) =>
                onChange({ preset: 'custom', from: custom.from, to: event.target.value })
              }
              className="flex h-9 rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
