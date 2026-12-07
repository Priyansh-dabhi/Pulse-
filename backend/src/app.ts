import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { notFoundHandler } from './middlewares/notFound';
import apiRoutes from './routes';
import authRoutes from './routes/auth.routes';
import callRoutes from './routes/call.routes';
import listenerRoutes from './routes/listener.routes';
import walletRoutes from './routes/wallet.routes';

const app: Application = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Pulse backend server is running',
  });
});

app.use('/auth', authRoutes);
app.use('/wallet', walletRoutes);
app.use('/listeners', listenerRoutes);
app.use('/calls', callRoutes);
app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
