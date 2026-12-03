// 커피바 LP 목록 — 배경음악(sound.js)과 커피바 화면(cafe.js)이 같이 써요
// 곡을 늘리려면 audio/ 에 mp3 를 넣고 여기에 한 덩어리를 추가하면 돼요 (첫 번째 곡이 기본 배경음악이에요)
// color: LP 재킷 색(위→아래), label: 판 가운데 라벨 색, art: 재킷 그림(rain·moon·sun·cup·dawn), talk: 이 판이 돌 때 할아버지가 하는 말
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
    talk: ['새벽까지 고생이 많네. 지직거리는 소리가 정겹지 않나?', '해 뜨기 전이 제일 조용하지. 이 판 다 돌면 눈 좀 붙이게.'] }
];
window.CAFE_MODES = [
  { id: 'one', label: '🔂 한 곡 반복' },
  { id: 'all', label: '🔁 전체 반복' },
  { id: 'shuffle', label: '🔀 섞어서' }
];
