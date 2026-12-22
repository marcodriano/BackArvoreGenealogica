import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyPlan, assertDates, isAncestor, isBefore, isPartialDate, planRelation } from '../src/domain/family.js';

const person = (id, extra = {}) => ({ id, name: id, birthDate: null, parents: [], partners: [], ...extra });
const family = (...people) => new Map(people.map((p) => [p.id, p]));

describe('datas parciais', () => {
  it('aceita ano, ano e mês, e data completa', () => {
    for (const date of ['1932', '1932-05', '1932-05-10', '2024-02-29']) assert.ok(isPartialDate(date), date);
  });

  it('recusa datas inexistentes ou em outro formato', () => {
    for (const date of ['32', '0099', '1932-13', '2023-02-29', '10/05/1932', '1932-5-1']) {
      assert.ok(!isPartialDate(date), date);
    }
  });

  it('compara só a precisão em comum', () => {
    assert.ok(isBefore('1932', '1933-01-01'));
    assert.ok(!isBefore('1932', '1932-05-10'));
  });

  it('recusa falecimento antes do nascimento e datas futuras', () => {
    assert.throws(() => assertDates({ birthDate: '1950', deathDate: '1949' }), /anterior ao nascimento/);
    assert.throws(() => assertDates({ birthDate: '2030' }, '2026-01-01'), /futuro/);
    assert.doesNotThrow(() => assertDates({ birthDate: '2026' }, '2026-01-01'));
  });
});

describe('vínculos', () => {
  it('encontra ancestrais em qualquer distância', () => {
    const members = family(
      person('avo'),
      person('mae', { parents: [{ id: 'avo', type: 'biologica' }] }),
      person('filha', { parents: [{ id: 'mae', type: 'biologica' }] }),
    );
    assert.ok(isAncestor('avo', 'filha', members));
    assert.ok(!isAncestor('filha', 'avo', members));
  });

  it('impede que alguém seja ancestral de si mesmo', () => {
    const avo = person('avo');
    const mae = person('mae', { parents: [{ id: 'avo', type: 'biologica' }] });
    const members = family(avo, mae);
    const plan = planRelation({ person: avo, relative: mae, relation: 'parent' });
    assert.throws(() => applyPlan(plan, members), /descende de/);
  });

  it('limita a dois pais por tipo, mas aceita pais biológicos e adotivos juntos', () => {
    const child = person('filho', { parents: [{ id: 'a', type: 'biologica' }, { id: 'b', type: 'biologica' }] });
    const members = family(child, person('a'), person('b'), person('c'));
    const plan = (type) => planRelation({ person: child, relative: members.get('c'), relation: 'parent', type });
    assert.throws(() => applyPlan(plan('biologica'), members), /já tem dois pais biológicos/);
    applyPlan(plan('adotiva'), members);
    assert.equal(child.parents.length, 3);
  });

  it('exige que pais tenham nascido antes dos filhos', () => {
    const members = family(person('filho', { birthDate: '1980' }), person('pai', { birthDate: '1985-01-01' }));
    const plan = planRelation({ person: members.get('filho'), relative: members.get('pai'), relation: 'parent' });
    assert.throws(() => applyPlan(plan, members), /nascido antes/);
  });

  it('liga irmãos pelos pais, com opção de meio-irmão', () => {
    const maria = person('maria', { parents: [{ id: 'pai', type: 'biologica' }, { id: 'mae', type: 'biologica' }] });
    const full = planRelation({ person: maria, relative: person('x'), relation: 'sibling' });
    const half = planRelation({ person: maria, relative: person('x'), relation: 'sibling', parentIds: ['pai'] });
    assert.deepEqual(full.parentLinks.map((link) => link.parentId), ['pai', 'mae']);
    assert.deepEqual(half.parentLinks.map((link) => link.parentId), ['pai']);
    assert.throws(
      () => planRelation({ person: person('y'), relative: person('x'), relation: 'sibling' }),
      /Adicione primeiro/,
    );
  });

  it('grava o casamento nos dois lados', () => {
    const members = family(person('a'), person('b'));
    const plan = planRelation({ person: members.get('a'), relative: members.get('b'), relation: 'partner' });
    applyPlan(plan, members);
    assert.deepEqual([members.get('a').partners, members.get('b').partners], [['b'], ['a']]);
    assert.throws(() => applyPlan(plan, members), /já estão ligados/);
  });
});
