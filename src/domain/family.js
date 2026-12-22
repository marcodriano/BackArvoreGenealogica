/**
 * Regras da família, sem banco de dados nem HTTP.
 *
 * Todas as funções recebem pessoas no formato público:
 * { id, name, birthDate, deathDate, parents: [{ id, type }], partners: [id] }
 */
import { HttpError } from '../utils/HttpError.js';

export const GENDERS = ['feminino', 'masculino', 'outro', 'nao_informado'];
export const PARENT_TYPES = ['biologica', 'adotiva'];
export const RELATIONS = ['parent', 'child', 'partner', 'sibling'];
export const MAX_PARENTS_PER_TYPE = 2;

const yearOf = (date) => (date ? Number(date.slice(0, 4)) : null);

/** Aceita AAAA, AAAA-MM e AAAA-MM-DD, recusando datas que não existem (ex.: 2023-02-30). */
export function isPartialDate(value) {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (!match) return false;
  const [, year, month = '01', day = '01'] = match;
  if (Number(year) < 1000) return false;
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(`${year}-${month}-${day}`);
}

/** Compara só até a precisão que as duas datas têm em comum. */
export function isBefore(a, b) {
  const precision = Math.min(a.length, b.length);
  return a.slice(0, precision) < b.slice(0, precision);
}

export function assertDates({ birthDate, deathDate }, today = new Date().toISOString().slice(0, 10)) {
  if (birthDate && isBefore(today, birthDate)) {
    throw new HttpError(400, 'A data de nascimento está no futuro.');
  }
  if (deathDate && isBefore(today, deathDate)) {
    throw new HttpError(400, 'A data de falecimento está no futuro.');
  }
  if (birthDate && deathDate && isBefore(deathDate, birthDate)) {
    throw new HttpError(400, 'O falecimento não pode ser anterior ao nascimento.');
  }
}

export function assertParentIsOlder(parent, child) {
  const parentYear = yearOf(parent.birthDate);
  const childYear = yearOf(child.birthDate);
  if (parentYear !== null && childYear !== null && parentYear >= childYear) {
    throw new HttpError(400, `${parent.name} precisa ter nascido antes de ${child.name}.`);
  }
}

/** Diz se ancestorId aparece em alguma linha de ascendência de personId. */
export function isAncestor(ancestorId, personId, membersById) {
  const pending = [personId];
  const seen = new Set();
  while (pending.length > 0) {
    const current = membersById.get(pending.pop());
    if (!current || seen.has(current.id)) continue;
    seen.add(current.id);
    for (const parent of current.parents) {
      if (parent.id === ancestorId) return true;
      pending.push(parent.id);
    }
  }
  return false;
}

export function assertCanBeParent(parent, child, type, membersById) {
  if (parent.id === child.id) {
    throw new HttpError(400, 'Uma pessoa não pode ser parente de si mesma.');
  }
  if (child.parents.some((existing) => existing.id === parent.id)) {
    throw new HttpError(409, `${parent.name} já está na lista de pais de ${child.name}.`);
  }
  if (child.parents.filter((existing) => existing.type === type).length >= MAX_PARENTS_PER_TYPE) {
    const label = type === 'adotiva' ? 'adotivos' : 'biológicos';
    throw new HttpError(409, `${child.name} já tem dois pais ${label} cadastrados.`);
  }
  if (isAncestor(child.id, parent.id, membersById)) {
    throw new HttpError(400, `${parent.name} descende de ${child.name}, então não pode ser pai ou mãe.`);
  }
  assertParentIsOlder(parent, child);
}

export function assertCanBePartners(a, b) {
  if (a.id === b.id) {
    throw new HttpError(400, 'Uma pessoa não pode ser parente de si mesma.');
  }
  if (a.partners.includes(b.id)) {
    throw new HttpError(409, `${a.name} e ${b.name} já estão ligados como cônjuges.`);
  }
}

/**
 * Traduz "novo parente de X" para os vínculos que são gravados.
 *
 * Devolve { parentLinks: [{ parentId, childId, type }], partnerLinks: [[idA, idB]] }.
 */
export function planRelation({ person, relative, relation, type = 'biologica', otherParentId, parentIds }) {
  switch (relation) {
    case 'parent':
      return { parentLinks: [{ parentId: relative.id, childId: person.id, type }], partnerLinks: [] };
    case 'partner':
      return { parentLinks: [], partnerLinks: [[person.id, relative.id]] };
    case 'child': {
      const parents = otherParentId ? [person.id, otherParentId] : [person.id];
      return {
        parentLinks: parents.map((parentId) => ({ parentId, childId: relative.id, type })),
        partnerLinks: [],
      };
    }
    case 'sibling': {
      if (person.parents.length === 0) {
        throw new HttpError(400, `Adicione primeiro o pai ou a mãe de ${person.name}: é por eles que os irmãos se ligam.`);
      }
      const shared = parentIds?.length
        ? person.parents.filter((parent) => parentIds.includes(parent.id))
        : person.parents;
      if (shared.length === 0) {
        throw new HttpError(400, `Escolha ao menos um dos pais de ${person.name}.`);
      }
      return {
        parentLinks: shared.map((parent) => ({ parentId: parent.id, childId: relative.id, type: parent.type })),
        partnerLinks: [],
      };
    }
    default:
      throw new HttpError(400, 'Parentesco desconhecido.');
  }
}

/** Valida e aplica um plano em membersById. Devolve os ids das pessoas alteradas. */
export function applyPlan({ parentLinks, partnerLinks }, membersById) {
  const find = (id) => {
    const member = membersById.get(id);
    if (!member) throw new HttpError(404, 'Pessoa não encontrada.');
    return member;
  };
  const changed = new Set();

  for (const { parentId, childId, type } of parentLinks) {
    const parent = find(parentId);
    const child = find(childId);
    assertCanBeParent(parent, child, type, membersById);
    child.parents.push({ id: parentId, type });
    changed.add(childId);
  }
  for (const [idA, idB] of partnerLinks) {
    const a = find(idA);
    const b = find(idB);
    assertCanBePartners(a, b);
    a.partners.push(idB);
    b.partners.push(idA);
    changed.add(idA).add(idB);
  }
  return changed;
}
