import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack, canAct, applyAction, createPlayer } from '../src/shared/combat.js';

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

test('공격이 명중하면 상대 HP 감소', () => {
  const attacker = createPlayer(); const defender = createPlayer();
  const result = applyAction(attacker, defender, { kind: 'attack', height: 'high' }, 1000);
  assert.equal(result.outcome, 'hit'); assert.equal(defender.hp, 90);
});
test('같은 높이 방어 중이면 HP 유지', () => {
  const attacker = createPlayer(); const defender = createPlayer();
  defender.currentAction = { kind: 'defend', height: 'high', endsAt: 2000 };
  const result = applyAction(attacker, defender, { kind: 'attack', height: 'high' }, 1000);
  assert.equal(result.outcome, 'blocked'); assert.equal(defender.hp, 100);
});
test('공격 후 쿨다운이 설정됨', () => {
  const attacker = createPlayer(); const defender = createPlayer();
  applyAction(attacker, defender, { kind: 'attack', height: 'high' }, 1000);
  assert.equal(attacker.cooldowns.attack, 1000 + 800);
});
test('쿨다운 중 동작은 거부됨', () => {
  const attacker = createPlayer(); attacker.cooldowns.attack = 1500;
  const defender = createPlayer();
  const result = applyAction(attacker, defender, { kind: 'attack', height: 'high' }, 1000);
  assert.equal(result.outcome, 'rejected'); assert.equal(defender.hp, 100);
});
test('방어는 currentAction만 설정하고 HP 변화 없음', () => {
  const player = createPlayer(); const opponent = createPlayer();
  const result = applyAction(player, opponent, { kind: 'defend', height: 'low' }, 1000);
  assert.equal(result.outcome, 'defending');
  assert.equal(player.currentAction.kind, 'defend');
  assert.equal(player.currentAction.endsAt, 1000 + 600);
});
test('알 수 없는 kind는 거부됨', () => {
  const a = createPlayer(); const b = createPlayer();
  const result = applyAction(a, b, { kind: 'heal', height: 'high' }, 1000);
  assert.equal(result.outcome, 'rejected');
  assert.equal(a.currentAction, null);
});
test('알 수 없는 height는 거부됨', () => {
  const a = createPlayer(); const b = createPlayer();
  const result = applyAction(a, b, { kind: 'attack', height: 'sideways' }, 1000);
  assert.equal(result.outcome, 'rejected');
  assert.equal(a.currentAction, null);
});
test('createPlayer는 초기 상태를 반환', () => {
  assert.deepEqual(createPlayer(), { hp: 100, currentAction: null, cooldowns: {} });
});
test('intent가 없으면(undefined) 크래시 없이 거부됨', () => {
  const a = createPlayer(); const b = createPlayer();
  const result = applyAction(a, b, undefined, 1000);
  assert.equal(result.outcome, 'rejected');
  assert.equal(a.currentAction, null);
});
