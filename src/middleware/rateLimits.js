import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const limiter = (minutes, limit) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.isTest,
    message: { message: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' },
  });

export const credentialsLimiter = limiter(15, 20);
export const guestLimiter = limiter(60, 20);
