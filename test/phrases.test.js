import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getRandomPhrase, PHRASES } from '../src/shared/phrases.js'

test('PHRASES - 5개 이상 문장 포함', () => {
  assert.ok(PHRASES.length >= 5)
})

test('PHRASES - 각 문장은 빈 문자열이 아님', () => {
  PHRASES.forEach(p => assert.ok(p.length > 0))
})

test('getRandomPhrase - PHRASES 목록에 있는 문장 반환', () => {
  const phrase = getRandomPhrase()
  assert.ok(PHRASES.includes(phrase))
})

test('getRandomPhrase - 여러 번 호출 시 다양한 결과 반환', () => {
  const results = new Set(Array.from({ length: 30 }, () => getRandomPhrase()))
  assert.ok(results.size > 1)
})
