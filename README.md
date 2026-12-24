# 2048 (12귀월)

친구 몇 명이서 같이 하는 2048 게임이에요. 혼자 하는 퍼즐에 더해 **듀얼(1:1 대결) · 토너먼트 · 이벤트(베팅·투표) · 꾸미기 상점 · 푸시 알림**이 들어 있어요.
웹(GitHub Pages)으로 열어서 아이폰은 홈 화면 앱처럼, 갤럭시·PC는 브라우저로 쓰고, 안드로이드는 같은 화면을 Capacitor 앱(APK)으로도 만들 수 있어요.

> 지금까지 정한 구조·결정은 [docs/개발노트.md](docs/개발노트.md) 에 기능별로 모아 뒀어요.

> 타일 그림은 팬아트예요. 스토어 등 공개 배포 전에는 직접 만든 그림으로 바꾸는 걸 권해요.

## 주요 기능
| 영역 | 내용 |
|---|---|
| 게임 | 4x4 2048, 조커 카드(지우기·섞기·되돌리기·업그레이드), 타일 테마, 최고 기록·판 수 저장 |
| 로그인·프로필 | Firebase 이메일 로그인, 닉네임·프로필 사진(직접 올리기 포함)·프레임·칭호·카드 배경·이름 꾸미기·상태 메시지 |
| 골드·상점 | 일일 미션·연속 출석·주간 순위로 골드를 모아 사진/프레임/배경/이름/칭호/타일 테마/카드 테두리를 사요 |
| 듀얼 | 같은 시드로 1:1 대결, 시즌제 레이팅(Elo), 결과 연출 |
| 토너먼트 | 사람 6명 + 토너먼트봇 2명(10,000점을 넘어야 승리), 라운드당 24시간, 사회자 중계와 관중석, 우승 전용 테두리 |
| 이벤트 | 편 고르기·골드 걸기 베팅, 투표, 선물, 공지, 알림 (내용은 `www/events/*.json`) |
| 알림 | 웹 푸시(FCM): 듀얼 신청·결과, 매일 저녁 복귀 알림 (안드로이드 APK 웹뷰는 미지원) |

## 폴더
```
www/                  앱 전체 (이 폴더가 그대로 웹에 배포되고, APK 안에도 들어가요)
  index.html          화면 전부 (해시 라우터로 전환: #home #game #duel #tourney …)
  js/app.js           화면 그리기·라우팅
  js/game.js          2048 로직         js/gold.js 골드·상점·테두리
  js/duel.js          듀얼             js/tourney.js 토너먼트   js/tnhost.js 사회자
  js/cloud.js·auth.js Firebase 연동     js/shopdata.js 상점 물건 목록 (상점 관리 프로그램이 고쳐요)
  css/                app.css(전체 스타일) theme.css game.css
  events/             이벤트·투표·선물·공지·알림 JSON  (자세한 설명: events/README.md)
  images/ audio/ fonts/ vendor/   그림·배경음악·폰트·Firebase SDK
  sw.js               서비스 워커(푸시, 파일 저장)
functions/            Cloud Functions(Node 22): 푸시 알림 서버
android/              Capacitor 안드로이드 프로젝트
tools/shop-admin/     상점 관리 프로그램과 꾸미기 묶음 추가 스크립트
.github/workflows/    pages.yml(웹 배포) · build-apk.yml(APK 빌드)
```
빌드 도구 없이 순수 JavaScript라서 `www/`를 고치고 push 하면 그대로 반영돼요.

## 자주 쓰는 명령
```
npm install            # 처음 한 번
npm run sync           # www 를 안드로이드 프로젝트에 복사 (cap sync android)
npm run open           # Android Studio 열기
npm run admin          # 상점 관리 프로그램 (http://localhost:5050)
cd functions && npm test   # 알림 서버 로직 테스트
```
웹을 내 컴퓨터에서 보려면 `www/` 에서 `python -m http.server 8000` 처럼 아무 정적 서버를 열면 돼요.

## 배포
- **웹**: `main` 에 push 하면 `www/` 가 GitHub Pages 로 자동 배포돼요.
- **APK**: Actions 의 "Build APK" 를 실행하거나 로컬에서 빌드해요. → [BUILD.md](BUILD.md)
- **서버 함수**: `firebase deploy --only functions:game2048` → [PUSH.md](PUSH.md)

## Firebase
프로젝트 `couple-card-62196` (Authentication + Firestore + Cloud Functions + 클라우드 메시징).
컬렉션과 필드 설명, 보안 규칙 넣는 법은 [FIREBASE.md](FIREBASE.md), 푸시 알림 설정은 [PUSH.md](PUSH.md) 에 있어요.
보안 규칙을 바꾸면 규칙 전체를 콘솔에 붙여 넣고 **게시**해야 적용돼요. 새 기능이 "저장이 거부됐어요"로 실패하면 규칙이 최신인지 먼저 확인하세요.

## 상점에 물건 추가하기
`tools/shop-admin` 의 상점 관리 프로그램(시트 이미지를 자동으로 잘라 올려요)이나 `add-style-pack-N.js` 스크립트로 `www/js/shopdata.js` 를 고쳐요. 새 꾸미기는 CSS 클래스(`.fr-이름` 프레임, `.bg-이름` 카드 배경, `.nm-이름` 이름 효과)를 `www/css/app.css` 에 만들고 id 를 맞춰요. → [tools/shop-admin/README.md](tools/shop-admin/README.md)

## 알아 둘 것
- 데이터 읽기·쓰기 무료 한도(하루 읽기 5만·쓰기 2만)가 있어서 듀얼은 이번 시즌 기록을 폰에 저장해 두고 새로 생긴 것만 읽어요. Firestore 색인 `game2048_duels (season↑, at↑)` 이 필요해요.
- 앱은 오프라인에서도 열리지만 로그인·대결·이벤트는 인터넷이 필요해요.
- 저장소에 올리면 안 되는 파일(`*.apk`, `*.keystore`, `node_modules/`)은 `.gitignore` 에 있어요. **keystore 는 앱 업데이트에 꼭 필요하니 따로 백업**해 두세요.
