import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { GENDERS, PARENT_TYPES, RELATIONS, isPartialDate } from '../domain/family.js';

const text = (label, max) =>
  z.string(`${label}: envie um texto.`).trim().max(max, `${label}: use até ${max} caracteres.`);

const personName = text('Nome', 120).min(1, 'O nome é obrigatório.');
const id = z.string('Escolha uma pessoa.').refine(isValidObjectId, 'Pessoa inválida.');
const email = z.string('Informe o e-mail.').trim().toLowerCase().pipe(z.email('Informe um e-mail válido.'));

const partialDate = z
  .string('Data inválida.')
  .trim()
  .refine((value) => value === '' || isPartialDate(value), 'Data inválida. Use AAAA, AAAA-MM ou AAAA-MM-DD.')
  .transform((value) => value || null)
  .nullable();

const memberFields = {
  name: personName,
  gender: z.enum(GENDERS, 'Gênero inválido.'),
  birthDate: partialDate,
  deathDate: partialDate,
  birthPlace: text('Local de nascimento', 120),
  notes: text('Anotações', 2000),
};

const relationFields = {
  relation: z.enum(RELATIONS, 'Parentesco inválido.'),
  type: z.enum(PARENT_TYPES, 'Tipo de vínculo inválido.').optional(),
  // Só para filhos: o outro pai ou mãe.
  otherParentId: id.optional(),
  // Só para irmãos: quais pais os dois têm em comum. Sem isto, todos.
  parentIds: z.array(id).max(4).optional(),
};

// O bcrypt ignora tudo depois de 72 bytes, então o limite precisa ser explícito.
const newPassword = z
  .string('Informe a senha.')
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .refine((value) => Buffer.byteLength(value) <= 72, 'A senha é longa demais.');

export const registerSchema = z.object({ name: personName, email, password: newPassword });
export const loginSchema = z.object({ email, password: z.string('Informe a senha.').min(1, 'Informe a senha.') });
export const deleteAccountSchema = z.object({ password: z.string().optional() });
export const focusSchema = z.object({ focusMember: id });

export const createMemberSchema = z.object({
  ...z.object(memberFields).partial().shape,
  name: personName,
  link: z.object({ memberId: id, ...relationFields }).optional(),
});
export const updateMemberSchema = z.object(memberFields).partial();
export const linkSchema = z.object({ targetId: id, ...relationFields });
