import { Router } from 'express';
import {
  endCallHandler,
  heartbeatCallHandler,
  startCallHandler,
} from '../controllers/call.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();

router.use(requireAuth);

router.post('/', startCallHandler);
router.post('/:id/heartbeat', heartbeatCallHandler);
router.post('/:id/end', endCallHandler);

export default router;
