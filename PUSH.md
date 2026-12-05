# 푸시 알림 설정 메모

웹(아이폰 홈 화면 앱·갤럭시·PC)에서 알림을 받아요. 안드로이드 앱(APK)은 웹뷰라서 지원하지 않아요.

## 구조
- 앱: `www/sw.js`(서비스 워커), `www/js/push.js`(알림 켜기/끄기), `www/js/push-config.js`(키), 설정 화면의 "알림" 카드
- 데이터: `game2048_push/{uid}` = `{ tk: [기기 주소], duel: bool, daily: bool, tn: bool, an: bool, at }` (내 문서만 쓸 수 있어요. 관리자는 누가 받을 수 있는지 보려고 읽어요)
- 서버: `functions/` (Cloud Functions 2세대(Node 22), 코드베이스 이름 `game2048`)
  - `g2048DuelPush`: 듀얼 신청·수락·거절·한쪽 완료·결과 알림
  - `g2048TourneyPush`: 토너먼트 모집 시작(알림 켠 모두에게)·대진 나옴·내 차례(경기 상대가 정해짐) 알림. 마감 시간이 지나서 정해지는 경우는 알리지 않아요(문서가 안 바뀌어서 서버가 몰라요)
  - `g2048DailyPush`: 매일 오후 8시(한국) 오늘 한 판도 안 한 사람에게 복귀 알림
  - `g2048AdminPush`: 관리자 화면 '알림 보내기'(그리고 업데이트 소식 게시 때 '알림도 보내기')가 `game2048_sends/{id}` 를 만들면 전원 또는 고른 친구에게 보내고 결과를 그 문서에 적어요. 친구가 '소식·공지 알림'(an)을 끄면 안 가요
  - `g2048PushDedupe`: 같은 기기 주소가 두 계정에 남으면 예전 계정 쪽을 정리

## 한 번만 하면 되는 설정
1. Firebase 콘솔 > 프로젝트 설정 > 클라우드 메시징 > 웹 구성 > "웹 푸시 인증서" 에서 키 쌍을 만들고, 그 값을 `www/js/push-config.js` 의 `vapidKey` 에 넣어요. 같은 화면(또는 일반 탭)의 발신자 ID(프로젝트 번호)는 `senderId` 에 넣어요 (firebase-config.js 에 messagingSenderId 가 이미 있으면 생략).
2. Firestore 규칙에 `game2048_push` 블록을 추가하고 게시해요.
3. `functions/index.js` 맨 위의 `REGION` 을 Firestore 데이터베이스 위치에 맞춰요 (서울이면 asia-northeast3).
4. 터미널에서:
   ```
   npm install -g firebase-tools
   firebase login
   firebase use --add          # 이 프로젝트 선택
   cd functions && npm install && cd ..
   firebase deploy --only functions:game2048
   ```
   (처음엔 API 사용 설정 질문이 나와요. 모두 yes. 결제(Blaze)가 켜져 있어야 해요.)
5. 앱 변경을 push 해서 사이트에 반영해요.

## 시험
- `cd functions && npm test` : 알림 내용 만드는 규칙 시험
