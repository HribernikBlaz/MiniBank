import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { budgetShape, ensurePeriod } from './schemas.js';

const schema = z.object(budgetShape);
const valid = { groupId: '3f2b8c1e-6a4d-4e0b-9d1a-0c5f7a2b9e11', amount: '300.00', from: '2026-01-01', to: '2026-01-31' };

test('veljaven vhod proračuna', () => {
  assert.equal(schema.safeParse(valid).success, true);
  assert.equal(schema.safeParse({ ...valid, amount: '50' }).success, true);
});

test('neveljavni zneski so zavrnjeni', () => {
  for (const amount of ['0', '0.00', '-5', '10.999', '1e3', '10,50', 'abc', ''])
    assert.equal(schema.safeParse({ ...valid, amount }).success, false, amount);
});

test('neveljavni datumi in ID so zavrnjeni', () => {
  for (const from of ['2026-02-30', '2026-13-01', '1.1.2026', ''])
    assert.equal(schema.safeParse({ ...valid, from }).success, false, from);

  assert.equal(schema.safeParse({ ...valid, groupId: 'ni-uuid' }).success, false);
});

test('konec obdobja ne sme biti pred začetkom', () => {
  assert.throws(() => ensurePeriod('2026-02-01', '2026-01-31'), /Konec obdobja/);
  assert.doesNotThrow(() => ensurePeriod('2026-01-31', '2026-01-31'));
});
