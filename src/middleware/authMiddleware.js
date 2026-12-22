import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Entre na sua conta para continuar.');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Sua sessão expirou. Entre novamente.');
  }

  // A conta pode ter sido excluída, ou ser de um visitante que já expirou.
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new HttpError(401, 'Sua sessão expirou. Entre novamente.');
  }

  req.user = user;
  next();
});
