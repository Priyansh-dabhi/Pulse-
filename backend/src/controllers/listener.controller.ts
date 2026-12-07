import { Response } from 'express';
import { getListeners } from '../services/listener.service';
import { ApiResponse, AuthenticatedRequest, Listener } from '../types';

export const getListenersHandler = (
  _req: AuthenticatedRequest,
  res: Response<ApiResponse<Listener[]>>,
): void => {
  const listeners = getListeners();

  res.status(200).json({
    success: true,
    data: listeners,
  });
};
