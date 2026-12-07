import { Request, Response } from 'express';
import { requestOtp, verifyOtp } from '../services/auth.service';
import {
  ApiResponse,
  AuthenticatedRequest,
  OtpRequestResult,
  OtpVerifyResult,
  User,
} from '../types';

export const requestOtpHandler = (
  req: Request,
  res: Response<ApiResponse<OtpRequestResult>>,
): void => {
  const { phone } = req.body as { phone?: unknown };
  const result = requestOtp(phone);

  res.status(200).json({
    success: true,
    message: result.message,
    data: result,
  });
};

export const verifyOtpHandler = (
  req: Request,
  res: Response<ApiResponse<OtpVerifyResult>>,
): void => {
  const { phone, code } = req.body as { phone?: unknown; code?: unknown };
  const result = verifyOtp(phone, code);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: result,
  });
};

export const meHandler = (
  req: AuthenticatedRequest,
  res: Response<ApiResponse<User>>,
): void => {
  res.status(200).json({
    success: true,
    data: req.user,
  });
};
