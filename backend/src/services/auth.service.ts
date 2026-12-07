import crypto from 'node:crypto';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { store } from '../models/store';
import { OtpRequestResult, OtpVerifyResult } from '../types';
import { logger } from '../utils/logger';

const OTP_EXPIRY_SECONDS = 120;

const normalizePhone = (rawPhone: unknown): string => {
  if (typeof rawPhone !== 'string') {
    throw new AppError('Phone number is required', 400);
  }
  const phone = rawPhone.trim();
  if (!/^\+?\d{7,15}$/.test(phone)) {
    throw new AppError('Enter a valid phone number (e.g. +910000000001)', 400);
  }
  return phone;
};

/**
 * Generates and stores a short-lived mock OTP for the given phone number.
 */
export const requestOtp = (rawPhone: unknown): OtpRequestResult => {
  const phone = normalizePhone(rawPhone);

  if (!store.users.has(phone)) {
    store.users.set(phone, { phone, balance: 0 });
  }

  const code = String(crypto.randomInt(1000, 10000));
  store.otps.set(phone, {
    code,
    expiresAtMs: Date.now() + OTP_EXPIRY_SECONDS * 1000,
  });

  logger.info(`[MOCK SMS] OTP for ${phone} is ${code} (expires in ${OTP_EXPIRY_SECONDS}s)`);

  return {
    message: 'OTP sent (mock SMS)',
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    ...(env.nodeEnv !== 'production' && { devCode: code }),
  };
};

/**
 * Verifies the OTP and issues a session token for the caller.
 */
export const verifyOtp = (
  rawPhone: unknown,
  rawCode: unknown,
): OtpVerifyResult => {
  const phone = normalizePhone(rawPhone);

  if (typeof rawCode !== 'string' || !rawCode.trim()) {
    throw new AppError('OTP code is required', 400);
  }
  const code = rawCode.trim();

  const record = store.otps.get(phone);
  if (!record) {
    throw new AppError('No OTP requested for this phone number', 400);
  }

  if (Date.now() > record.expiresAtMs) {
    store.otps.delete(phone);
    throw new AppError('OTP expired. Please request a new one.', 400);
  }

  if (record.code !== code) {
    throw new AppError('Invalid OTP code', 401);
  }

  store.otps.delete(phone);

  const user = store.users.get(phone)!;
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions.set(token, user.phone);

  return {
    token,
    phone: user.phone,
    balance: user.balance,
  };
};
