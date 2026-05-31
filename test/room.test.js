import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../src/server/roomManager.js';

test('방 생성 시 코드 반환', () => {
  const rm = new RoomManager();
  const { code } = rm.createRoom('clientA');
  assert.equal(typeof code, 'string');
  assert.equal(code.length, 4);
});
test('두 번째 참가자가 같은 방에 입장', () => {
  const rm = new RoomManager();
  const { code } = rm.createRoom('clientA');
  const result = rm.joinRoom(code, 'clientB');
  assert.equal(result.ok, true);
  assert.deepEqual(result.players, ['clientA', 'clientB']);
});
test('가득 찬 방은 입장 거부', () => {
  const rm = new RoomManager();
  const { code } = rm.createRoom('clientA');
  rm.joinRoom(code, 'clientB');
  const result = rm.joinRoom(code, 'clientC');
  assert.equal(result.ok, false);
});
test('없는 방 코드는 입장 거부', () => {
  const rm = new RoomManager();
  const result = rm.joinRoom('ZZZZ', 'clientB');
  assert.equal(result.ok, false);
});
