import { Router } from 'express';
import { prisma } from '../db';
import { requireAuth, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import {
  updateRoleSchema,
  updateSubscriptionSchema,
  updateUserActiveSchema,
} from '../utils/validation';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/stats', async (_req, res, next) => {
  try {
    const [users, projects, activeSubs, failedLogins] = await Promise.all([
      prisma.user.count(),
      prisma.project.count(),
      prisma.subscription.count({ where: { active: true } }),
      prisma.loginLog.count({
        where: {
          success: false,
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    res.json({ users, projects, activeSubs, failedLogins24h: failedLogins });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const search = (req.query.q as string | undefined)?.trim();

    const users = await prisma.user.findMany({
      where: search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      include: { subscription: true },
    });

    res.json({
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt,
        subscription: u.subscription,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = updateRoleSchema.parse(req.body);

    if (req.params.id === req.user!.id && role !== 'ADMIN') {
      throw new HttpError(400, 'You cannot demote yourself');
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
    });

    res.json({ user: { id: user.id, role: user.role } });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/active', async (req, res, next) => {
  try {
    const { isActive } = updateUserActiveSchema.parse(req.body);

    if (req.params.id === req.user!.id && !isActive) {
      throw new HttpError(400, 'You cannot deactivate yourself');
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive },
    });

    res.json({ user: { id: user.id, isActive: user.isActive } });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/subscription', async (req, res, next) => {
  try {
    const data = updateSubscriptionSchema.parse(req.body);

    const existing = await prisma.subscription.findUnique({
      where: { userId: req.params.id },
    });

    if (!existing) {
      throw new HttpError(404, 'Subscription not found for user');
    }

    const sub = await prisma.subscription.update({
      where: { userId: req.params.id },
      data: {
        ...(data.plan && { plan: data.plan }),
        ...(data.expiresAt && { expiresAt: new Date(data.expiresAt) }),
        ...(data.active !== undefined && { active: data.active }),
      },
    });

    res.json({ subscription: sub });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user!.id) {
      throw new HttpError(400, 'You cannot delete yourself');
    }

    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/login-logs', async (req, res, next) => {
  try {
    const take = Math.min(parseInt((req.query.limit as string) || '50', 10), 200);
    const skip = parseInt((req.query.offset as string) || '0', 10);

    const [logs, total] = await Promise.all([
      prisma.loginLog.findMany({
        orderBy: { createdAt: 'desc' },
        take,
        skip,
        include: {
          user: { select: { id: true, email: true, name: true } },
        },
      }),
      prisma.loginLog.count(),
    ]);

    res.json({ logs, total });
  } catch (err) {
    next(err);
  }
});

export default router;
