import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Member } from '../src/models/Member.js';
import { User } from '../src/models/User.js';

const app = createApp();
const ANA = { name: 'Ana', email: 'ana@exemplo.com', password: 'uma-senha-de-teste' };

before(async () => {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Member.init()]);
});
beforeEach(() => Promise.all([User.deleteMany(), Member.deleteMany()]));
after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

/** Cliente já autenticado. */
async function signUp(data = ANA) {
  const { body } = await request(app).post('/api/auth/register').send(data).expect(201);
  return clientFor(body.token);
}
function clientFor(token) {
  const call = (method) => (path, body) =>
    request(app)[method](path).set('Authorization', `Bearer ${token}`).send(body);
  return { get: call('get'), post: call('post'), put: call('put'), patch: call('patch'), delete: call('delete') };
}
async function add(client, name, link, extra = {}) {
  const { body } = await client.post('/api/members', { name, link, ...extra }).expect(201);
  return body.id;
}
const byId = (members, id) => members.find((member) => member.id === id);

describe('contas', () => {
  it('cadastra, entra e identifica a pessoa sem expor a senha', async () => {
    const client = await signUp();
    const me = await client.get('/api/auth/me').expect(200);
    assert.equal(me.body.email, ANA.email);
    assert.ok(!JSON.stringify(me.body).includes('password'));

    await request(app).post('/api/auth/login').send({ email: 'ANA@exemplo.com', password: ANA.password }).expect(200);
    const stored = await User.findOne({ email: ANA.email }).select('+passwordHash');
    assert.notEqual(stored.passwordHash, ANA.password);
  });

  it('dá a mesma resposta para senha errada e e-mail desconhecido', async () => {
    await signUp();
    const wrong = await request(app).post('/api/auth/login').send({ email: ANA.email, password: 'errada' }).expect(401);
    const unknown = await request(app).post('/api/auth/login').send({ email: 'x@exemplo.com', password: 'errada' }).expect(401);
    assert.deepEqual(wrong.body, unknown.body);
  });

  it('recusa e-mail repetido, senha curta e operadores do MongoDB', async () => {
    await signUp();
    await request(app).post('/api/auth/register').send(ANA).expect(409);
    await request(app).post('/api/auth/register').send({ ...ANA, email: 'b@exemplo.com', password: '123' }).expect(400);
    await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
  });

  it('exige um token válido', async () => {
    await request(app).get('/api/members').expect(401);
    await clientFor('abc').get('/api/members').expect(401);
  });

  it('dá a cada visitante uma família própria e temporária', async () => {
    const first = await request(app).post('/api/auth/guest').expect(201);
    const second = await request(app).post('/api/auth/guest').expect(201);
    const [a, b] = [clientFor(first.body.token), clientFor(second.body.token)];
    const { body: members } = await a.get('/api/members').expect(200);
    assert.ok(members.length > 10);
    assert.ok(byId(members, first.body.user.focusMember));

    await a.delete(`/api/members/${members[0].id}`).expect(200);
    assert.equal((await b.get('/api/members')).body.length, members.length);
    assert.equal(await Member.countDocuments({ expiresAt: { $exists: false } }), 0);
  });

  it('exclui a conta e a árvore só com a senha certa', async () => {
    const client = await signUp();
    await add(client, 'Ana');
    await client.delete('/api/auth/me', { password: 'errada' }).expect(403);
    await client.delete('/api/auth/me', { password: ANA.password }).expect(204);
    assert.equal(await Member.countDocuments(), 0);
    await client.get('/api/auth/me').expect(401);
  });
});

describe('árvore', () => {
  it('monta três gerações a partir de uma pessoa', async () => {
    const client = await signUp();
    const ana = await add(client, 'Ana', undefined, { birthDate: '1990-05-10' });
    const mae = await add(client, 'Mãe', { memberId: ana, relation: 'parent' }, { birthDate: '1960' });
    const pai = await add(client, 'Pai', { memberId: ana, relation: 'parent' });
    await add(client, 'Irmão', { memberId: ana, relation: 'sibling' });
    const marido = await add(client, 'Marido', { memberId: ana, relation: 'partner' });
    const filha = await add(client, 'Filha', { memberId: ana, relation: 'child', otherParentId: marido });

    const { body: members } = await client.get('/api/members').expect(200);
    const parentsOf = (id) => byId(members, id).parents.map((parent) => parent.id).sort();
    const irmao = members.find((member) => member.name === 'Irmão');
    assert.deepEqual(parentsOf(ana), [mae, pai].sort());
    assert.deepEqual(parentsOf(irmao.id), [mae, pai].sort());
    assert.deepEqual(parentsOf(filha), [ana, marido].sort());
    assert.deepEqual(byId(members, marido).partners, [ana]);
    assert.equal(byId(members, ana).birthDate, '1990-05-10');
    assert.equal((await client.get('/api/auth/me')).body.focusMember, ana);
  });

  it('não grava nada quando o vínculo é inválido', async () => {
    const client = await signUp();
    const ana = await add(client, 'Ana', undefined, { birthDate: '1990' });
    await client.post('/api/members', { name: 'X', birthDate: '1995', link: { memberId: ana, relation: 'parent' } }).expect(400);
    await client.post('/api/members', { name: 'X', link: { memberId: ana, relation: 'sibling' } }).expect(400);
    assert.equal((await client.get('/api/members')).body.length, 1);
  });

  it('liga e desliga pessoas que já existem', async () => {
    const client = await signUp();
    const ana = await add(client, 'Ana');
    const bia = await add(client, 'Bia');
    await client.post(`/api/members/${ana}/links`, { targetId: bia, relation: 'child', type: 'adotiva' }).expect(201);
    await client.post(`/api/members/${bia}/links`, { targetId: ana, relation: 'child' }).expect(400);
    const { body } = await client.delete(`/api/members/${ana}/links/${bia}`).expect(200);
    assert.deepEqual(byId(body.members, bia).parents, []);
  });

  it('edita validando campos e a coerência com pais e filhos', async () => {
    const client = await signUp();
    const ana = await add(client, 'Ana', undefined, { birthDate: '1990' });
    const mae = await add(client, 'Mãe', { memberId: ana, relation: 'parent' }, { birthDate: '1960' });
    await client.put(`/api/members/${mae}`, { birthDate: '1995' }).expect(400);
    await client.put(`/api/members/${ana}`, { birthDate: '1950' }).expect(400);
    await client.put(`/api/members/${ana}`, { gender: 'xyz' }).expect(400);
    await client.put(`/api/members/${ana}`, { birthDate: '30/02/1990' }).expect(400);
    const { body } = await client.put(`/api/members/${ana}`, { name: 'Ana Maria', owner: mae, partners: [mae] }).expect(200);
    assert.equal(byId(body.members, ana).name, 'Ana Maria');
    assert.deepEqual(byId(body.members, ana).partners, []);
    assert.equal(byId(body.members, ana).birthDate, '1990');
  });

  it('ao excluir alguém, remove também os vínculos', async () => {
    const client = await signUp();
    const ana = await add(client, 'Ana');
    const mae = await add(client, 'Mãe', { memberId: ana, relation: 'parent' });
    const { body } = await client.delete(`/api/members/${mae}`).expect(200);
    assert.deepEqual(byId(body.members, ana).parents, []);
    await client.delete(`/api/members/${mae}`).expect(404);
    await client.delete('/api/members/nao-e-um-id').expect(404);
  });

  it('isola a árvore de cada conta', async () => {
    const ana = await signUp();
    const bia = await signUp({ ...ANA, email: 'bia@exemplo.com' });
    const id = await add(ana, 'Pessoa da Ana');
    const own = await add(bia, 'Pessoa da Bia');
    assert.equal((await bia.get('/api/members')).body.length, 1);
    await bia.put(`/api/members/${id}`, { name: 'x' }).expect(404);
    await bia.delete(`/api/members/${id}`).expect(404);
    await bia.post(`/api/members/${own}/links`, { targetId: id, relation: 'partner' }).expect(404);
    await bia.patch('/api/auth/me', { focusMember: id }).expect(404);
  });
});
