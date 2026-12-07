export interface AuthSession {
  token: string;
  phone: string;
}

export interface OtpRequestResponse {
  message: string;
  devCode?: string;
  expiresInSeconds: number;
}

export interface OtpVerifyResponse {
  token: string;
  phone: string;
  balance: number;
}

export interface WalletResponse {
  balance: number;
}

export interface Listener {
  id: string;
  name: string;
  available: boolean;
  ratePerMinute: number;
}

export type CallStatus = 'active' | 'ended';

export type CallEndReason = 'user_hangup' | 'zero_balance';

export interface CallState {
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
