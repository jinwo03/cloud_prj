import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntent } from '../src/shared/keywords.js';

test('상단 공격 인식', () => {
  assert.deepEqual(parseIntent('상단 공격'), { kind: 'attack', height: 'high' });
});
test('동의어: 머리 때려 → 상단 공격', () => {
  assert.deepEqual(parseIntent('머리 때려'), { kind: 'attack', height: 'high' });
});
test('막아 + 아래 → 하단 방어', () => {
  assert.deepEqual(parseIntent('아래 막아'), { kind: 'defend', height: 'low' });
});
test('높이 없으면 중단 기본값', () => {
  assert.deepEqual(parseIntent('공격'), { kind: 'attack', height: 'mid' });
});
test('종류 못 찾으면 null', () => {
  assert.equal(parseIntent('안녕하세요'), null);
});
