export type Role = 'ADMIN' | 'ENGINEER' | 'VIEWER';
export type Plan = 'FREE_TRIAL' | 'PROFESSIONAL' | 'ENTERPRISE';

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  mfaEnabled: boolean;
}

export interface Subscription {
  id: string;
  userId: string;
  plan: Plan;
  startedAt: string;
  expiresAt: string;
  active: boolean;
}

export interface Project {
  id: string;
  name: string;
  type: string;
  description: string | null;
  creatorId: string;
  createdAt: string;
  updatedAt: string;
  creator?: { id: string; email: string; name: string | null };
}

export interface AdminUser extends User {
  isActive: boolean;
  createdAt: string;
  subscription: Subscription | null;
}

export interface LoginLog {
  id: string;
  userId: string | null;
  email: string;
  ip: string | null;
  userAgent: string | null;
  success: boolean;
  createdAt: string;
  user: { id: string; email: string; name: string | null } | null;
}
