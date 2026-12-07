import { Router } from 'express';
import { getListenersHandler } from '../controllers/listener.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();

router.use(requireAuth);

router.get('/', getListenersHandler);

export default router;
