'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { MoreHorizontal, Settings2 } from 'lucide-react';

import { api, apiError } from '@/lib/api';
import type { AdminUser, Plan, Role } from '@/lib/types';
import { useAuth } from '@/lib/auth-context';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { SubscriptionDialog } from './subscription-dialog';

const roleBadge: Record<Role, string> = {
  ADMIN: 'bg-purple-100 text-purple-700 border-purple-200',
  ENGINEER: 'bg-blue-100 text-blue-700 border-blue-200',
  VIEWER: 'bg-zinc-100 text-zinc-700 border-zinc-200',
};

const planLabel: Record<Plan, string> = {
  FREE_TRIAL: 'Trial',
  PROFESSIONAL: 'Pro',
  ENTERPRISE: 'Enterprise',
};

export function UsersPanel() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [search, setSearch] = useState('');
  const [editingSub, setEditingSub] = useState<AdminUser | null>(null);

  const load = useCallback(async (q?: string) => {
    try {
      const r = await api.get<{ users: AdminUser[] }>('/api/admin/users', {
        params: q ? { q } : undefined,
      });
      setUsers(r.data.users);
    } catch (err) {
      toast.error(apiError(err));
      setUsers([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // debounced search
  useEffect(() => {
    const t = setTimeout(() => load(search.trim() || undefined), 300);
    return () => clearTimeout(t);
  }, [search, load]);

  const changeRole = async (u: AdminUser, role: Role) => {
    try {
      await api.patch(`/api/admin/users/${u.id}/role`, { role });
      toast.success(`Role updated to ${role}`);
      await load(search.trim() || undefined);
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  const toggleActive = async (u: AdminUser) => {
    try {
      await api.patch(`/api/admin/users/${u.id}/active`, { isActive: !u.isActive });
      toast.success(u.isActive ? 'User deactivated' : 'User activated');
      await load(search.trim() || undefined);
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Input
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="w-[60px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users === null ? (
              [...Array(3)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => {
                const isSelf = u.id === me?.id;
                const expired =
                  u.subscription && new Date(u.subscription.expiresAt).getTime() < Date.now();
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="font-medium">{u.name || '—'}</div>
                      <div className="text-xs text-muted-foreground">{u.email}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={roleBadge[u.role]}>
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {u.subscription ? (
                        <div className="text-sm">
                          <div>{planLabel[u.subscription.plan]}</div>
                          <div
                            className={`text-xs ${
                              expired ? 'text-destructive' : 'text-muted-foreground'
                            }`}
                          >
                            {expired ? 'Expired ' : 'Until '}
                            {format(new Date(u.subscription.expiresAt), 'PP')}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.isActive ? (
                        <Badge variant="secondary">Active</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          Disabled
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(new Date(u.createdAt), 'PP')}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditingSub(u)}>
                            <Settings2 className="h-4 w-4 mr-2" />
                            Manage subscription
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {(['ADMIN', 'ENGINEER', 'VIEWER'] as Role[]).map((r) => (
                            <DropdownMenuItem
                              key={r}
                              disabled={u.role === r || (isSelf && r !== 'ADMIN')}
                              onClick={() => changeRole(u, r)}
                            >
                              Set role: {r}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            disabled={isSelf}
                            onClick={() => toggleActive(u)}
                            className={u.isActive ? 'text-destructive focus:text-destructive' : ''}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <SubscriptionDialog
        user={editingSub}
        onClose={() => setEditingSub(null)}
        onSaved={() => load(search.trim() || undefined)}
      />
    </div>
  );
}
