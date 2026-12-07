import { NextFunction, Response } from 'express';
import { store } from '../models/store';
import { AuthenticatedRequest } from '../types';
import { AppError } from './errorHandler';

/**
 * Verifies the Bearer token from Authorization header and attaches req.user.
 */
export const requireAuth = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Missing or invalid Authorization header', 401));
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return next(new AppError('Missing auth token', 401));
  }

  const phone = store.sessions.get(token);
  if (!phone) {
    return next(new AppError('Invalid or expired session token', 401));
  }

  const user = store.users.get(phone);
  if (!user) {
    return next(new AppError('User not found', 401));
  }

  req.user = user;
  next();
};
