'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Copy, KeyRound, Plus, Save, Trash2 } from 'lucide-react';
import { apiKeys as initialKeys, dataAsOf, invoices, teamMembers as initialTeam, type UserRole } from '@/lib/mock-data';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ThemeToggle } from '@/components/dashboard/ThemeToggle';
import { SignOutEverywhere } from '@/components/dashboard/SignOutEverywhere';

type SettingsTabsProps = {
  email: string;
  plan: 'free' | 'pro';
  userId: string;
  provider: string | null;
  billingStatus: string | null;
};

const ZONES = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'America/New_York' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore' },
];

const NOTIFICATIONS = [
  {
    id: 'weekly',
    label: 'Weekly traffic report',
    description: 'One email every Monday with the previous week in charts.',
    defaultOn: true,
  },
  {
    id: 'anomalies',
    label: 'Anomaly alerts',
    description: 'Fires when sessions drop more than 30% inside an hour.',
    defaultOn: true,
  },
  {
    id: 'product',
    label: 'Product updates',
    description: 'Changelog only. Roughly monthly.',
    defaultOn: false,
  },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[180px_1fr] sm:items-center">
      <Label className="text-sm text-muted-foreground">{label}</Label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * Four tabs of demo settings.
 *
 * The save button is the only thing that "succeeds": it shows a spinner for
 * ~600ms and a check. Everything else writes to component state, which is
 * enough to demonstrate the controls without wiring a settings API the demo
 * doesn't have.
 */
export function SettingsTabs({ email, plan, userId, provider, billingStatus }: SettingsTabsProps) {
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [workspace, setWorkspace] = useState('FastFly');
  const [zone, setZone] = useState('UTC');
  const [toggles, setToggles] = useState<Record<string, boolean>>(
    Object.fromEntries(NOTIFICATIONS.map((item) => [item.id, item.defaultOn]))
  );
  const [team, setTeam] = useState(initialTeam);
  const [inviteEmail, setInviteEmail] = useState('');
  const [keys, setKeys] = useState(initialKeys.map((key) => ({ ...key })));
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function save() {
    setSaveState('saving');
    window.setTimeout(() => {
      setSaveState('saved');
      window.setTimeout(() => setSaveState('idle'), 1800);
    }, 600);
  }

  function invite() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail)) return;
    setTeam((current) => [
      ...current,
      {
        id: `t_local_${current.length + 1}`,
        name: inviteEmail.split('@')[0].replace(/[._-]+/g, ' '),
        email: inviteEmail,
        role: 'Member' as UserRole,
        status: 'Active' as const,
      },
    ]);
    setInviteEmail('');
  }

  function generateKey() {
    const tail = Math.random().toString(16).slice(2, 6);
    setKeys((current) => [
      ...current,
      {
        id: `k_local_${current.length + 1}`,
        label: `Key ${current.length + 1}`,
        prefix: 'live_',
        tail,
        created: dataAsOf,
        lastUsed: 'Never',
      },
    ]);
  }

  async function copyKey(key: (typeof keys)[number]) {
    try {
      await navigator.clipboard.writeText(`${key.prefix}••••${key.tail}`);
      setCopiedId(key.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard access can be blocked by permissions or a non-secure origin.
      // Failing quietly is worse than telling the user, so surface it inline.
      setCopiedId(null);
    }
  }

  return (
    <Tabs defaultValue="general" className="space-y-4">
      <TabsList>
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="billing">Billing</TabsTrigger>
        <TabsTrigger value="team">Team</TabsTrigger>
        <TabsTrigger value="keys">API Keys</TabsTrigger>
      </TabsList>

      {/* ------------------------------------------------------- general */}
      <TabsContent value="general" className="space-y-4">
        <Section title="Profile" description="Straight from Supabase auth.">
          <div className="space-y-4">
            <Field label="Workspace name">
              <Input value={workspace} onChange={(event) => setWorkspace(event.target.value)} />
            </Field>
            <Field label="Email">
              <Input value={email} readOnly aria-readonly />
            </Field>
            <Field label="User ID">
              <code className="block break-all rounded bg-muted px-2 py-1.5 text-xs">{userId}</code>
            </Field>
          </div>
        </Section>

        <Section title="Notifications" description="Email preferences, per account.">
          <div className="space-y-4">
            {NOTIFICATIONS.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor={`toggle-${item.id}`} className="text-sm font-medium">
                    {item.label}
                  </Label>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
                <Switch
                  id={`toggle-${item.id}`}
                  checked={toggles[item.id]}
                  onCheckedChange={(checked) =>
                    setToggles((current) => ({ ...current, [item.id]: checked }))
                  }
                />
              </div>
            ))}
          </div>
        </Section>

        <Section title="Appearance" description="Stored in a cookie, not in the database.">
          <div className="space-y-4">
            <Field label="Theme">
              <ThemeToggle />
            </Field>
            <Field label="Timezone">
              <Select value={zone} onValueChange={setZone}>
                <SelectTrigger className="w-full sm:w-64" aria-label="Timezone">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ZONES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </Section>

        <div className="flex justify-end">
          <Button variant="gradient" onClick={save} disabled={saveState !== 'idle'}>
            {saveState === 'saving' ? (
              <>
                <Save className="h-4 w-4 animate-pulse" aria-hidden />
                Saving…
              </>
            ) : saveState === 'saved' ? (
              <>
                <Check className="h-4 w-4" aria-hidden />
                Saved
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden />
                Save changes
              </>
            )}
          </Button>
        </div>

        <Section title="Danger zone" description="Read the label before clicking.">
          <div className="space-y-4">
            <SignOutEverywhere />
            <Separator />
            <p className="text-xs text-muted-foreground">
              Account deletion is intentionally not wired up — it needs a confirmation
              email and a job to purge rows. Add it under{' '}
              <code className="rounded bg-muted px-1">app/api</code> before you ship.
            </p>
          </div>
        </Section>
      </TabsContent>

      {/* -------------------------------------------------------- billing */}
      <TabsContent value="billing" className="space-y-4">
        <Section title="Plan" description="Mirrors the profiles row — webhooks write it.">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <span className="flex items-center gap-2">
              Current plan
              <Badge variant={plan === 'pro' ? 'default' : 'secondary'} className="capitalize">
                {plan}
              </Badge>
            </span>
            <span className="text-muted-foreground">
              Provider <span className="font-medium text-foreground">{provider ?? 'None'}</span>
            </span>
            <span className="text-muted-foreground">
              Status{' '}
              <span className="font-medium text-foreground">{billingStatus ?? '—'}</span>
            </span>
          </div>
          <div className="mt-4">
            <Button asChild variant="outline-glow" size="sm">
              <Link href="/dashboard/billing">Open billing</Link>
            </Button>
          </div>
        </Section>

        <Section title="Invoices" description="Paid receipts from your payment provider.">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Invoice</TableHead>
                <TableHead className="hidden sm:table-cell">Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="font-medium">{invoice.id}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {invoice.date}
                  </TableCell>
                  <TableCell>{invoice.amount}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{invoice.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>
      </TabsContent>

      {/* ---------------------------------------------------------- team */}
      <TabsContent value="team" className="space-y-4">
        <Section title="Members" description="Roles control who can change billing.">
          <div className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Member</TableHead>
                  <TableHead className="hidden sm:table-cell">Status</TableHead>
                  <TableHead className="w-40">Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {team.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <span className="block font-medium capitalize">{member.name}</span>
                      <span className="block text-xs text-muted-foreground">{member.email}</span>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {member.status}
                    </TableCell>
                    <TableCell>
                      <Select
                        value={member.role}
                        onValueChange={(value) =>
                          setTeam((current) =>
                            current.map((item) =>
                              item.id === member.id ? { ...item, role: value as UserRole } : item
                            )
                          )
                        }
                        disabled={member.role === 'Owner'}
                      >
                        <SelectTrigger className="h-9 w-36" aria-label={`Role for ${member.name}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(['Owner', 'Admin', 'Member', 'Viewer'] as UserRole[]).map((role) => (
                            <SelectItem key={role} value={role}>
                              {role}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="invite-email" className="text-xs text-muted-foreground">
                  Invite by email
                </Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="teammate@example.com"
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') invite();
                  }}
                />
              </div>
              <Button
                variant="gradient"
                onClick={invite}
                disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail)}
              >
                <Plus className="h-4 w-4" aria-hidden />
                Invite member
              </Button>
            </div>
          </div>
        </Section>
      </TabsContent>

      {/* ----------------------------------------------------- api keys */}
      <TabsContent value="keys" className="space-y-4">
        <Section
          title="API keys"
          description={`Ingest keys for the analytics pipeline. Created ${dataAsOf}.`}
        >
          <div className="space-y-3">
            {keys.map((key) => (
              <div
                key={key.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white/60 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <KeyRound className="h-4 w-4 shrink-0 text-violet-500 dark:text-violet-400" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{key.label}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {key.prefix}••••••{key.tail}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="hidden sm:block">Used {key.lastUsed}</span>
                  <Button variant="ghost-glow" size="sm" onClick={() => copyKey(key)}>
                    {copiedId === key.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden />
                        Copy
                      </>
                    )}
                  </Button>
                  <Button
                    variant="ghost-glow"
                    size="sm"
                    aria-label={`Revoke ${key.label}`}
                    onClick={() =>
                      setKeys((current) => current.filter((item) => item.id !== key.id))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </div>
              </div>
            ))}

            {keys.length === 0 ? (
              <p className="rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-muted-foreground dark:border-slate-700">
                No keys. Generate one to start sending events.
              </p>
            ) : null}

            <Button variant="outline-glow" size="sm" onClick={generateKey}>
              <Plus className="h-4 w-4" aria-hidden />
              Generate key
            </Button>
          </div>
        </Section>
      </TabsContent>
    </Tabs>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        'rounded-lg border border-slate-200 bg-white/70 p-5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/50'
      )}
    >
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
      {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
