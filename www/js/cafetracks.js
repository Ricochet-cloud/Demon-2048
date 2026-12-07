// 커피바 LP 목록 — 배경음악(sound.js)과 커피바 화면(cafe.js)이 같이 써요
// 곡을 늘리려면 audio/ 에 mp3 를 넣고 여기에 한 덩어리를 추가하면 돼요 (첫 번째 곡이 기본 배경음악이에요)
// color: LP 재킷 색(위→아래), label: 판 가운데 라벨 색, art: 재킷 그림(rain·moon·sun·cup·dawn·bossa·velvet·waltz·legend), talk: 이 판이 돌 때 할아버지가 하는 말
// lv: 숨은 판이면 열리는 데 필요한 단골 도장 수 (없으면 처음부터 열려 있어요)
window.CAFE_TRACKS = [
  { file: './audio/bgm-cafe.mp3', name: '비 오는 오후', desc: '따뜻한 피아노, 가끔 야옹',
    color: ['#6d8497', '#33465a'], label: '#b9cad8', art: 'rain',
    talk: ['비 오는 날엔 이 판이 제격이지. 창밖 빗소리랑 같이 들어 보게.', '저기 야옹 소리 들렸나? 이 판엔 고양이가 한 마리 숨어 있다네.'] },
  { file: './audio/02-late-night.mp3', name: '늦은 밤', desc: '느리고 조용한 피아노, 창밖의 빗소리',
    color: ['#2b3157', '#14172e'], label: '#ead08a', art: 'moon',
    talk: ['밤이 꽤 깊었구먼. 소리는 조금만 낮춰 둘까?', '늦은 밤엔 피아노가 말을 대신해 주지. 천천히 하게.'] },
  { file: './audio/03-window-sun.mp3', name: '창가 햇살', desc: '기타와 칼림바, 가볍고 밝은 오후',
    color: ['#f2c86e', '#d98a3c'], label: '#fff3d1', art: 'sun',
    talk: ['햇살 좋은 오후엔 가벼운 기타 소리가 어울려.', '창가 자리 따뜻하지? 그 자리는 늘 자네 몫이야.'] },
  { file: './audio/04-jazz-cafe.mp3', name: '재즈 카페', desc: '스윙 리듬, 워킹 베이스, 피아노',
    color: ['#9a3330', '#4d1616'], label: '#f0b95a', art: 'cup',
    talk: ['이 판은 내가 젊을 때부터 아끼던 거라네. 발끝으로 박자 맞춰 봐.', '재즈는 틀려도 멋있는 음악이지. 한 판 져도 괜찮아.'] },
  { file: './audio/05-dawn-lofi.mp3', name: '새벽 로파이', desc: '느슨한 비트, 지직거리는 LP',
    color: ['#d394ad', '#5b4a7e'], label: '#ffd9c6', art: 'dawn',
    talk: ['새벽까지 고생이 많네. 지직거리는 소리가 정겹지 않나?', '해 뜨기 전이 제일 조용하지. 이 판 다 돌면 눈 좀 붙이게.'] },
  // ── 숨은 LP: 커피바 단골 도장(lv 개)을 모으면 선반에 열려요 (cafe.js 단골 도장 카드). 잠긴 판은 다음 곡·섞어서에서도 건너뛰어요 ──
  { file: './audio/06-regular-seat.mp3', name: '단골 자리', desc: '나일론 기타 보사노바, 휘파람 같은 플루트', lv: 10,
    color: ['#5f8a5a', '#2d4a2c'], label: '#f3e2b0', art: 'bossa',
    talk: ['단골한테만 틀어 주는 판이라네. 어깨가 절로 들썩이지?', '이 기타 소리 들으면 바닷가 카페가 생각나. 언젠가 같이 가 보세.'] },
  { file: './audio/07-velvet-lounge.mp3', name: '벨벳 라운지', desc: '느린 재즈 발라드, 로즈 피아노와 비브라폰', lv: 30,
    color: ['#7a2142', '#2b0d1a'], label: '#e8c27a', art: 'velvet',
    talk: ['VIP 손님 오셨으니 조명을 좀 낮춰야겠구먼.', '이 판은 밤 열 시 이후에만 트는 건데… 자네니까 특별히.'] },
  { file: './audio/08-closing-waltz.mp3', name: '마감 후 정리', desc: '오르골 왈츠, 의자 올리는 시간', lv: 80,
    color: ['#c9a2d8', '#5c4a86'], label: '#fff0f6', art: 'waltz',
    talk: ['가게 문 닫고 나 혼자 듣던 판이야. 이제 자네도 식구지.', '모카가 이 왈츠만 나오면 꼬리로 박자를 맞춘다네.'] },
  { file: './audio/09-legend-blend.mp3', name: '전설의 블렌드', desc: '바이닐 지직임, 느긋한 칠합 비트', lv: 200,
    color: ['#e7b24a', '#5a3a12'], label: '#2a1a0a', art: 'legend',
    talk: ['이 판을 들은 손님은 자네가 처음이야. 전설의 단골한테만 주는 거라네.', '내 커피 인생을 한 장에 담은 판이지. 천천히 들어 보게.'] }
];
window.CAFE_MODES = [
  { id: 'one', label: '🔂 한 곡 반복' },
  { id: 'all', label: '🔁 전체 반복' },
  { id: 'shuffle', label: '🔀 섞어서' }
];
