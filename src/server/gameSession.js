import { scoreSimilarity, computeDamage, createPlayer } from '../shared/pronunciation.js'
import { getRandomPhrase } from '../shared/phrases.js'

const ROUND_MS = 10_000
const RESULT_MS = 2_000

export class GameSession {
  constructor(playerIds, sendFn) {
    this.ids = playerIds
    this.send = sendFn
    this.state = {
      phase: 'waiting',
      phrase: '',
      deadline: 0,
      submissions: {},
      players: Object.fromEntries(playerIds.map(id => [id, createPlayer()])),
      winner: null,
      lastRound: null,
    }
    this.roundTimer = null
    this.resultTimer = null
  }

  opponentOf(id) {
    return this.ids[0] === id ? this.ids[1] : this.ids[0]
  }

  start() {
    this._startRound()
  }

  submitVoice(clientId, text) {
    if (this.state.phase !== 'round') return 0
    if (this.state.submissions[clientId]) return this.state.submissions[clientId].score
    const score = scoreSimilarity(this.state.phrase, text)
    const damage = computeDamage(score)
    this.state.submissions[clientId] = { text, score }
    this._broadcastSnapshot()
    this._checkRoundEnd()
    return score
  }

  _startRound() {
    clearTimeout(this.roundTimer)
    this.state.phrase = getRandomPhrase()
    this.state.deadline = Date.now() + ROUND_MS
    this.state.submissions = {}
    this.state.phase = 'round'
    this._broadcastSnapshot()
    this.roundTimer = setTimeout(() => this._endRound(), ROUND_MS)
  }

  _checkRoundEnd() {
    const allSubmitted = this.ids.every(id => id in this.state.submissions)
    if (allSubmitted) {
      clearTimeout(this.roundTimer)
      this._endRound()
    }
  }

  _endRound() {
    const [idA, idB] = this.ids
    const scoreA = this.state.submissions[idA]?.score ?? 0
    const scoreB = this.state.submissions[idB]?.score ?? 0
    const dmgA = computeDamage(scoreA)
    const dmgB = computeDamage(scoreB)

    if (scoreA > scoreB) {
      this.state.players[idB].hp = Math.max(0, this.state.players[idB].hp - dmgA)
    } else if (scoreB > scoreA) {
      this.state.players[idA].hp = Math.max(0, this.state.players[idA].hp - dmgB)
    }

    this.state.lastRound = {
      phrase: this.state.phrase,
      tied: scoreA === scoreB,
      results: {
        [idA]: {
          text: this.state.submissions[idA]?.text ?? '',
          score: scoreA,
          damage: scoreA > scoreB ? dmgA : 0,
        },
        [idB]: {
          text: this.state.submissions[idB]?.text ?? '',
          score: scoreB,
          damage: scoreB > scoreA ? dmgB : 0,
        },
      },
    }

    const dead = this.ids.find(id => this.state.players[id].hp <= 0)
    if (dead) {
      this.state.winner = this.ids.find(id => id !== dead)
      this.state.phase = 'ended'
      this._broadcastSnapshot()
      return
    }

    this._broadcastSnapshot()
    this.resultTimer = setTimeout(() => this._startRound(), RESULT_MS)
  }

  destroy() {
    clearTimeout(this.roundTimer)
    clearTimeout(this.resultTimer)
  }

  _broadcastSnapshot() {
    const snap = this._snapshot()
    for (const id of this.ids) this.send(id, snap)
  }

  _snapshot() {
    const { phase, phrase, deadline, players, winner, lastRound, submissions } = this.state
    return {
      type: 'state',
      phase,
      phrase,
      deadline,
      players: Object.fromEntries(
        Object.entries(players).map(([id, p]) => [id, {
          hp: p.hp,
          submitted: id in submissions,
        }])
      ),
      winner,
      lastRound,
    }
  }
}
