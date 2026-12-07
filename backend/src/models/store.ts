import { CallRecord, Listener, OtpRecord, User } from '../types';

export const SEEDED_CALLER_PHONE = '+910000000001';

export const SEEDED_LISTENER: Listener = {
  id: 'listener_asha',
  name: 'Asha',
  available: true,
  ratePerMinute: 1,
};

/**
 * Simple in-memory store for Pulse.
 * Seeded with one caller (+910000000001 at ₹0) and one listener (Asha).
 */
export const store = {
  users: new Map<string, User>(),
  listeners: new Map<string, Listener>(),
  otps: new Map<string, OtpRecord>(),
  sessions: new Map<string, string>(), // token -> phone
  calls: new Map<string, CallRecord>(),
};

export const resetStore = (): void => {
  store.users.clear();
  store.listeners.clear();
  store.otps.clear();
  store.sessions.clear();
  store.calls.clear();

  store.users.set(SEEDED_CALLER_PHONE, {
    phone: SEEDED_CALLER_PHONE,
    balance: 0,
  });

  store.listeners.set(SEEDED_LISTENER.id, { ...SEEDED_LISTENER });
};

// Seed initial state when the server boots
resetStore();
