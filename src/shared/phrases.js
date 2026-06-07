/**
 * Korean tongue twisters and phrases for pronunciation accuracy testing.
 * Each phrase contains repeated sounds or challenging syllables.
 */

export const PHRASES = [
  '간장 공장 공장장은 강 공장장이고 된장 공장 공장장은 장 공장장이다',
  '저 분은 백 법학박사이고 이 분은 박 법학박사이다',
  '경찰청 철창살은 외철창살이고 검찰청 철창살도 외철창살이다',
  '내가 그린 기린 그림은 잘 그린 기린 그림이고 네가 그린 기린 그림은 못 그린 기린 그림이다',
  '앞집 팥죽은 붉은 팥 팥죽이고 뒷집 콩죽은 검은 콩 콩죽이다',
  '저기 저 뜀틀이 내가 뛸 뜀틀인가 내가 안 뛸 뜀틀인가',
  '한양 양장점 양장장은 서울 양장점 양장장보다 양장을 더 잘한다',
]

/**
 * Returns a random phrase from the PHRASES list.
 * @returns {string} A randomly selected Korean tongue twister phrase
 */
export function getRandomPhrase() {
  return PHRASES[Math.floor(Math.random() * PHRASES.length)]
}
