import { Router } from 'express';
import {
  meHandler,
  requestOtpHandler,
  verifyOtpHandler,
} from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();

router.post('/otp/request', requestOtpHandler);
router.post('/otp/verify', verifyOtpHandler);
router.get('/me', requireAuth, meHandler);

export default router;
