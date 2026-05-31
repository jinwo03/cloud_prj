import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack, canAct } from '../src/shared/combat.js';

test('방어 안 하면 공격 명중', () => {
  assert.equal(resolveAttack('high', null, 1000), 'hit');
});
test('같은 높이 방어면 막힘', () => {
  const defend = { kind: 'defend', height: 'high', endsAt: 2000 };
  assert.equal(resolveAttack('high', defend, 1000), 'blocked');
});
test('다른 높이 방어면 명중 (헛다리)', () => {
  const defend = { kind: 'defend', height: 'low', endsAt: 2000 };
  assert.equal(resolveAttack('high', defend, 1000), 'hit');
});
test('방어가 이미 끝났으면 명중', () => {
  const defend = { kind: 'defend', height: 'high', endsAt: 500 };
  assert.equal(resolveAttack('high', defend, 1000), 'hit');
});
test('상대가 공격 상태면 (방어 아님) 명중', () => {
  const atk = { kind: 'attack', height: 'high', endsAt: 2000 };
  assert.equal(resolveAttack('high', atk, 1000), 'hit');
});

test('쿨다운 기록이 없으면 행동 가능', () => {
  assert.equal(canAct({ cooldowns: {} }, 'attack', 1000), true);
});
test('쿨다운 중이면 행동 불가', () => {
  assert.equal(canAct({ cooldowns: { attack: 1500 } }, 'attack', 1000), false);
});
test('쿨다운이 지났으면 행동 가능', () => {
  assert.equal(canAct({ cooldowns: { attack: 900 } }, 'attack', 1000), true);
});
