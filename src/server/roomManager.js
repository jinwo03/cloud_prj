const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genCode() {
  let s = '';
  for (let i = 0; i < 4; i++) {
    s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return s;
}

export class RoomManager {
  constructor() {
    this.rooms = new Map(); // code -> { players: string[] }
  }
  createRoom(clientId) {
    let code = genCode();
    while (this.rooms.has(code)) code = genCode();
    this.rooms.set(code, { players: [clientId] });
    return { code };
  }
  joinRoom(code, clientId) {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, reason: 'not_found' };
    if (room.players.length >= 2) return { ok: false, reason: 'full' };
    room.players.push(clientId);
    return { ok: true, players: [...room.players] };
  }
  getRoom(code) { return this.rooms.get(code); }
  removeRoom(code) { this.rooms.delete(code); }
}
