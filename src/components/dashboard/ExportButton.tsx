'use client';

import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type ExportButtonProps = {
  /** CSV body. Prebuilt and passed in so the button stays presentational. */
  csv: string;
  /** Download name for the CSV, e.g. `fastfly-analytics-90d.csv`. */
  filename: string;
  /** Button label. Defaults to "Export". */
  children?: React.ReactNode;
};

/**
 * CSV is generated in the browser — a Blob plus a click is enough, and it
 * keeps the file off the server. PDF goes through `window.print()` with a
 * print stylesheet doing the heavy lifting; a real product would queue a
 * headless-Chromium job instead, which is a server concern the demo has no
 * business faking.
 */
export function ExportButton({ csv, filename, children = 'Export' }: ExportButtonProps) {
  function downloadCsv() {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost-glow" size="sm">
          <Download className="h-4 w-4" aria-hidden />
          {children}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={downloadCsv}>
          <FileText className="mr-2 h-4 w-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => window.print()}>Export as PDF</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
