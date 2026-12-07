import { Response } from 'express';
import { getWallet, topUpWallet } from '../services/wallet.service';
import { ApiResponse, AuthenticatedRequest, WalletResult } from '../types';

export const getWalletHandler = (
  req: AuthenticatedRequest,
  res: Response<ApiResponse<WalletResult>>,
): void => {
  const result = getWallet(req.user!.phone);

  res.status(200).json({
    success: true,
    data: result,
  });
};

export const topUpWalletHandler = (
  req: AuthenticatedRequest,
  res: Response<ApiResponse<WalletResult>>,
): void => {
  const { amount } = req.body as { amount?: unknown };
  const result = topUpWallet(req.user!.phone, amount);

  res.status(200).json({
    success: true,
    message: 'Wallet topped up',
    data: result,
  });
};
