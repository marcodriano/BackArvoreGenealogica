import { Types } from 'mongoose';
import { applyPlan, assertDates, assertParentIsOlder, planRelation } from '../domain/family.js';
import { Member } from '../models/Member.js';
import { HttpError } from '../utils/HttpError.js';

export const MAX_MEMBERS = 500;

/**
 * A árvore inteira de uma conta é pequena (até 500 pessoas), então cada escrita
 * a carrega por completo e valida as regras em memória, sem consultas recursivas.
 */
async function loadFamily(ownerId) {
  const members = await Member.find({ owner: ownerId }).sort({ createdAt: 1, _id: 1 });
  return new Map(members.map((member) => [member.id, member.toPublic()]));
}

function getOrFail(family, id) {
  const member = family.get(id);
  if (!member) throw new HttpError(404, 'Pessoa não encontrada.');
  return member;
}

async function saveLinks(ownerId, family, ids) {
  if (ids.length === 0) return;
  await Member.bulkWrite(
    ids.map((id) => {
      const { parents, partners } = family.get(id);
      return {
        updateOne: {
          filter: { _id: id, owner: ownerId },
          update: { $set: { parents: parents.map((p) => ({ member: p.id, type: p.type })), partners } },
        },
      };
    }),
  );
}

export async function listMembers(user) {
  return [...(await loadFamily(user._id)).values()];
}

/** Cria uma pessoa e, se link vier preenchido, já a liga a alguém da árvore. */
export async function createMember(user, { link, ...data }) {
  assertDates(data);
  const family = await loadFamily(user._id);
  if (family.size >= MAX_MEMBERS) {
    throw new HttpError(409, `Cada árvore pode ter até ${MAX_MEMBERS} pessoas.`);
  }

  const id = new Types.ObjectId().toString();
  const relative = { ...data, id, parents: [], partners: [] };
  family.set(id, relative);

  let changed = [];
  if (link) {
    const person = getOrFail(family, link.memberId);
    // Tudo é validado em memória antes de qualquer gravação.
    changed = [...applyPlan(planRelation({ ...link, person, relative }), family)];
  }

  await Member.create({
    ...data,
    _id: id,
    owner: user._id,
    expiresAt: user.expiresAt,
    parents: relative.parents.map((parent) => ({ member: parent.id, type: parent.type })),
    partners: relative.partners,
  });
  await saveLinks(user._id, family, changed.filter((changedId) => changedId !== id));

  if (family.size === 1) {
    user.focusMember = id;
    await user.save();
  }
  return { id, members: await listMembers(user) };
}

export async function updateMember(user, id, data) {
  const family = await loadFamily(user._id);
  const updated = { ...getOrFail(family, id), ...data };

  assertDates(updated);
  updated.parents.forEach((parent) => {
    if (family.has(parent.id)) assertParentIsOlder(family.get(parent.id), updated);
  });
  for (const other of family.values()) {
    if (other.parents.some((parent) => parent.id === id)) assertParentIsOlder(updated, other);
  }

  await Member.updateOne({ _id: id, owner: user._id }, { $set: data }, { runValidators: true });
  return { id, members: await listMembers(user) };
}

/** Liga duas pessoas que já estão na árvore. */
export async function linkMembers(user, id, { targetId, ...link }) {
  const family = await loadFamily(user._id);
  const person = getOrFail(family, id);
  const relative = getOrFail(family, targetId);
  const changed = applyPlan(planRelation({ ...link, person, relative }), family);
  await saveLinks(user._id, family, [...changed]);
  return { id, members: await listMembers(user) };
}

/** Desfaz o vínculo direto (pais, filhos ou cônjuges) entre duas pessoas. */
export async function unlinkMembers(user, id, targetId) {
  const family = await loadFamily(user._id);
  const pair = [getOrFail(family, id), getOrFail(family, targetId)];
  for (const [person, other] of [pair, [...pair].reverse()]) {
    person.parents = person.parents.filter((parent) => parent.id !== other.id);
    person.partners = person.partners.filter((partnerId) => partnerId !== other.id);
  }
  await saveLinks(user._id, family, [id, targetId]);
  return { id, members: await listMembers(user) };
}

export async function deleteMember(user, id) {
  const { deletedCount } = await Member.deleteOne({ _id: id, owner: user._id });
  if (deletedCount === 0) throw new HttpError(404, 'Pessoa não encontrada.');

  await Member.updateMany({ owner: user._id }, { $pull: { parents: { member: id }, partners: id } });
  if (user.focusMember?.toString() === id) {
    user.focusMember = null;
    await user.save();
  }
  return { id, members: await listMembers(user) };
}

export async function setFocus(user, id) {
  if (!(await Member.exists({ _id: id, owner: user._id }))) {
    throw new HttpError(404, 'Pessoa não encontrada.');
  }
  user.focusMember = id;
  await user.save();
  return user;
}
