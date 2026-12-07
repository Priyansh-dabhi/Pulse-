import crypto from 'node:crypto';
import { AppError } from '../middlewares/errorHandler';
import { store } from '../models/store';
import { CallRecord, CallResult, User } from '../types';

const toCallResult = (call: CallRecord): CallResult => ({
  callId: call.callId,
  listener: call.listener,
  status: call.status,
  startedAt: call.startedAt,
  elapsedSeconds: call.elapsedSeconds,
  billedMinutes: call.billedMinutes,
  totalCharged: call.totalCharged,
  balanceRemaining: call.balanceRemaining,
  ...(call.endReason && { endReason: call.endReason }),
});

/**
 * Computes elapsed seconds and bills ₹1 per started minute (0-60s = 1 min, 61s = 2 min).
 * Returns true if the call had to auto-end due to insufficient balance.
 */
const settleElapsedMinutes = (
  call: CallRecord,
  user: User,
  nowMs: number,
): boolean => {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((nowMs - call.startedAtMs) / 1000),
  );
  call.elapsedSeconds = elapsedSeconds;

  const startedMinutes = Math.max(1, Math.ceil(elapsedSeconds / 60));
  if (startedMinutes > call.billedMinutes) {
    const minutesNeeded = startedMinutes - call.billedMinutes;
    const rate = call.listener.ratePerMinute;
    const affordableMinutes = Math.min(
      minutesNeeded,
      Math.floor(user.balance / rate),
    );

    if (affordableMinutes > 0) {
      const charge = affordableMinutes * rate;
      user.balance -= charge;
      call.billedMinutes += affordableMinutes;
      call.totalCharged += charge;
    }

    if (affordableMinutes < minutesNeeded) {
      call.status = 'ended';
      call.endReason = 'zero_balance';
      call.balanceRemaining = user.balance;
      return true;
    }
  }

  call.balanceRemaining = user.balance;
  return false;
};

const getOwnedCall = (callerPhone: string, callId: string): { call: CallRecord; user: User } => {
  const user = store.users.get(callerPhone);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const call = store.calls.get(callId);
  if (!call || call.callerPhone !== callerPhone) {
    throw new AppError('Call not found', 404);
  }

  return { call, user };
};

/**
 * Starts a call to a listener (auto-accepted) and debits the first minute upfront.
 * Safe against double-taps: returns the existing active call if already connected to the same listener.
 */
export const startCall = (
  callerPhone: string,
  rawListenerId: unknown,
): CallResult => {
  const user = store.users.get(callerPhone);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (typeof rawListenerId !== 'string' || !rawListenerId.trim()) {
    throw new AppError('listener_id is required', 400);
  }
  const listenerId = rawListenerId.trim();

  const listener = store.listeners.get(listenerId);
  if (!listener) {
    throw new AppError('Listener not found', 404);
  }
  if (!listener.available) {
    throw new AppError('Listener is currently unavailable', 409);
  }

  // Double-tap guard: reuse active call to same listener without double-debiting
  for (const existing of store.calls.values()) {
    if (existing.callerPhone === callerPhone && existing.status === 'active') {
      if (existing.listener.id === listenerId) {
        return toCallResult(existing);
      }
      throw new AppError('You already have an active call', 409);
    }
  }

  if (user.balance < listener.ratePerMinute) {
    throw new AppError(
      `Insufficient balance. Top up at least ₹${listener.ratePerMinute} to start a call.`,
      400,
    );
  }

  // Debit first started minute on connect
  user.balance -= listener.ratePerMinute;

  const nowMs = Date.now();
  const call: CallRecord = {
    callId: `call_${crypto.randomUUID()}`,
    callerPhone,
    listener: { ...listener },
    status: 'active',
    startedAt: new Date(nowMs).toISOString(),
    startedAtMs: nowMs,
    elapsedSeconds: 0,
    billedMinutes: 1,
    totalCharged: listener.ratePerMinute,
    balanceRemaining: user.balance,
  };

  store.calls.set(call.callId, call);
  return toCallResult(call);
};

/**
 * Processes a ~15s client heartbeat, billing at most once per started minute
 * and auto-ending the call when balance cannot cover a newly started minute.
 */
export const heartbeatCall = (
  callerPhone: string,
  callId: string,
): CallResult => {
  const { call, user } = getOwnedCall(callerPhone, callId);

  if (call.status === 'ended') {
    return toCallResult(call);
  }

  settleElapsedMinutes(call, user, Date.now());
  return toCallResult(call);
};

/**
 * Ends an active call cleanly at the caller's request.
 */
export const endCall = (callerPhone: string, callId: string): CallResult => {
  const { call, user } = getOwnedCall(callerPhone, callId);

  if (call.status === 'ended') {
    return toCallResult(call);
  }

  const autoEnded = settleElapsedMinutes(call, user, Date.now());
  if (!autoEnded) {
    call.status = 'ended';
    call.endReason = 'user_hangup';
  }

  return toCallResult(call);
};
