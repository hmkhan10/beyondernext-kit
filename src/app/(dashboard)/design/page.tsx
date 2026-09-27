import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

import { DashboardLayout } from '@/components/design/dashboard-layout';
import { ExportButton } from '@/components/dashboard/ExportButton';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { analyticsCsv, dataAsOf, overviewStats, recentSignups } from '@/lib/mock-data';
import { cn } from '@/lib/utils';
import { FilterMenu } from './FilterMenu';

/**
 * Proof-of-concept for the two component libraries.
 *
 * The frame — header, column width, hairline under the title — comes from
 * `@/components/design`. The controls and the stat blocks come from
 * `@/components/ui`. Nothing in either layer knows about the other's
 * colours, because both read the same variables out of globals.css. That
 * is the whole claim of this page: swap one layer and the other does not
 * notice.
 */
export default function DesignPage() {
  return (
    <DashboardLayout
      eyebrow="Design system"
      title="Dashboard"
      description={`Structure from @/components/design, controls from @/components/ui. Every colour resolves to a variable in globals.css. Data as of ${dataAsOf}.`}
      actions={
        <>
          <FilterMenu />
          <ExportButton csv={analyticsCsv} filename="beyondernext-design-30d.csv" />
        </>
      }
    >
      <section aria-label="Overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {overviewStats.map((stat) => {
          const good = stat.trend.goodWhenDown
            ? stat.trend.direction === 'down'
            : stat.trend.direction === 'up';
          const Icon = stat.trend.direction === 'up' ? ArrowUpRight : ArrowDownRight;

          return (
            <Card key={stat.key}>
              <CardHeader className="pb-2">
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="text-3xl font-medium tabular-nums">
                  {stat.value}
                </CardTitle>
              </CardHeader>

              <CardContent className="flex items-center gap-2 text-xs">
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 font-medium',
                    good ? 'text-success' : 'text-destructive'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {stat.trend.value}%
                </span>
                <span className="text-muted-foreground">{stat.hint}</span>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-medium">Recent signups</CardTitle>
          <CardDescription>Newest five accounts on the workspace.</CardDescription>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSignups.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <span className="block font-medium text-foreground">{user.name}</span>
                    <span className="block text-xs text-muted-foreground">{user.email}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{user.role}</TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={cn(
                        'border-transparent font-medium',
                        user.status === 'Active'
                          ? 'bg-success/10 text-success'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {user.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {user.createdAt}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
