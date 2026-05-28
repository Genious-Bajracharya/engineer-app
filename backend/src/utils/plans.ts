import { Plan } from '@prisma/client';

export const planLimits: Record<Plan, { maxProjects: number; canExport: boolean }> = {
  FREE_TRIAL: { maxProjects: 3, canExport: false },
  PROFESSIONAL: { maxProjects: 50, canExport: true },
  ENTERPRISE: { maxProjects: Infinity, canExport: true },
};

export function limitFor(plan: Plan) {
  return planLimits[plan];
}
