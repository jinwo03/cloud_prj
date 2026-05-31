export const KINDS = ['attack', 'defend'];
export const HEIGHTS = ['high', 'mid', 'low'];
export const MAX_HP = 100;
export const ATTACK_DAMAGE = 10;
export const ACTIVE_MS = { attack: 400, defend: 600 };
export const COOLDOWN_MS = { attack: 800, defend: 1000 };

export function isActive(action, now) {
  return action != null && now < action.endsAt;
}

export function resolveAttack(attackHeight, defenderAction, now) {
  if (!isActive(defenderAction, now)) return 'hit';
  if (defenderAction.kind !== 'defend') return 'hit';
  return defenderAction.height === attackHeight ? 'blocked' : 'hit';
}

export function canAct(player, kind, now) {
  const readyAt = player.cooldowns?.[kind] ?? 0;
  return now >= readyAt;
}

export function createPlayer() {
  return { hp: MAX_HP, currentAction: null, cooldowns: {} };
}

// 주의: actor와 opponent 객체를 in-place로 변경한다 (HP, currentAction, cooldowns).
// 권위 서버(GameSession)가 단일 상태 객체를 직접 갱신하도록 의도된 설계.
export function applyAction(actor, opponent, intent, now) {
  if (!intent || !KINDS.includes(intent.kind) || !HEIGHTS.includes(intent.height)) {
    return { outcome: 'rejected', damage: 0 };
  }
  if (!canAct(actor, intent.kind, now)) {
    return { outcome: 'rejected', damage: 0 };
  }
  const active = { kind: intent.kind, height: intent.height, endsAt: now + ACTIVE_MS[intent.kind] };
  actor.currentAction = active;
  actor.cooldowns[intent.kind] = now + COOLDOWN_MS[intent.kind];
  if (intent.kind === 'defend') {
    return { outcome: 'defending', damage: 0 };
  }
  const hit = resolveAttack(intent.height, opponent.currentAction, now);
  if (hit === 'hit') {
    opponent.hp = Math.max(0, opponent.hp - ATTACK_DAMAGE);
    return { outcome: 'hit', damage: ATTACK_DAMAGE };
  }
  return { outcome: 'blocked', damage: 0 };
}
