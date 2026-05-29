import { Router, Response } from 'express';

import { prisma } from '../db';
import { hashPassword, verifyPassword } from '../utils/password';
import { signAccess, signRefresh, verifyRefresh } from '../utils/jwt';
import { loginSchema, registerSchema } from '../utils/validation';
import { HttpError } from '../middleware/error';
import { requireAuth } from '../middleware/auth';
import { config, isProd } from '../config';

const router = Router();

const REFRESH_COOKIE = 'rt';

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
}

function publicUser(u: {
  id: string;
  email: string;
  name: string | null;
  role: string;
  mfaEnabled: boolean;
}) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    mfaEnabled: u.mfaEnabled,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new HttpError(409, 'Email already registered');

    const passwordHash = await hashPassword(data.password);

    const trialEnds = new Date();
    trialEnds.setDate(trialEnds.getDate() + config.trial.days);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
        subscription: {
          create: {
            plan: 'FREE_TRIAL',
            expiresAt: trialEnds,
          },
        },
      },
      include: { subscription: true },
    });

    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  const ip = req.ip;
  const ua = req.get('user-agent') || null;

  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      await prisma.loginLog.create({
        data: { email, ip, userAgent: ua, success: false },
      });
      throw new HttpError(401, 'Invalid credentials');
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      await prisma.loginLog.create({
        data: { userId: user.id, email, ip, userAgent: ua, success: false },
      });
      throw new HttpError(401, 'Invalid credentials');
    }

    await prisma.loginLog.create({
      data: { userId: user.id, email, ip, userAgent: ua, success: true },
    });

    const accessToken = signAccess(user.id, user.role);
    const refreshToken = signRefresh(user.id);
    setRefreshCookie(res, refreshToken);

    res.json({ user: publicUser(user), accessToken });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw new HttpError(401, 'Missing refresh token');

    let payload;
    try {
      payload = verifyRefresh(token);
    } catch {
      clearRefreshCookie(res);
      throw new HttpError(401, 'Invalid refresh token');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) {
      clearRefreshCookie(res);
      throw new HttpError(401, 'User not found or inactive');
    }

    const accessToken = signAccess(user.id, user.role);
    // rotate refresh token
    setRefreshCookie(res, signRefresh(user.id));

    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearRefreshCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { subscription: true },
    });
    if (!user) throw new HttpError(404, 'User not found');

    res.json({
      user: publicUser(user),
      subscription: user.subscription,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      throw new HttpError(400, 'Current and new password are required');
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
    });
    if (!user) throw new HttpError(404, 'User not found');

    const isValid = await verifyPassword(currentPassword, user.passwordHash);
    if (!isValid) {
      throw new HttpError(401, 'Current password is incorrect');
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
