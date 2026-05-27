import jwt, { JwtPayload } from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { config } from '../config';

export interface AccessPayload extends JwtPayload {
  sub: string;
  role: Role;
}

export interface RefreshPayload extends JwtPayload {
  sub: string;
  tv: number; // token version, reserved for future invalidation
}

export function signAccess(userId: string, role: Role) {
  return jwt.sign({ sub: userId, role }, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessTtl,
  });
}

export function signRefresh(userId: string, tv = 0) {
  return jwt.sign({ sub: userId, tv }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshTtl,
  });
}

export function verifyAccess(token: string): AccessPayload {
  return jwt.verify(token, config.jwt.accessSecret) as AccessPayload;
}

export function verifyRefresh(token: string): RefreshPayload {
  return jwt.verify(token, config.jwt.refreshSecret) as RefreshPayload;
}
