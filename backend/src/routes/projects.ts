import { Router } from 'express';
import { prisma } from '../db';
import { requireAuth, requireActiveSubscription } from '../middleware/auth';
import { projectCreateSchema, projectUpdateSchema } from '../utils/validation';
import { HttpError } from '../middleware/error';
import { limitFor } from '../utils/plans';

const router = Router();

router.use(requireAuth);

// Admins see everything; engineers see their own; viewers see everything (read-only).
router.get('/', requireActiveSubscription, async (req, res, next) => {
  try {
    const role = req.user!.role;
    const where = role === 'ENGINEER' ? { creatorId: req.user!.id } : {};

    const projects = await prisma.project.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        creator: { select: { id: true, email: true, name: true } },
      },
    });
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireActiveSubscription, async (req, res, next) => {
  try {
    if (req.user!.role === 'VIEWER') {
      throw new HttpError(403, 'Viewers cannot create projects');
    }

    const data = projectCreateSchema.parse(req.body);

    // enforce per-plan project cap (admins skip this)
    if (req.user!.role !== 'ADMIN') {
      const sub = await prisma.subscription.findUnique({
        where: { userId: req.user!.id },
      });
      if (!sub) throw new HttpError(402, 'No active subscription');

      const cap = limitFor(sub.plan).maxProjects;
      if (cap !== Infinity) {
        const count = await prisma.project.count({
          where: { creatorId: req.user!.id },
        });
        if (count >= cap) {
          throw new HttpError(
            402,
            `Plan limit reached: ${sub.plan} allows up to ${cap} projects. Upgrade to add more.`
          );
        }
      }
    }

    const project = await prisma.project.create({
      data: {
        ...data,
        creatorId: req.user!.id,
      },
    });

    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:id',
  requireActiveSubscription,
  async (req, res, next) => {
    try {
      const project = await prisma.project.findUnique({
        where: { id: req.params.id },
      });

      if (!project) throw new HttpError(404, 'Project not found');

      if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
        throw new HttpError(403, 'Not your project');
      }

      res.json({ project });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', requireActiveSubscription, async (req, res, next) => {
  try {
    if (req.user!.role === 'VIEWER') {
      throw new HttpError(403, 'Viewers cannot edit projects');
    }

    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
    });

    if (!project) throw new HttpError(404, 'Project not found');

    if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new HttpError(403, 'Not your project');
    }

    const data = projectUpdateSchema.parse(req.body);

    const updated = await prisma.project.update({
      where: { id: req.params.id },
      data,
    });

    res.json({ project: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireActiveSubscription, async (req, res, next) => {
  try {
    if (req.user!.role === 'VIEWER') {
      throw new HttpError(403, 'Viewers cannot delete projects');
    }

    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
    });

    if (!project) throw new HttpError(404, 'Project not found');

    if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new HttpError(403, 'Not your project');
    }

    await prisma.project.delete({
      where: { id: req.params.id },
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
