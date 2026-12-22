import { isValidObjectId } from 'mongoose';
import { HttpError } from '../utils/HttpError.js';

/** Valida req.body com um esquema Zod e descarta campos desconhecidos. */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    return next(new HttpError(400, result.error.issues[0].message));
  }
  req.body = result.data;
  return next();
};

export const validateId = (name) => (req, res, next) => {
  if (!isValidObjectId(req.params[name])) {
    return next(new HttpError(404, 'Pessoa não encontrada.'));
  }
  return next();
};
