import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findStat, pickTheme } from '../src/theme.js';

test('pickTheme matches topic keywords', () => {
  assert.equal(pickTheme({ topic: 'Bosch share price', title: 'Why Bosch stock jumped', text: [] }), 'finance');
  assert.equal(pickTheme({ topic: 'Vrinda Dinesh 5 sixes against England A', title: '5 sixes in one over', text: ['cricket'] }), 'sports');
  assert.equal(pickTheme({ topic: 'Kuno National Park cheetah adoption', title: 'Adopt a cheetah', text: [] }), 'nature');
  assert.equal(pickTheme({ topic: 'ISRO Gaganyaan test', title: 'India in space', text: [] }), 'space');
  assert.equal(pickTheme({ topic: 'Pau Cubarsi', title: 'Who is he?', text: ['a young defender'] }), 'general');
});

test('findStat pulls a number with its unit and context', () => {
  assert.deepEqual(findStat('The shares rose 12.5% in a single day.'), { prefix: '', value: 12.5, decimals: 1, suffix: '%', label: 'in a single day', count: true });
  assert.equal(findStat('She hit 5 sixes in one over')?.suffix, ' SIXES');
  assert.equal(findStat('It costs ₹1,500 to adopt one')?.value, 1500);
  assert.equal(findStat('It started in 1952.')?.count, false);
  assert.equal(findStat('Here are 3 reasons why'), null);
  assert.equal(findStat('No numbers here'), null);
});
