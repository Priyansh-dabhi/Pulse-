import { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service';
import { ApiResponse, HealthStatus } from '../types';

export const checkHealth = (
  _req: Request,
  res: Response<ApiResponse<HealthStatus>>,
): void => {
  res.status(200).json({
    success: true,
    message: 'Server is healthy',
    data: getHealthStatus(),
  });
};
