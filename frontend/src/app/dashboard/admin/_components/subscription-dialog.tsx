'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';

import { api, apiError } from '@/lib/api';
import type { AdminUser, Plan } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface Props {
  user: AdminUser | null;
  onClose: () => void;
  onSaved: () => void;
}

const plans: Plan[] = ['FREE_TRIAL', 'PROFESSIONAL', 'ENTERPRISE'];

export function SubscriptionDialog({ user, onClose, onSaved }: Props) {
  const [plan, setPlan] = useState<Plan>('FREE_TRIAL');
  const [expiresAt, setExpiresAt] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.subscription) {
      setPlan(user.subscription.plan);
      setExpiresAt(format(new Date(user.subscription.expiresAt), 'yyyy-MM-dd'));
      setActive(user.subscription.active);
    }
  }, [user]);

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const body = {
        plan,
        expiresAt: new Date(expiresAt + 'T23:59:59').toISOString(),
        active,
      };
      await api.patch(`/api/admin/users/${user.id}/subscription`, body);
      toast.success('Subscription updated');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage subscription</DialogTitle>
          <DialogDescription>
            {user?.name || user?.email} — adjust plan, expiry, or activation.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="plan">Plan</Label>
            <select
              id="plan"
              value={plan}
              onChange={(e) => setPlan(e.target.value as Plan)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {plans.map((p) => (
                <option key={p} value={p}>
                  {p.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="expires">Expires on</Label>
            <Input
              id="expires"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 pt-1">
            <input
              id="active"
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4"
            />
            <Label htmlFor="active" className="text-sm font-normal">
              Subscription active
            </Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
