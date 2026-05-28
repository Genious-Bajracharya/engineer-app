'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { CheckCircle2, XCircle } from 'lucide-react';

import { api } from '@/lib/api';
import type { LoginLog } from '@/lib/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

const PAGE = 25;

export function LoginLogsPanel() {
  const [logs, setLogs] = useState<LoginLog[] | null>(null);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .get<{ logs: LoginLog[]; total: number }>('/api/admin/login-logs', {
        params: { limit: PAGE, offset },
      })
      .then((r) => {
        if (!alive) return;
        setLogs(r.data.logs);
        setTotal(r.data.total);
      })
      .catch(() => alive && setLogs([]));
    return () => {
      alive = false;
    };
  }, [offset]);

  const hasMore = offset + PAGE < total;
  const hasPrev = offset > 0;

  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>User</TableHead>
              <TableHead>IP</TableHead>
              <TableHead>User agent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs === null ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}>
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                  No login activity yet.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-sm">
                    {format(new Date(l.createdAt), 'PPp')}
                  </TableCell>
                  <TableCell>
                    {l.success ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 text-sm">
                        <CheckCircle2 className="h-4 w-4" />
                        Success
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-destructive text-sm">
                        <XCircle className="h-4 w-4" />
                        Failed
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{l.user?.name || '—'}</div>
                    <div className="text-xs text-muted-foreground">{l.email}</div>
                  </TableCell>
                  <TableCell className="text-sm font-mono text-muted-foreground">
                    {l.ip || '—'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                    {l.userAgent || '—'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {logs?.length ?? 0} of {total} entries
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!hasPrev}
            onClick={() => setOffset(Math.max(0, offset - PAGE))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!hasMore}
            onClick={() => setOffset(offset + PAGE)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
