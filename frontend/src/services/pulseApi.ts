import { API_BASE_URL } from '../config/api';
import {
  CallState,
  Listener,
  OtpRequestResponse,
  OtpVerifyResponse,
  WalletResponse,
} from '../types/pulse';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | null;

  if (!response.ok || !payload?.success || payload.data === undefined) {
    throw new Error(
      payload?.message || `Request failed with status ${response.status}`,
    );
  }

  return payload.data;
}

const authHeader = (token: string): Record<string, string> => ({
  Authorization: `Bearer ${token}`,
});

export const pulseApi = {
  async requestOtp(phone: string): Promise<OtpRequestResponse> {
    return apiRequest<OtpRequestResponse>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone: phone.trim() }),
    });
  },

  async verifyOtp(phone: string, code: string): Promise<OtpVerifyResponse> {
    return apiRequest<OtpVerifyResponse>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({
        phone: phone.trim(),
        code: code.trim(),
      }),
    });
  },

  async getWallet(token: string): Promise<WalletResponse> {
    return apiRequest<WalletResponse>('/wallet', {
      method: 'GET',
      headers: authHeader(token),
    });
  },

  async topUpWallet(token: string, amount: number): Promise<WalletResponse> {
    return apiRequest<WalletResponse>('/wallet/topups', {
      method: 'POST',
      headers: authHeader(token),
      body: JSON.stringify({ amount }),
    });
  },

  async getListeners(token: string): Promise<Listener[]> {
    return apiRequest<Listener[]>('/listeners', {
      method: 'GET',
      headers: authHeader(token),
    });
  },

  async startCall(token: string, listenerId: string): Promise<CallState> {
    return apiRequest<CallState>('/calls', {
      method: 'POST',
      headers: authHeader(token),
      body: JSON.stringify({ listener_id: listenerId }),
    });
  },

  async sendHeartbeat(token: string, callId: string): Promise<CallState> {
    return apiRequest<CallState>(`/calls/${callId}/heartbeat`, {
      method: 'POST',
      headers: authHeader(token),
    });
  },

  async endCall(token: string, callId: string): Promise<CallState> {
    return apiRequest<CallState>(`/calls/${callId}/end`, {
      method: 'POST',
      headers: authHeader(token),
    });
  },
};
