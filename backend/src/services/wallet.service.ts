import { AppError } from '../middlewares/errorHandler';
import { store } from '../models/store';
import { WalletResult } from '../types';

export const getWallet = (phone: string): WalletResult => {
  const user = store.users.get(phone);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  return { balance: user.balance };
};

export const topUpWallet = (phone: string, rawAmount: unknown): WalletResult => {
  const user = store.users.get(phone);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (
    typeof rawAmount !== 'number' ||
    !Number.isInteger(rawAmount) ||
    rawAmount <= 0
  ) {
    throw new AppError('Top-up amount must be a positive whole number', 400);
  }

  user.balance += rawAmount;
  return { balance: user.balance };
};
