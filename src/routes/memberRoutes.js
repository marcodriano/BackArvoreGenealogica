import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateBody, validateId } from '../middleware/validate.js';
import * as family from '../services/familyService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createMemberSchema, linkSchema, updateMemberSchema } from './schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json(await family.listMembers(req.user));
}));

// Toda escrita devolve { id, members }: um vínculo novo pode alterar várias pessoas de uma vez.
router.post('/', validateBody(createMemberSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await family.createMember(req.user, req.body));
}));

router.put('/:id', validateId('id'), validateBody(updateMemberSchema), asyncHandler(async (req, res) => {
  res.json(await family.updateMember(req.user, req.params.id, req.body));
}));

router.delete('/:id', validateId('id'), asyncHandler(async (req, res) => {
  res.json(await family.deleteMember(req.user, req.params.id));
}));

router.post('/:id/links', validateId('id'), validateBody(linkSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await family.linkMembers(req.user, req.params.id, req.body));
}));

router.delete('/:id/links/:targetId', validateId('id'), validateId('targetId'), asyncHandler(async (req, res) => {
  res.json(await family.unlinkMembers(req.user, req.params.id, req.params.targetId));
}));

export default router;
