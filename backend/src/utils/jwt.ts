import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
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
  const opts: SignOptions = { expiresIn: config.jwt.accessTtl as SignOptions['expiresIn'] };
  return jwt.sign({ sub: userId, role }, config.jwt.accessSecret, opts);
}

export function signRefresh(userId: string, tv = 0) {
  const opts: SignOptions = { expiresIn: config.jwt.refreshTtl as SignOptions['expiresIn'] };
  return jwt.sign({ sub: userId, tv }, config.jwt.refreshSecret, opts);
}

export function verifyAccess(token: string): AccessPayload {
  return jwt.verify(token, config.jwt.accessSecret) as AccessPayload;
}

export function verifyRefresh(token: string): RefreshPayload {
  return jwt.verify(token, config.jwt.refreshSecret) as RefreshPayload;
}
