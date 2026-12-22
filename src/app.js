import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import memberRoutes from './routes/memberRoutes.js';

export function createApp() {
  const app = express();

  // O Render fica atrás de um proxy; sem isto o limite de requisições veria um único IP.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/', (req, res) => {
    res.json({ name: 'API da Árvore Genealógica', status: 'ok' });
  });
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/members', memberRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
