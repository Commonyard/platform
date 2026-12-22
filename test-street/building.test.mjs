import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBuilding, checkScope } from './lib/building.mjs';

const good = {
  lot: 3, author: 'Nadia', floors: 4, wall: '#efe6d5', shutters: '#5d7f6b', door: '#7a3b2e',
  roof: 'gable', balconies: false, shop: { name: 'Café', color: '#1f4d3a' },
};
const check = (change = {}, name = 'lot-03.json') => checkBuilding(name, JSON.stringify({ ...good, ...change }));

test('accepts a valid building', () => {
  assert.deepEqual(check(), []);
  assert.deepEqual(check({ shop: null }), []);
});

test('refuses wrong values', () => {
  for (const change of [
    { lot: 13 }, { floors: 40 }, { floors: '4' }, { wall: 'red' }, { roof: 'dome' }, { balconies: 1 },
    { author: '' }, { author: 'x'.repeat(41) }, { author: '<img src=x>' }, { shop: { name: 'A' } },
    { shop: 'Café' }, { script: 'alert(1)' },
  ]) assert.notDeepEqual(check(change), [], JSON.stringify(change));
});

test('refuses a wrong file name, broken JSON and huge files', () => {
  assert.notDeepEqual(check({}, 'lot-04.json'), []);
  assert.notDeepEqual(checkBuilding('lot-03.json', '{'), []);
  assert.notDeepEqual(checkBuilding('lot-03.json', 'null'), []);
  assert.notDeepEqual(checkBuilding('lot-03.json', ' '.repeat(2001)), []);
});

test('a building pull request adds one file and nothing else', () => {
  const lot = { status: 'A', path: 'test-street/buildings/lot-03.json' };
  assert.deepEqual(checkScope([lot]), []);
  assert.deepEqual(checkScope([{ status: 'M', path: 'README.md' }]), []);
  assert.notDeepEqual(checkScope([lot, { status: 'M', path: 'test-street/check.mjs' }]), []);
  assert.notDeepEqual(checkScope([{ ...lot, status: 'M' }]), []);
  assert.notDeepEqual(checkScope([{ ...lot, status: 'D' }]), []);
});
