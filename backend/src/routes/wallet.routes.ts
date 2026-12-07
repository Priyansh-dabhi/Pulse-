import { Router } from 'express';
import {
  getWalletHandler,
  topUpWalletHandler,
} from '../controllers/wallet.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();

router.use(requireAuth);

router.get('/', getWalletHandler);
router.post('/topups', topUpWalletHandler);

export default router;
