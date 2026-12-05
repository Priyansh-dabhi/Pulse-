import { env } from '../config/env';
import { HealthStatus } from '../types';

export const getHealthStatus = (): HealthStatus => ({
  status: 'ok',
  uptime: process.uptime(),
  timestamp: new Date().toISOString(),
  environment: env.nodeEnv,
});
