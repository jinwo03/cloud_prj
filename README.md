# 음성 전투 게임

웹에서 두 사람이 서로 다른 기기로 접속해, 버튼 또는 음성 명령으로 높이 기반(상/중/하단) 실시간 1:1 전투를 하는 게임.

## 로컬 실행

1. `npm install`
2. `npm start`
3. 브라우저에서 http://localhost:3000

두 개의 브라우저 탭(또는 두 기기)에서 열어 한쪽은 "방 만들기", 다른 쪽은 코드 입력 후 "참가".

## 테스트

```
npm test
```

전투 판정(`combat.js`), 방 매칭(`roomManager.js`), 키워드 매칭(`keywords.js`) 단위 테스트와 두 클라이언트 동기화 통합 테스트가 실행됩니다.

## 네이버 클라우드 배포

1. 서버 인스턴스에 Node.js 18+ 설치
2. 코드 업로드 후 `npm install --production`
3. 방화벽에서 사용 포트 개방
4. **HTTPS 필수** (마이크 권한용): Nginx 리버스 프록시 + Let's Encrypt 인증서
   - Nginx가 443에서 받아 ws/wss를 3000 포트로 프록시
   - `getUserMedia`는 보안 컨텍스트(HTTPS 또는 localhost)에서만 동작
5. 음성 기능: `.env.example`을 참고해 `.env`에 CLOVA STT 키 설정
6. `PORT=3000 npm start` (pm2 등으로 데몬화 권장)

## 사용법

1. 한 명이 "방 만들기" → 4자리 코드 공유
2. 다른 기기에서 코드 입력 후 "참가"
3. 버튼으로 상/중/하단 공격·방어, 또는 🎤 버튼을 누른 채 명령을 말하기
   - 예: "상단 공격", "아래 막아", "머리 때려"
4. 방어는 같은 높이의 공격만 막습니다 — 높이를 읽는 심리전
5. 상대 HP를 0으로 만들면 승리

## 구조

```
src/shared/combat.js     전투 판정 순수 함수 (서버·테스트 공유)
src/shared/keywords.js   음성 텍스트 → 동작 매칭 (순수 함수)
src/server/server.js     HTTP + WebSocket 서버
src/server/roomManager.js 방 매칭
src/server/gameSession.js 권위 게임 상태
src/server/clova.js      CLOVA STT 호출 래퍼
public/                  클라이언트 (HTML/CSS/JS)
test/                    단위 + 통합 테스트
```
