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
