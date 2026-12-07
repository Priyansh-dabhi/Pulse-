import { Response } from 'express';
import { endCall, heartbeatCall, startCall } from '../services/call.service';
import { ApiResponse, AuthenticatedRequest, CallResult } from '../types';

export const startCallHandler = (
  req: AuthenticatedRequest,
  res: Response<ApiResponse<CallResult>>,
): void => {
  const { listener_id, listenerId } = req.body as {
    listener_id?: unknown;
    listenerId?: unknown;
  };
  const result = startCall(req.user!.phone, listener_id ?? listenerId);

  res.status(200).json({
    success: true,
    message: 'Call connected',
    data: result,
  });
};

export const heartbeatCallHandler = (
  req: AuthenticatedRequest,
  res: Response<ApiResponse<CallResult>>,
): void => {
  const callId = String(req.params.id);
  const result = heartbeatCall(req.user!.phone, callId);

  res.status(200).json({
    success: true,
    data: result,
  });
};

export const endCallHandler = (
  req: AuthenticatedRequest,
  res: Response<ApiResponse<CallResult>>,
): void => {
  const callId = String(req.params.id);
  const result = endCall(req.user!.phone, callId);

  res.status(200).json({
    success: true,
    message: 'Call ended',
    data: result,
  });
};
