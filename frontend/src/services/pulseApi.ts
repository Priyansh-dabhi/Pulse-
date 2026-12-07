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

/**
 * Temporary local fallback store for Wallet and Calls until those backend endpoints are built.
 */
const SEEDED_LISTENER: Listener = {
  id: 'listener_asha',
  name: 'Asha',
  available: true,
  ratePerMinute: 1,
};

interface MockUser {
  phone: string;
  balance: number;
}

interface MockCall extends CallState {
  callerPhone: string;
  startedAtMs: number;
}

const users = new Map<string, MockUser>();
const sessions = new Map<string, string>();
const calls = new Map<string, MockCall>();

const delay = (ms = 150): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const requireUser = (token: string): MockUser => {
  const phone = sessions.get(token);
  if (!phone) {
    throw new Error('Unauthorized. Please log in again.');
  }
  const user = users.get(phone);
  if (!user) {
    throw new Error('User account not found.');
  }
  return user;
};

const toPublicCall = (call: MockCall): CallState => ({
  callId: call.callId,
  listener: call.listener,
  status: call.status,
  startedAt: call.startedAt,
  elapsedSeconds: call.elapsedSeconds,
  billedMinutes: call.billedMinutes,
  totalCharged: call.totalCharged,
  balanceRemaining: call.balanceRemaining,
  endReason: call.endReason,
});

export const pulseApi = {
  // Real backend endpoints: Auth & OTP
  async requestOtp(phone: string): Promise<OtpRequestResponse> {
    return apiRequest<OtpRequestResponse>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone: phone.trim() }),
    });
  },

  async verifyOtp(phone: string, code: string): Promise<OtpVerifyResponse> {
    const result = await apiRequest<OtpVerifyResponse>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({
        phone: phone.trim(),
        code: code.trim(),
      }),
    });

    // Bridge verified session into local fallback store for Wallet/Calls until implemented
    if (!users.has(result.phone)) {
      users.set(result.phone, {
        phone: result.phone,
        balance: result.balance,
      });
    }
    sessions.set(result.token, result.phone);

    return result;
  },

  // Real backend endpoints: Wallet & Listeners
  async getWallet(token: string): Promise<WalletResponse> {
    const result = await apiRequest<WalletResponse>('/wallet', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    const phone = sessions.get(token);
    if (phone && users.has(phone)) {
      users.get(phone)!.balance = result.balance;
    }
    return result;
  },

  async topUpWallet(token: string, amount: number): Promise<WalletResponse> {
    const result = await apiRequest<WalletResponse>('/wallet/topups', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount }),
    });
    const phone = sessions.get(token);
    if (phone && users.has(phone)) {
      users.get(phone)!.balance = result.balance;
    }
    return result;
  },

  async getListeners(token: string): Promise<Listener[]> {
    return apiRequest<Listener[]>('/listeners', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  // Temporary mock endpoints below (Calls will be connected next)

  async startCall(token: string, listenerId: string): Promise<CallState> {
    await delay();
    const user = requireUser(token);

    if (listenerId !== SEEDED_LISTENER.id) {
      throw new Error('Listener not found.');
    }

    for (const existing of calls.values()) {
      if (existing.callerPhone === user.phone && existing.status === 'active') {
        return toPublicCall(existing);
      }
    }

    if (user.balance < SEEDED_LISTENER.ratePerMinute) {
      throw new Error('Insufficient balance. Top up at least ₹1 to start a call.');
    }

    user.balance -= SEEDED_LISTENER.ratePerMinute;
    const nowMs = Date.now();
    const call: MockCall = {
      callId: `call_${nowMs}`,
      callerPhone: user.phone,
      listener: SEEDED_LISTENER,
      status: 'active',
      startedAt: new Date(nowMs).toISOString(),
      startedAtMs: nowMs,
      elapsedSeconds: 0,
      billedMinutes: 1,
      totalCharged: SEEDED_LISTENER.ratePerMinute,
      balanceRemaining: user.balance,
    };

    calls.set(call.callId, call);
    return toPublicCall(call);
  },

  async sendHeartbeat(token: string, callId: string): Promise<CallState> {
    await delay(100);
    const user = requireUser(token);
    const call = calls.get(callId);

    if (!call || call.callerPhone !== user.phone) {
      throw new Error('Call not found.');
    }

    if (call.status === 'ended') {
      return toPublicCall(call);
    }

    const elapsedSeconds = Math.max(
      0,
      Math.floor((Date.now() - call.startedAtMs) / 1000),
    );
    call.elapsedSeconds = elapsedSeconds;

    const startedMinutes = Math.max(1, Math.ceil(elapsedSeconds / 60));
    if (startedMinutes > call.billedMinutes) {
      const minutesToCharge = startedMinutes - call.billedMinutes;
      const neededAmount = minutesToCharge * call.listener.ratePerMinute;

      if (user.balance < neededAmount) {
        call.status = 'ended';
        call.endReason = 'zero_balance';
        call.balanceRemaining = user.balance;
        return toPublicCall(call);
      }

      user.balance -= neededAmount;
      call.billedMinutes = startedMinutes;
      call.totalCharged += neededAmount;
      call.balanceRemaining = user.balance;
    }

    return toPublicCall(call);
  },

  async endCall(token: string, callId: string): Promise<CallState> {
    await delay(150);
    const user = requireUser(token);
    const call = calls.get(callId);

    if (!call || call.callerPhone !== user.phone) {
      throw new Error('Call not found.');
    }

    if (call.status === 'active') {
      call.elapsedSeconds = Math.max(
        0,
        Math.floor((Date.now() - call.startedAtMs) / 1000),
      );
      call.status = 'ended';
      call.endReason = 'user_hangup';
      call.balanceRemaining = user.balance;
    }

    return toPublicCall(call);
  },
};
