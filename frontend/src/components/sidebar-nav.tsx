'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FolderKanban, HardHat, LogOut, Shield, LayoutDashboard } from 'lucide-react';

import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import type { Role } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}

const items: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['ADMIN', 'ENGINEER', 'VIEWER'] },
  { href: '/dashboard/projects', label: 'Projects', icon: FolderKanban, roles: ['ADMIN', 'ENGINEER', 'VIEWER'] },
  { href: '/dashboard/admin', label: 'Admin', icon: Shield, roles: ['ADMIN'] },
];

export function SidebarNav() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  if (!user) return null;

  const visible = items.filter((i) => i.roles.includes(user.role));

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col border-r bg-card">
      <div className="flex h-14 items-center gap-2 px-4 border-b">
        <div className="rounded-md bg-primary p-1 text-primary-foreground">
          <HardHat className="h-4 w-4" />
        </div>
        <span className="font-semibold tracking-tight">Engineer Desk</span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {visible.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-secondary text-secondary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t p-4 space-y-3">
        <div className="text-sm">
          <p className="font-medium truncate">{user.name || user.email}</p>
          <div className="mt-1 flex items-center gap-1.5">
            <Badge variant="secondary" className="text-[10px] uppercase">
              {user.role}
            </Badge>
          </div>
        </div>
        <Button variant="outline" size="sm" className="w-full" onClick={logout}>
          <LogOut className="h-4 w-4 mr-2" />
          Sign out
        </Button>
      </div>
    </aside>
  );
}
