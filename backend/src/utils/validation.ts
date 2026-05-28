import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password too long'),
  name: z.string().min(1).max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const projectCreateSchema = z.object({
  name: z.string().min(1).max(120),
  type: z.string().min(1).max(60),
  description: z.string().max(2000).optional(),
});

export const projectUpdateSchema = projectCreateSchema.partial();

export const updateRoleSchema = z.object({
  role: z.enum(['ADMIN', 'ENGINEER', 'VIEWER']),
});

export const updateUserActiveSchema = z.object({
  isActive: z.boolean(),
});

export const updateSubscriptionSchema = z.object({
  plan: z.enum(['FREE_TRIAL', 'PROFESSIONAL', 'ENTERPRISE']).optional(),
  expiresAt: z.string().datetime().optional(),
  active: z.boolean().optional(),
});
