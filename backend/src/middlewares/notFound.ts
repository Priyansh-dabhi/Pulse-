import { NextFunction, Request, Response } from 'express';

/**
 * Handles unmatched routes by forwarding a 404 error to the global error handler.
 */
export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`) as Error & {
    statusCode?: number;
  };
  error.statusCode = 404;
  next(error);
};
