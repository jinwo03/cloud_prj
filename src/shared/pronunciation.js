export const MAX_HP = 100

export function createPlayer() {
  return { hp: MAX_HP }
}

function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0)
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1]
      else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

export function scoreSimilarity(target, result) {
  const t = (target ?? '').normalize('NFC').replace(/\s+/g, '').trim()
  const r = (result ?? '').normalize('NFC').replace(/\s+/g, '').trim()
  if (t.length === 0) return 100
  const dist = levenshtein(t, r)
  return Math.round((1 - dist / Math.max(t.length, r.length)) * 100)
}

export function computeDamage(score) {
  return Math.max(0, Math.round(score * 0.2))
}
