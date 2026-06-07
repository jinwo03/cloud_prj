import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { scoreSimilarity, computeDamage, createPlayer } from '../src/shared/pronunciation.js'

describe('scoreSimilarity', () => {
  it('완전 일치 시 100 반환', () => {
    assert.equal(scoreSimilarity('간장공장공장장', '간장공장공장장'), 100)
  })
  it('공백 무시하고 비교', () => {
    assert.equal(scoreSimilarity('간장 공장 공장장', '간장공장공장장'), 100)
  })
  it('빈 결과 시 0 반환', () => {
    assert.equal(scoreSimilarity('간장공장', ''), 0)
  })
  it('부분 일치 시 0 초과 100 미만 반환', () => {
    const s = scoreSimilarity('간장공장', '간장')
    assert.ok(s > 0 && s < 100)
  })
  it('빈 target 시 100 반환', () => {
    assert.equal(scoreSimilarity('', 'anything'), 100)
  })
})

describe('computeDamage', () => {
  it('100점 → 20 데미지', () => {
    assert.equal(computeDamage(100), 20)
  })
  it('0점 → 0 데미지', () => {
    assert.equal(computeDamage(0), 0)
  })
  it('85점 → 17 데미지', () => {
    assert.equal(computeDamage(85), 17)
  })
})

describe('createPlayer', () => {
  it('hp 100으로 초기화', () => {
    assert.equal(createPlayer().hp, 100)
  })
})
