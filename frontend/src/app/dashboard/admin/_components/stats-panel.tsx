'use client';

import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, FolderKanban, Users } from 'lucide-react';

import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface Stats {
  users: number;
  projects: number;
  activeSubs: number;
  failedLogins24h: number;
}

export function StatsPanel() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api.get<Stats>('/api/admin/stats').then((r) => setStats(r.data)).catch(() => {});
  }, []);

  const cards = [
    { label: 'Total users', value: stats?.users, icon: Users },
    { label: 'Active subs', value: stats?.activeSubs, icon: Activity },
    { label: 'Projects', value: stats?.projects, icon: FolderKanban },
    { label: 'Failed logins (24h)', value: stats?.failedLogins24h, icon: AlertTriangle },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {c.label}
              </CardTitle>
              <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {stats === null ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <div className="text-2xl font-semibold">{c.value}</div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
