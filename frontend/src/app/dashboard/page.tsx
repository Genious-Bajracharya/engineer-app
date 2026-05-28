'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  Sparkles,
} from 'lucide-react';

import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import type { Project } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

const planLabel: Record<string, string> = {
  FREE_TRIAL: 'Free Trial',
  PROFESSIONAL: 'Professional',
  ENTERPRISE: 'Enterprise',
};

export default function DashboardHome() {
  const { user, subscription } = useAuth();
  const [projects, setProjects] = useState<Project[] | null>(null);

  useEffect(() => {
    api
      .get<{ projects: Project[] }>('/api/projects')
      .then((r) => setProjects(r.data.projects))
      .catch(() => setProjects([]));
  }, []);

  const now = Date.now();
  const expiresAt = subscription ? new Date(subscription.expiresAt).getTime() : 0;
  const expired = subscription ? expiresAt < now : false;
  const daysLeft = subscription
    ? Math.max(0, Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}.
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Here&apos;s the state of your workspace.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Current plan
            </CardTitle>
            <Sparkles className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">
              {subscription ? planLabel[subscription.plan] : '—'}
            </div>
            {subscription && (
              <p className="text-xs text-muted-foreground mt-1">
                {expired ? (
                  <span className="text-destructive">Expired</span>
                ) : (
                  <>Renews / expires {format(new Date(subscription.expiresAt), 'PP')}</>
                )}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Days remaining
            </CardTitle>
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">
              {subscription ? (expired ? 0 : daysLeft) : '—'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {expired
                ? 'Subscription has expired'
                : daysLeft < 7
                ? 'Renew soon'
                : 'Plenty of time left'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {user?.role === 'ENGINEER' ? 'Your projects' : 'Total projects'}
            </CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">
              {projects === null ? <Skeleton className="h-7 w-12" /> : projects.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {user?.role === 'VIEWER' ? 'Read-only access' : 'Across the workspace'}
            </p>
          </CardContent>
        </Card>
      </div>

      {expired && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-destructive">Your subscription is expired</p>
            <p className="text-muted-foreground mt-0.5">
              You can still browse, but you won&apos;t be able to create or edit projects
              until an admin re-activates your plan.
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent projects</CardTitle>
          {user?.role !== 'VIEWER' && (
            <Link href="/dashboard/projects" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              View all
            </Link>
          )}
        </CardHeader>
        <CardContent>
          {projects === null ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : projects.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No projects yet.
            </p>
          ) : (
            <ul className="divide-y">
              {projects.slice(0, 5).map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">{p.name}</p>
                    <p className="text-xs text-muted-foreground">{p.type}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      {formatDistanceToNow(new Date(p.createdAt), { addSuffix: true })}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
