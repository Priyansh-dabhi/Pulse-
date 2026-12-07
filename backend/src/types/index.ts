import { Request } from 'express';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface HealthStatus {
  status: 'ok';
  uptime: number;
  timestamp: string;
  environment: string;
}

export interface User {
  phone: string;
  balance: number;
}

export interface Listener {
  id: string;
  name: string;
  available: boolean;
  ratePerMinute: number;
}

export interface OtpRecord {
  code: string;
  expiresAtMs: number;
}

export interface OtpRequestResult {
  message: string;
  expiresInSeconds: number;
  devCode?: string;
}

export interface OtpVerifyResult {
  token: string;
  phone: string;
  balance: number;
}

export interface WalletResult {
  balance: number;
}

export type CallStatus = 'active' | 'ended';

export type CallEndReason = 'user_hangup' | 'zero_balance';

export interface CallResult {
  callId: string;
  listener: Listener;
  status: CallStatus;
  startedAt: string;
  elapsedSeconds: number;
  billedMinutes: number;
  totalCharged: number;
  balanceRemaining: number;
  endReason?: CallEndReason;
}

export interface CallRecord extends CallResult {
  callerPhone: string;
  startedAtMs: number;
}

export interface AuthenticatedRequest extends Request {
  user?: User;
}
