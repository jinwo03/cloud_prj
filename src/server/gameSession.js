import { createPlayer, applyAction, MAX_HP } from '../shared/combat.js';

export class GameSession {
  // sendFn(clientId, message) 으로 각 클라이언트에 전송
  constructor(playerIds, sendFn) {
    this.ids = playerIds;            // [idA, idB]
    this.send = sendFn;
    this.players = {
      [playerIds[0]]: createPlayer(),
      [playerIds[1]]: createPlayer(),
    };
    this.winner = null;
    this.startedAt = Date.now();
  }

  opponentOf(id) {
    return this.ids[0] === id ? this.ids[1] : this.ids[0];
  }

  handleIntent(clientId, intent) {
    if (this.winner) return;
    const actor = this.players[clientId];
    const opponent = this.players[this.opponentOf(clientId)];
    if (!actor || !opponent) return;
    const now = Date.now();
    const result = applyAction(actor, opponent, intent, now);
    if (opponent.hp <= 0) {
      this.winner = clientId;
    }
    this.broadcast(result);
  }

  snapshot() {
    return {
      type: 'state',
      players: {
        [this.ids[0]]: this.players[this.ids[0]],
        [this.ids[1]]: this.players[this.ids[1]],
      },
      winner: this.winner,
    };
  }

  broadcast(lastResult) {
    const snap = this.snapshot();
    snap.lastResult = lastResult;
    for (const id of this.ids) {
      this.send(id, snap);
    }
  }
}
