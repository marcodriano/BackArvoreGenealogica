import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { credentialsLimiter, guestLimiter } from '../middleware/rateLimits.js';
import { validateBody } from '../middleware/validate.js';
import * as auth from '../services/authService.js';
import { setFocus } from '../services/familyService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { deleteAccountSchema, focusSchema, loginSchema, registerSchema } from './schemas.js';

const router = Router();

router.post('/register', credentialsLimiter, validateBody(registerSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await auth.register(req.body));
}));

router.post('/login', credentialsLimiter, validateBody(loginSchema), asyncHandler(async (req, res) => {
  res.json(await auth.login(req.body));
}));

router.post('/guest', guestLimiter, asyncHandler(async (req, res) => {
  res.status(201).json(await auth.createGuest());
}));

router.get('/me', requireAuth, (req, res) => {
  res.json(req.user.toPublic());
});

router.patch('/me', requireAuth, validateBody(focusSchema), asyncHandler(async (req, res) => {
  const user = await setFocus(req.user, req.body.focusMember);
  res.json(user.toPublic());
}));

router.delete('/me', credentialsLimiter, requireAuth, validateBody(deleteAccountSchema), asyncHandler(async (req, res) => {
  await auth.deleteAccount(req.user, req.body.password);
  res.status(204).end();
}));

export default router;
