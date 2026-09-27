'use client';

import { useMemo, useState } from 'react';
import { MoreHorizontal, Plus, Search, UserPlus } from 'lucide-react';
import { usersTable as initialUsers, type UserRow, type UserRole } from '@/lib/mock-data';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DataTable, type Column } from './DataTable';

function StatusDot({ status }: { status: UserRow['status'] }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
        )}
        aria-hidden
      />
      {status}
    </span>
  );
}

/**
 * User directory: filter, sort, page, add, suspend.
 *
 * All of it is local state — there is no API behind the demo, and pretending
 * otherwise would mean shipping a fetch that 404s on a fresh clone. The shape
 * of the code is what a real implementation would look like once the `fetch`
 * calls are filled in.
 */
export function UsersPanel() {
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('Member');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter((user) =>
      [user.name, user.email, user.role, user.status].some((field) =>
        field.toLowerCase().includes(needle)
      )
    );
  }, [query, users]);

  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  function addUser() {
    if (!name.trim() || !emailLooksValid) return;
    setUsers((current) => [
      {
        id: `u_local_${current.length + 1}`,
        name: name.trim(),
        email: email.trim(),
        role,
        status: 'Active',
        createdAt: 'Just now',
      },
      ...current,
    ]);
    setName('');
    setEmail('');
    setRole('Member');
    setOpen(false);
  }

  function setStatus(id: string, status: UserRow['status']) {
    setUsers((current) =>
      current.map((user) => (user.id === id ? { ...user, status } : user))
    );
  }

  const columns: Column<UserRow>[] = [
    {
      key: 'name',
      header: 'User',
      sortValue: (row) => row.name,
      cell: (row) => (
        <span className="block">
          <span className="block font-medium">{row.name}</span>
          <span className="block text-xs text-muted-foreground">{row.email}</span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (row) => row.role,
      cell: (row) => <Badge variant="secondary">{row.role}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (row) => row.status,
      cell: (row) => <StatusDot status={row.status} />,
    },
    {
      key: 'created',
      header: 'Joined',
      className: 'hidden md:table-cell',
      cell: (row) => <span className="text-muted-foreground">{row.createdAt}</span>,
    },
    {
      key: 'actions',
      header: '',
      className: 'w-10',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${row.name}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="truncate">{row.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={row.status === 'Active'}
              onClick={() => setStatus(row.id, 'Active')}
            >
              Reactivate
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={row.status === 'Inactive'}
              onClick={() => setStatus(row.id, 'Inactive')}
            >
              Suspend
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600 dark:text-red-400"
              onClick={() => setUsers((current) => current.filter((user) => user.id !== row.id))}
            >
              Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search users…"
            aria-label="Search users"
            className="pl-9"
          />
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="gradient">
              <Plus className="h-4 w-4" aria-hidden />
              Add user
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add user</DialogTitle>
              <DialogDescription>
                Creates a row in local state only — wire this to your invite
                endpoint when you replace the demo data.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="user-name">Full name</Label>
                <Input
                  id="user-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Dana Whitfield"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="dana@example.com"
                  aria-invalid={email.length > 0 && !emailLooksValid}
                />
                {email.length > 0 && !emailLooksValid ? (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    That doesn&apos;t look like an email address.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="user-role">Role</Label>
                <Select value={role} onValueChange={(value) => setRole(value as UserRole)}>
                  <SelectTrigger id="user-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Admin">Admin</SelectItem>
                    <SelectItem value="Member">Member</SelectItem>
                    <SelectItem value="Viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="ghost-glow" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="gradient"
                onClick={addUser}
                disabled={!name.trim() || !emailLooksValid}
              >
                <UserPlus className="h-4 w-4" aria-hidden />
                Add user
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white/70 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/50">
        <DataTable
          columns={columns}
          data={filtered}
          rowKey={(row) => row.id}
          pageSize={8}
          emptyMessage={`No users match “${query}”.`}
        />
      </div>
    </div>
  );
}
