import { NextFunction, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { verifyAccess } from '../utils/jwt';
import { HttpError } from './error';
import { prisma } from '../db';

declare module 'express-serve-static-core' {
  interface Request {
    user?: {
      id: string;
      role: Role;
    };
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Missing access token'));
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = verifyAccess(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired access token'));
  }
}

export function requireRole(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, 'Not authenticated'));
    if (!allowed.includes(req.user.role)) {
      return next(new HttpError(403, 'Insufficient permissions'));
    }
    next();
  };
}

// Subscription gate — checks the caller still has an active, non-expired plan.
// Admins bypass the check.
export async function requireActiveSubscription(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  if (!req.user) return next(new HttpError(401, 'Not authenticated'));
  if (req.user.role === 'ADMIN') return next();

  const sub = await prisma.subscription.findUnique({
    where: { userId: req.user.id },
  });

  if (!sub || !sub.active) {
    return next(new HttpError(402, 'No active subscription'));
  }
  if (sub.expiresAt.getTime() < Date.now()) {
    return next(new HttpError(402, 'Subscription expired'));
  }

  next();
}
