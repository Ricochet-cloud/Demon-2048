// 무한의 피라미드 — 층을 하나씩 깨며 올라가는 혼자 하는 도전 모드
// - 이야기: 커피바 고양이 모카가 여행을 떠나 사막의 피라미드에 와요. 처음 들어오면 이야기 그림 두 장(story-1·2)을 넘겨 봐요
// - 화면 두 개: #pyramid (피라미드 안 계단을 옆에서 본 한 층씩 보기. ▲▼ 나 위아래로 밀어 다른 층) / #pyrplay (층 판, 석실 배경)
// - 그림은 images/pyramid/ (floor·floor-lit 층 칸, door-* 문, mocha 8칸, bats 4칸, stone·wrap-* 장치, chamber* 판 배경)
// - 층마다 목표 타일이 있고, 만들면 그 층을 깨요. 더 못 움직이거나 수·시간을 다 쓰면 실패 → 그 층 처음부터
// - 같은 층은 모두 같은 판이에요 (층 번호로 정한 시작 배치 + 같은 새 타일 순서)
// - 장치: 돌 블록(안 움직이는 칸, 타일이 막혀요) · 붕대 타일(제자리에 묶여 안 움직이고 못 합쳐져요. 바로 옆 칸에서 합치면 붕대가 한 겹씩 풀려요)
//         박쥐 떼(정해진 수마다 한 줄을 휩쓸고 지나가요. 그 줄 타일은 3수 동안 보라 보석에 갇혀 안 보여요. 움직이고 합치는 건 그대로)
// - 기록: 이 기기(localStorage game2048.pyramid: 층별 최고 수·하던 판) + 계정(gold.js pyramidClear → owned 'pt:<층>'·보물 'pyr:<id>')
//   계정에 남긴 가장 높은 층으로 친구 층 순위를 그려요. 인터넷이 끊겨 계정에 못 남겼으면 다음에 피라미드에 들어올 때 다시 남겨요
// - 보상(처음 깰 때 한 번): 층 × 5골드 · 10층마다 파라오의 보물(TREASURES) · 10층 +500골드 · 20층 조커 종류마다 1장 (REWARDS)
// - 층 목록은 아래 FLOORS 한 곳에서 고쳐요. 보스는 10층마다(boss: true)
(() => {
  'use strict';

  const SIZE = 4, FOUR_RATE = 0.1, SWIPE_MIN = 24, SETTLE_GAP = 24;
  const BAT_DARK = 3;   // 박쥐가 지나간 줄의 숫자가 가려지는 수
  const SAND_LEFT = 3, SAND_MAX = 2;   // 모래 더미가 남아 있는 수 · 판에 한 번에 있을 수 있는 모래 더미 수
  const STORE_KEY = 'game2048.pyramid';

  // ============ 층 ============
  // goal: 만들 타일 · moves: 수 제한(0이면 없음) · secs: 시간 제한(첫 수부터) · bats: 이 수마다 박쥐 떼 · sand: 이 수마다 모래 함정(빈 칸 하나가 3수 동안 막혀요) · stones: [[행, 열]] · wraps: [[값, 행, 열, 붕대 겹수]] · start: [[값, 행, 열]] (없으면 무작위 두 칸)
  const FLOORS = [
    { name: '입구 계단', goal: 128 },
    { name: '모래 통로', goal: 256 },
    { name: '무너진 돌', goal: 256, stones: [[1, 2]] },
    { name: '흩어진 보물', goal: 256, moves: 180, start: [[2, 0, 1], [8, 0, 3], [4, 1, 0], [16, 1, 2], [2, 2, 3], [32, 2, 1], [4, 3, 0], [8, 3, 2]] },
    { name: '미라의 방', goal: 512, stones: [[0, 3]], wraps: [[16, 2, 1, 2]] },
    { name: '박쥐 계단', goal: 512, bats: 12 },
    { name: '갈림길', goal: 512, stones: [[0, 1], [3, 2]] },
    { name: '붕대 회랑', goal: 512, wraps: [[8, 1, 0, 2], [32, 2, 3, 2]], start: [[4, 0, 0], [2, 0, 2], [16, 1, 2], [8, 2, 0], [2, 3, 1], [64, 3, 3]] },
    { name: '모래시계', goal: 512, secs: 180, start: [[256, 3, 0], [64, 3, 1], [32, 2, 0], [16, 3, 2], [8, 2, 1], [4, 1, 0]] },
    { name: '파라오의 석실', goal: 1024, boss: true, stones: [[1, 0], [2, 3]], wraps: [[32, 0, 2, 2], [16, 3, 1, 2]], start: [[256, 3, 0], [128, 2, 0], [64, 3, 2], [8, 0, 0], [4, 1, 2]] },
    { name: '모래 바람', goal: 512, bats: 10, stones: [[0, 3]] },
    { name: '스카라브 떼', goal: 512, bats: 8, start: [[64, 3, 0], [32, 3, 1], [16, 2, 0], [8, 0, 3], [4, 1, 2], [2, 0, 1]] },
    { name: '두 겹 붕대', goal: 512, wraps: [[64, 1, 1, 2], [64, 2, 2, 2]], start: [[32, 3, 0], [16, 3, 1], [8, 0, 3]] },
    { name: '쏟아지는 모래', goal: 512, moves: 260, stones: [[0, 1]], start: [[64, 3, 0], [32, 3, 1], [16, 3, 2], [8, 2, 0]] },
    { name: '왕의 회랑', goal: 1024, stones: [[0, 0]], start: [[256, 3, 3], [128, 3, 2], [64, 2, 3], [32, 3, 1], [8, 2, 2]] },
    { name: '두 번째 모래시계', goal: 512, secs: 240, bats: 12, start: [[128, 3, 0], [64, 3, 1], [32, 3, 2], [16, 2, 0]] },
    { name: '무너지는 통로', goal: 1024, stones: [[0, 2], [3, 1]], start: [[256, 3, 0], [256, 2, 1], [64, 1, 0], [32, 0, 0]] },
    { name: '미라의 행렬', goal: 1024, wraps: [[32, 0, 1, 2], [32, 0, 2, 2], [128, 1, 3, 2]], start: [[256, 3, 0], [64, 3, 1], [16, 2, 0]] },
    { name: '마지막 계단', goal: 1024, moves: 330, bats: 10, start: [[256, 3, 0], [128, 3, 1], [64, 3, 2], [32, 2, 0], [16, 2, 1]] },
    { name: '아누비스의 저울', goal: 2048, boss: true, bats: 12, wraps: [[64, 1, 2, 2], [32, 0, 1, 2]], start: [[512, 3, 0], [256, 3, 1], [128, 2, 0], [64, 3, 2], [32, 2, 1], [8, 3, 3]] },
    { name: '모래 함정', goal: 512, sand: 9 },
    { name: '모래 언덕', goal: 512, sand: 7, stones: [[0, 0]] },
    { name: '모래와 박쥐', goal: 512, sand: 8, bats: 10, start: [[64, 3, 0], [32, 3, 1], [16, 2, 0], [8, 3, 2]] },
    { name: '묻힌 붕대', goal: 1024, sand: 9, wraps: [[64, 1, 2, 2]], start: [[256, 3, 0], [128, 3, 1], [32, 2, 0], [16, 3, 2]] },
    { name: '사막 폭풍', goal: 1024, sand: 8, start: [[256, 3, 0], [128, 3, 1], [64, 3, 2], [32, 2, 0], [8, 2, 1]] },
    { name: '세 번째 모래시계', goal: 1024, secs: 240, sand: 9, start: [[512, 3, 0], [256, 3, 1], [64, 2, 0], [16, 2, 1]] },
    { name: '무너진 신전', goal: 1024, sand: 8, stones: [[0, 3]], start: [[512, 3, 0], [128, 2, 0], [64, 3, 1], [16, 2, 1]] },
    { name: '모래 강', goal: 1024, sand: 7, moves: 380, start: [[256, 3, 0], [128, 3, 1], [64, 3, 2], [32, 3, 3], [16, 2, 3]] },
    { name: '미라의 무덤', goal: 1024, sand: 8, bats: 12, wraps: [[32, 0, 1, 2], [64, 1, 3, 2]], start: [[256, 3, 0], [128, 3, 1], [64, 2, 0]] },
    { name: '모래 왕의 시험', goal: 2048, boss: true, sand: 10, bats: 12, start: [[512, 3, 0], [256, 3, 1], [128, 2, 0], [64, 3, 2], [32, 2, 1], [16, 3, 3]] },
    // 31층부터: 큰 타일을 깔고 시작하는 짧은 퍼즐형 (한 층 몇 분)
    { name: '잠든 보물고', goal: 1024, moves: 80, start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [64, 3, 3], [32, 2, 3], [16, 2, 2]] },
    { name: '모래 퍼즐', goal: 1024, sand: 6, start: [[512, 3, 0], [256, 2, 0], [128, 3, 1], [64, 2, 1], [32, 3, 2]] },
    { name: '붕대 자물쇠', goal: 1024, wraps: [[256, 3, 1, 2]], start: [[512, 3, 0], [128, 2, 0], [64, 2, 1], [32, 3, 2], [16, 1, 0]] },
    { name: '박쥐 동굴', goal: 1024, bats: 6, start: [[512, 3, 3], [256, 3, 2], [128, 2, 3], [64, 3, 1], [8, 2, 2]] },
    { name: '좁은 석실', goal: 1024, stones: [[0, 0], [0, 3]], start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [32, 2, 0]] },
    { name: '백 수의 문', goal: 1024, moves: 100, start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [64, 2, 2], [32, 2, 1]] },
    { name: '90초 모래시계', goal: 1024, secs: 90, start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [64, 3, 3], [32, 2, 3]] },
    { name: '거꾸로 쌓인 탑', goal: 1024, sand: 8, start: [[512, 0, 3], [256, 1, 3], [128, 2, 3], [64, 3, 3], [4, 0, 0], [2, 3, 0]] },
    { name: '여신의 시험', goal: 1024, sand: 7, bats: 9, wraps: [[64, 0, 1, 2]], start: [[512, 3, 0], [256, 3, 1], [64, 2, 0], [32, 3, 2]] },
    { name: '고양이 여신의 방', goal: 2048, boss: true, sand: 9, bats: 10, start: [[1024, 3, 0], [512, 3, 1], [128, 2, 0], [64, 3, 2], [32, 2, 1]] },
    // 41~50층: 퍼즐형 + 장치 겹치기. 50층은 마지막 보스(4096)
    { name: '왕의 길', goal: 1024, sand: 5, start: [[512, 3, 0], [256, 3, 1], [128, 2, 0], [64, 2, 1], [32, 3, 2]] },
    { name: '박쥐의 둥지', goal: 1024, bats: 5, sand: 8, start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [32, 2, 0]] },
    { name: '두 겹 자물쇠', goal: 1024, wraps: [[256, 3, 1, 2], [128, 2, 0, 2]], start: [[512, 3, 0], [64, 2, 1], [32, 3, 2], [16, 1, 0]] },
    { name: '무너진 다리', goal: 1024, stones: [[0, 1], [0, 2]], start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [64, 3, 3]] },
    { name: '80수의 문', goal: 1024, moves: 80, sand: 7, start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [64, 2, 2], [32, 2, 1]] },
    { name: '60초 모래시계', goal: 1024, secs: 60, start: [[512, 3, 0], [256, 3, 1], [128, 3, 2], [64, 3, 3], [32, 2, 3]] },
    { name: '왕관의 그림자', goal: 2048, sand: 10, start: [[1024, 3, 0], [512, 3, 1], [256, 3, 2], [128, 3, 3], [32, 2, 3]] },
    { name: '영혼의 회랑', goal: 2048, bats: 7, wraps: [[128, 0, 2, 2]], start: [[1024, 3, 0], [512, 3, 1], [256, 2, 0], [128, 3, 2]] },
    { name: '마지막 봉인', goal: 2048, sand: 7, bats: 9, stones: [[0, 0]], start: [[1024, 3, 0], [512, 3, 1], [256, 3, 2], [128, 3, 3], [32, 2, 3]] },
    { name: '태양의 왕좌', goal: 4096, boss: true, sand: 9, bats: 10, wraps: [[64, 0, 3, 2]], start: [[2048, 3, 0], [1024, 3, 1], [512, 3, 2], [256, 3, 3], [128, 2, 3], [32, 2, 2]] }
  ];
  // 열어 둔 층: 공개는 OPEN_UPTO 층까지 (관리자는 미리 해 볼 수 있게 끝까지). 40·50층은 나중에 숫자만 올려서 '새 층 열림'으로
  const OPEN_UPTO = 50;
  // 하늘 계단: 50층 위로 끝없이 (층은 skyFloor 가 층 번호로 만들어요). SKY_OPEN 을 true 로 하면 50층까지 열려 있을 때 모두에게 열려요 (관리자는 지금도)
  const SKY_OPEN = true;
  const SKY_FROM = FLOORS.length + 1, TOP_MAX = 9999;   // 계정 기록 pt: 은 네 자리까지 (gold.js PT_RE)
  const isSky = (n) => n >= SKY_FROM;
  const isAdm = () => { try { return !!(window.AppAdmin && window.AppAdmin.isAdmin()); } catch (e) { return false; } };
  const skyOn = () => isAdm() || (SKY_OPEN && OPEN_UPTO >= FLOORS.length);
  const MAXF = () => (skyOn() ? TOP_MAX : Math.min(FLOORS.length, OPEN_UPTO));

  // ============ 하늘 계단 층 만들기 ============
  // 같은 층 번호면 누구에게나 같은 층. 10층마다 장치 테마가 바뀌고(박쥐 → 모래 → 돌 미로 → 모래시계), 10층마다 보스(4096).
  // 어려움(lv 0→1)은 51층부터 250층까지 천천히 오르고 그 위로는 그대로예요 (아주 높은 층도 잘하면 깰 수 있게)
  const SKY_THEMES = [
    { id: 'bats', names: ['별빛 박쥐길', '달그림자 회랑', '어둠 날개의 계단', '밤하늘 동굴'] },
    { id: 'sand', names: ['별모래 폭포', '은하 모래톱', '떠다니는 사구', '달가루 계단'] },
    { id: 'stone', names: ['부서진 별돌', '구름 미로', '떠 있는 유적', '별의 돌다리'] },
    { id: 'clock', names: ['유성의 시간', '꺼져 가는 별', '새벽 전의 계단', '달이 지기 전에'] }
  ];
  const SKY_BOSS = ['별의 문지기', '달의 수문장', '은하의 왕좌', '혜성의 시험', '하늘 끝 제단'];
  const skyCache = new Map();
  function skyFloor(n) {
    if (skyCache.has(n)) return skyCache.get(n);
    let st = hashSeed('pyramid-sky-v1-' + n);
    const r = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const k = n - FLOORS.length, lv = Math.min(1, (k - 1) / 200), boss = n % 10 === 0;
    const th = SKY_THEMES[Math.floor((k - 1) / 10) % SKY_THEMES.length];
    const goal = boss ? 4096 : 2048;
    // 큰 타일로 시작하는 짧은 퍼즐형 (31층부터와 같은 생각). 큰 수는 아래 줄에 차례로, 모서리는 층마다 왼쪽·오른쪽
    const flip = r() < 0.5, col = (c) => (flip ? SIZE - 1 - c : c);
    const big = boss ? [2048, 1024, 512, 256, 64] : [1024, 512, 256, 64];
    const start = big.map((v, i) => [v, i < SIZE ? SIZE - 1 : SIZE - 2, col(i < SIZE ? i : SIZE - 1 - (i - SIZE))]);
    const f = { name: boss ? SKY_BOSS[Math.floor(k / 10 - 1) % SKY_BOSS.length] : th.names[Math.floor(r() * th.names.length)], goal, sky: true, start };
    if (boss) f.boss = true;
    const used = new Set(start.map(([, rr, c]) => key(rr, c)));
    const freeCell = () => { for (let i = 0; i < 40; i++) { const rr = Math.floor(r() * (SIZE - 1)), c = Math.floor(r() * SIZE); if (!used.has(key(rr, c))) { used.add(key(rr, c)); return [rr, c]; } } return null; };
    if (th.id === 'clock') f.secs = Math.round((boss ? 210 : 170) - 60 * lv);
    else f.moves = Math.round((boss ? 300 : 210) - 70 * lv);
    if (th.id === 'bats' || boss) f.bats = Math.round(11 - 4 * lv);
    if (th.id === 'sand' || (boss && lv > 0.3)) f.sand = Math.round(10 - 3 * lv);
    if (th.id === 'stone' && !boss) { f.stones = []; const ns = lv > 0.6 ? 2 : 1; for (let i = 0; i < ns; i++) { const c = freeCell(); if (c) f.stones.push(c); } }
    if ((th.id === 'stone' && lv > 0.4) || (boss && lv > 0.6)) { const c = freeCell(); if (c) f.wraps = [[64, c[0], c[1], 2]]; }
    skyCache.set(n, f);
    return f;
  }
  const floorOf = (n) => (n >= 1 && n <= FLOORS.length ? FLOORS[n - 1] : n > FLOORS.length && n <= TOP_MAX ? skyFloor(n) : null);

  // ============ 보상 ============
  // 파라오의 보물 5개: 10층마다 하나 (그림 treasures.webp 한 줄 5칸, 이 순서)
  // ============ 층 별점 (피라미드 1~50층) ============
  // 모래시계 층: 남은 시간이 30% 이상 ★3, 12% 이상 ★2. 그 밖의 층: 쓴 수가 PAR 이하 ★3, PAR×1.4 이하 ★2, 깨기만 하면 ★1
  // PAR = 봇(/tmp/sim, 깊이 1 expectimax 6판)이 깬 수의 가운데 값 × 1.05. 0 = 모래시계 층
  const PAR = [70, 137, 138, 118, 281, 324, 262, 210, 0, 300, 275, 238, 197, 209, 301, 0, 214, 270, 302, 509, 297, 282, 232, 324, 319, 0, 202, 355, 286, 550, 38, 44, 39, 70, 74, 63, 0, 88, 81, 259, 56, 99, 44, 64, 56, 0, 149, 201, 61, 41];
  const STAR_MAX = 150;
  // 별 보상: 30개마다 300골드, 150개(전부 ★3)면 칭호 '완벽한 탐험가'(tools/shop-admin/add-pyramid-titles.js)
  const STAR_TIERS = [30, 60, 90, 120, 150].map((at) => ({ at, gold: 300, item: at === STAR_MAX ? 'title:pyr-star' : '' }));
  const par2 = (n) => Math.round(PAR[n - 1] * 1.4);
  function starRule(n) {
    const f = floorOf(n); if (!f || isSky(n)) return '';
    if (f.secs) return `★3 남은 시간 ${Math.ceil(f.secs * 0.3)}초 이상 · ★2 ${Math.ceil(f.secs * 0.12)}초 이상`;
    return `★3 ${PAR[n - 1]}수 이하 · ★2 ${par2(n)}수 이하`;
  }
  const accStars = () => { try { return G() && G().pyramidStars ? G().pyramidStars() : []; } catch (e) { return []; } };
  const devStars = () => FLOORS.map((x, i) => (S.clr[i + 1] && S.clr[i + 1].s) | 0);
  const starOf = (n, acc) => (n > FLOORS.length || n < 1 ? 0 : Math.max((S.clr[n] && S.clr[n].s) | 0, (acc || accStars())[n - 1] | 0));
  const starTotal = () => { const a = accStars(); let t = 0; for (let n = 1; n <= FLOORS.length; n++) t += starOf(n, a); return t; };
  const starStr = (k) => '★'.repeat(k) + '☆'.repeat(3 - k);
  let starBusy = false;
  // 기기 별이 계정보다 높으면 올리고 별 보상을 받아요 (못 올리면 다음에 피라미드에 들어올 때)
  function starSync() {
    if (starBusy || !G() || !G().pyramidStarsPut) return;
    const acc = accStars(), dev = devStars(), total = starTotal();
    if (!dev.some((v, i) => v > (acc[i] | 0)) && !STAR_TIERS.some((t) => total >= t.at && !(G().ownedList() || []).includes('psr:' + t.at))) return;
    starBusy = true;
    G().pyramidStarsPut(FLOORS.map((x, i) => Math.max(dev[i], acc[i] | 0)), STAR_TIERS).then((got) => {
      if (got && (got.gold || got.items.length)) toast(`별 ${got.total}개 보상: ${[got.gold ? got.gold + '골드' : '', got.items.length ? "칭호 '완벽한 탐험가'" : ''].filter(Boolean).join(' · ')}`);
      rankAt = 0;
      if (isOn('pyramid')) { drawStars(); drawRank(false); }
    }).catch(() => {}).finally(() => { starBusy = false; });
  }
  function drawStars() {
    const el = $('pyrStarSum'); if (!el) return;
    const t = starTotal(), nx = STAR_TIERS.find((x) => t < x.at);
    el.textContent = `${t} / ${STAR_MAX}`;
    $('pyrStarNext').textContent = nx ? `별 ${nx.at}개가 되면 ${nx.gold}골드${nx.item ? " + 칭호 '완벽한 탐험가'" : ''}` : '모든 층 ★3! 완벽한 탐험가예요';
    $('pyrStarBar').style.width = `${(t / STAR_MAX) * 100}%`;
  }

  const TREASURES = [
    { id: 'scarab', floor: 10, name: '황금 스카라브', desc: '날개를 펼친 황금 풍뎅이. 아침마다 해를 굴려 올린다는 부적이에요.' },
    { id: 'ankh', floor: 20, name: '달의 앙크', desc: '초승달이 걸린 생명의 열쇠. 어두운 계단에서도 길을 비춰 준대요.' },
    { id: 'hourglass', floor: 30, name: '모래시계 홀', desc: '파라오가 시간을 다스릴 때 들었다는 지팡이.' },
    { id: 'catmask', floor: 40, name: '고양이 여신의 가면', desc: '고양이 여신을 모시던 황금 가면. 모카를 닮았어요.' },
    { id: 'sun', floor: 50, name: '태양 원반 왕관', desc: '피라미드 꼭대기의 주인만 쓸 수 있는 왕관.' }
  ];
  // 층 × 5골드 위에 더 주는 것. title 은 shopdata 칭호 id (tools/shop-admin/add-pyramid-titles.js 로 넣어요)
  const REWARDS = { 10: { gold: 500 }, 20: { jokers: true }, 30: { title: 'pyr-30', titleName: '사막의 탐험가' },
    40: { avatar: 'pyr-mocha', avatarName: '탐험가 모카' },
    // 50층: 마지막 보물(태양 원반 왕관)로 다섯 개가 모이면 특별 꾸미기 세트 '파라오의 후계자' (sets.js pharaoh · 프레임 pharaoh · 배경 pharaohroom · 이름 goldsand)
    50: { title: 'pyr-50', titleName: '피라미드의 주인', set: ['frame:pharaoh', 'bg:pharaohroom', 'name:goldsand'], setName: '파라오의 후계자' },
    // 하늘 계단 기념 층 (칭호는 같은 스크립트로 넣어요)
    100: { title: 'pyr-100', titleName: '하늘 계단의 왕' }, 200: { title: 'pyr-200', titleName: '별을 걷는 자' } };
  // 처음 깬 층 골드: 50층까지 층 × 5, 하늘 계단은 한 층 100 (보스 200) 으로 고정 (끝없이 커지지 않게)
  const floorGold = (n) => (isSky(n) ? (n % 10 === 0 ? 200 : 100) : n * 5);   // avatar 는 shopdata 프로필 사진 id (같은 스크립트로 넣어요)
  function rewardOf(n) {
    const x = REWARDS[n] || {}, t = TREASURES.find((k) => k.floor === n);
    return { gold: floorGold(n) + (x.gold | 0), jokers: !!x.jokers, item: t ? 'pyr:' + t.id : '', items: [].concat(x.title ? ['title:' + x.title] : [], x.avatar ? ['avatar:' + x.avatar] : [], x.set || []) };
  }
  // 보상 한 줄 (깨기 창·층 카드)
  function rewardText(n) {
    const r = rewardOf(n), t = TREASURES.find((k) => k.floor === n), a = [`${r.gold}골드`];
    if (r.jokers) a.push('조커 4종 1장씩');
    if (REWARDS[n] && REWARDS[n].titleName) a.push(`칭호 '${REWARDS[n].titleName}'`);
    if (REWARDS[n] && REWARDS[n].avatarName) a.push(`프로필 사진 '${REWARDS[n].avatarName}'`);
    if (REWARDS[n] && REWARDS[n].setName) a.push(`꾸미기 세트 '${REWARDS[n].setName}'`);
    if (t) a.unshift(`보물 '${t.name}'`);
    return a.join(' · ');
  }
  // 층 설명 (카드·게임 화면에 같은 말)
  function rulesOf(f) {
    const r = [];
    if (f.stones && f.stones.length) r.push(`돌 블록 ${f.stones.length}개`);
    if (f.wraps && f.wraps.length) r.push(`붕대 타일 ${f.wraps.length}개`);
    if (f.start && f.start.length) r.push('흩어진 시작');
    if (f.moves) r.push(`${f.moves}수 안에`);
    if (f.secs) r.push(`모래시계 ${Math.floor(f.secs / 60)}분`);
    if (f.bats) r.push(`박쥐 떼 ${f.bats}수마다`);
    if (f.sand) r.push(`모래 함정 ${f.sand}수마다`);
    return r;
  }

  // ============ 저장 ============
  // { owner, top: 깬 가장 높은 층, clr: { 층: { m: 가장 적은 수, at } }, cur: 하던 판 (시간 제한 층은 저장 안 해요) }
  let S = { top: 0, clr: {}, cur: null };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (e) { /* 저장소를 못 써도 돼요 */ }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } };
  // 다른 계정이 쓰던 기기면 그 기록은 버려요 (game.js claim 과 같은 생각)
  function checkOwner() {
    const u = window.AppAuth && window.AppAuth.user ? window.AppAuth.user.uid : '';
    if (!u) return;
    if (S.owner && S.owner !== u) S = { top: 0, clr: {}, cur: null };
    if (S.owner !== u) { S.owner = u; save(); }
  }
  const skips = () => (S.skip = S.skip || {});   // 파라오가 열어 준 층 { 층: 1 }
  const isSkip = (n) => !!(S.skip && S.skip[n]);
  const unlocked = (n) => n >= 1 && n <= MAXF() && n <= (S.top | 0) + 1;

  // 계정과 맞추기: 계정 층이 더 높으면(다른 기기에서 깸) 가져오고, 이 기기가 더 높으면 계정에 남기며 보상을 받아요
  const G = () => window.AppGold;
  const accTop = () => { try { return G() && G().pyramidTop ? G().pyramidTop() : 0; } catch (e) { return 0; } };
  let syncing = null;
  // 관리자가 기록을 초기화했으면(계정 'pyrs:<시각>') 그보다 오래된 이 기기 기록은 버려요
  function checkReset() {
    const at = G() && G().pyramidResetAt ? G().pyramidResetAt() : 0;
    if (at && at > (S.rsAt || 0)) { S = { owner: S.owner, top: 0, clr: {}, cur: null, rsAt: at }; save(); redraw(); return true; }
    return false;
  }
  function syncAccount() {
    if (syncing || !G() || !G().pyramidClear) return syncing;
    checkOwner();
    checkReset();
    const a = accTop();
    if (a > (S.top | 0)) {
      S.top = Math.min(a, TOP_MAX);
      (G().pyramidSkips ? G().pyramidSkips() : []).forEach((k) => { if (!(S.clr[k] && S.clr[k].m)) skips()[k] = 1; });   // 다른 기기에서 파라오가 열어 준 층
      save(); redraw(); return null;
    }
    if ((S.top | 0) <= a) return null;
    syncing = G().pyramidClear(S.top | 0, rewardOf, Object.keys(skips()).map(Number)).then((got) => { if (got) gotReward(got); return got; })
      .catch(() => null).finally(() => { syncing = null; });
    return syncing;
  }
  function gotReward(got) {
    const a = [];
    if (got.gold) a.push(`${got.gold}골드`);
    if (got.jokers.length) a.push(`조커 ${got.jokers.length}장`);
    got.items.forEach((it) => { const t = TREASURES.find((k) => 'pyr:' + k.id === it); if (t) a.push(t.name); else if (/^title:/.test(it)) a.push('새 칭호'); else if (/^avatar:/.test(it)) a.push('새 프로필 사진'); else if (/^frame:/.test(it)) a.push('파라오의 후계자 세트'); });
    if (a.length) toast(`피라미드 보상: ${a.join(' · ')}`);
    try { if (window.AppSound && got.items.length) window.AppSound.play('win'); } catch (e) { /* 무시 */ }
    rankAt = 0;   // 순위는 다음에 그릴 때 새로 불러요
    if (isOn('pyramid')) { drawTreasure(); drawRank(true); }
  }
  // 피라미드 화면이 열려 있으면 다시 그려요
  function redraw() { if (isOn('pyramid')) { drawTreasure(); showFloor(curFloor(), 0); } }
  const isOn = (name) => { const sc = document.querySelector(`[data-screen="${name}"]`); return !!(sc && sc.classList.contains('active')); };

  // ============ 판 ============
  const $ = (id) => document.getElementById(id);
  const DIRS = { left: [0, -1], up: [-1, 0], right: [0, 1], down: [1, 0] };
  let fn = 0, F = null;              // 지금 층 번호·정보
  let tiles = [], stones = new Set();
  let sands = new Map(), sandNext = -1, sandNew = -1;   // 모래 더미 칸 → 남은 수, 다음에 모래가 떨어질 칸
  let moves = 0, maxTile = 0, over = false, locked = false, pend = '', rng = 0;
  let xpGain = 0;   // 이 판에서 합친 숫자의 합 = 몬스터 경험치 (monster.js, 일반 판 점수와 같은 셈)
  let extra = { secs: 0, moves: 0 }, bless = 0;   // 모래시계 조각으로 늘린 시간·수 · 블랙 매지션의 가호(되돌리기 남은 번)
  let t0 = 0, timer = null;

  const key = (r, c) => r * SIZE + c;
  const isStone = (r, c) => stones.has(key(r, c)) || sands.has(key(r, c));   // 모래 더미도 돌처럼 막아요
  function hashSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rand() {
    rng = (rng + 0x6D2B79F5) >>> 0;
    let t = rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const animMs = () => (window.AppMotion && window.AppMotion.lite() ? 70 : 150);
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const calm = () => !!(window.AppMotion && window.AppMotion.reduce());

  function paint(t) {
    t.el.dataset.v = t.v > 2048 ? 'big' : String(t.v);
    window.AppThemes.face(t.el.firstChild, t.v);
    t.el.classList.toggle('long', String(t.v).length >= 4);
    const img = window.AppThemes.imgOf(t.v);
    t.el.classList.toggle('has-img', !!img);
    if (img) t.el.style.setProperty('--img', `url("${new URL(img, document.baseURI).href}")`);
    else t.el.style.removeProperty('--img');
    t.el.classList.toggle('tile--dark', t.d > 0);
    t.el.classList.toggle('tile--wrap', t.w > 0);
    if (t.w > 0) t.el.dataset.w = t.w; else delete t.el.dataset.w;
    // 붕대 위로도 숫자가 보이게 작은 숫자표를 얹어요
    let wv = t.el.querySelector('.pyr-wv');
    if (t.w > 0 && !(t.d > 0)) { if (!wv) { wv = document.createElement('b'); wv.className = 'pyr-wv'; t.el.appendChild(wv); } wv.textContent = t.v; }
    else if (wv) wv.remove();
  }
  const setPos = (t) => { t.el.style.setProperty('--r', t.r); t.el.style.setProperty('--c', t.c); };
  function makeTile(v, r, c, w, cls, d) {
    const el = document.createElement('div');
    el.className = 'tile' + (cls ? ' ' + cls : '');
    el.appendChild(document.createElement('span'));
    const t = { v, r, c, w: w | 0, d: d | 0, el };
    paint(t); setPos(t);
    $('pyrTiles').appendChild(el);
    tiles.push(t);
    if (v > maxTile) maxTile = v;
    return t;
  }
  function cellMap() {
    const m = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    tiles.forEach((t) => { m[t.r][t.c] = t; });
    return m;
  }
  function addRandomTile() {
    const m = cellMap(), empty = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!m[r][c] && !isStone(r, c)) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(rand() * empty.length)];
    makeTile(rand() < FOUR_RATE ? 4 : 2, r, c, 0, 'is-new');
  }
  // 움직일 수 있는지: 빈 칸이 있거나, 붕대 없는 같은 숫자가 붙어 있으면
  function canMove() {
    const m = cellMap();
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      if (isStone(r, c)) continue;
      const t = m[r][c];
      if (!t) return true;
      if (t.w > 0) continue;
      const rt = c + 1 < SIZE ? m[r][c + 1] : null, dn = r + 1 < SIZE ? m[r + 1][c] : null;
      if (rt && !rt.w && rt.v === t.v) return true;
      if (dn && !dn.w && dn.v === t.v) return true;
    }
    return false;
  }

  function drawCells() {
    const box = $('pyrCells'); box.textContent = '';
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const d = document.createElement('div');
      d.className = 'cell' + (stones.has(key(r, c)) ? ' cell--stone' : '');
      box.appendChild(d);
    }
  }

  function clearBoard() {
    stopClock(); tipOpen = false; clearTimeout(cutT);
    document.querySelectorAll('#pyrBoard .pyr-tip, #pyrBoard .pyr-cutin, #pyrBoard .pyr-vamp, #pyrBoard .pyr-vsay').forEach((x) => x.remove());
    $('pyrTiles').textContent = ''; tiles = []; sands = new Map(); sandNext = -1; maxTile = 0; moves = 0; over = false; locked = false; pend = ''; t0 = 0;
    $('pyrModal').classList.remove('show');
  }

  // 층 시작 (resume: 저장된 하던 판이 이 층이면 이어서)
  function startFloor(n, resume) {
    const f = floorOf(n); if (!f) return;
    fn = n; F = f; if (f.bats) gemProbe();
    xpGain = 0;
    undo = null;
    stones = new Set((f.stones || []).map(([r, c]) => key(r, c)));
    clearBoard();
    drawCells();
    const cur = S.cur;
    if (resume && cur && cur.f === n && Array.isArray(cur.tiles) && cur.tiles.length) {
      cur.tiles.forEach((t) => makeTile(t.v, t.r, t.c, t.w, '', t.d));
      moves = cur.moves | 0; rng = cur.rs >>> 0;
      extra = { secs: 0, moves: (cur.ex | 0) }; bless = cur.bl | 0;
      (cur.sands || []).forEach(([k, l]) => sands.set(k, l)); sandNext = Number.isInteger(cur.sn) ? cur.sn : -1;
    } else {
      rng = hashSeed((isSky(n) ? 'pyramid-sky-v1-play-' : 'pyramid-v1-') + n);
      extra = { secs: 0, moves: 0 }; bless = RIDDLES[n] && !isSky(n) && rdDone(n) ? 1 : 0;   // 블랙 매지션의 수수께끼를 맞힌 보스 층: 도전마다 되돌리기 1번
      (f.wraps || []).forEach(([v, r, c, w]) => makeTile(v, r, c, w));
      (f.start || []).forEach(([v, r, c]) => makeTile(v, r, c, 0));
      if (!(f.start && f.start.length)) { addRandomTile(); addRandomTile(); }
      if (S.cur) { S.cur = null; save(); }
    }
    applyUI();
    drawSand();
    updateHud();
    if (!canMove()) { fail('더 못 움직여요'); return; }
    if (!(resume && cur && cur.f === n)) intro(n, f);
  }

  // ============ 판 시작 연출: 보스 컷인 → 처음 보는 장치 설명 카드 ============
  // 장치 설명은 장치마다 한 번만(기기 S.tips). 카드가 떠 있는 동안은 판이 안 움직여요
  const TIPS = {
    stones: { img: 'stone', t: '돌 블록', d: '움직이지 않는 돌이에요. 타일이 여기서 막히니까, 돌 옆에 큰 타일을 두지 않게 조심해요.' },
    wraps: { img: 'wrap-1', t: '붕대 타일', d: '붕대에 묶인 타일은 못 움직이고 못 합쳐져요. 바로 옆 칸에서 두 번 합치면 붕대가 풀려요.' },
    bats: { img: 'bats', t: '박쥐 떼', d: '몇 수마다 박쥐가 한 줄을 휩쓸어요. 그 줄 타일은 몇 수 동안 보라 보석에 갇혀 숫자가 안 보여요.' },
    sand: { img: 'sand-pile', t: '모래 함정', d: '몇 수마다 빈 칸에 모래가 쏟아져 잠깐 막혀요. 떨어지기 한 수 전에 그 칸 천장에서 모래알이 졸졸 흘러요.' },
    secs: { em: '⏳', t: '모래시계', d: '첫 수부터 시간이 흘러요. 모래가 다 떨어지기 전에 목표 타일을 만들어요.' },
    moves: { em: '👣', t: '수 제한', d: '정해진 수 안에 목표 타일을 만들어야 해요. 남은 수는 위 칸에 보여요.' }
  };
  let tipOpen = false, cutT = 0;
  function intro(n, f) {
    clearTimeout(cutT);
    if (vampIntro(n, f)) return;   // 박쥐 층: 묘티스몬이 먼저 나와요 (대화가 끝나면 tipsFrom)
    tipsFrom(f, f.boss ? cutIn(n, f) : 0);
  }
  function tipsFrom(f, wait) {
    const k = Object.keys(TIPS).find((x) => (Array.isArray(f[x]) ? f[x].length : f[x]) && !(S.tips && S.tips[x]));
    if (k) { tipOpen = true; cutT = setTimeout(() => showTip(k), wait); }
  }
  // vamp: 묘티스몬 둥지(42층) 컷인 (붉은 띠)
  function cutIn(n, f, vamp) {
    const inner = $('pyrBoard').querySelector('.board__inner');
    const old = inner.querySelector('.pyr-cutin'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'pyr-cutin' + (calm() ? ' is-calm' : '') + (isSky(n) ? ' is-sky' : '') + (vamp ? ' is-vamp' : '');
    const a = document.createElement('small'); a.textContent = vamp ? `LAIR · ${n}층` : `BOSS · ${n}층`; el.appendChild(a);
    const b = document.createElement('b'); b.textContent = f.name; el.appendChild(b);
    const c = document.createElement('em'); c.textContent = vamp ? '묘티스몬과의 마지막 대결!' : `${f.goal}을 만들어라!`; el.appendChild(c);
    inner.appendChild(el);
    sfx('boom'); try { if (window.AppSound) window.AppSound.buzz([60, 40, 60]); } catch (e) { /* 무시 */ }
    setTimeout(() => el.remove(), 1900);
    return 1700;
  }
  function showTip(k) {
    const d = TIPS[k], inner = $('pyrBoard').querySelector('.board__inner');
    if (!d || over || !isOn('pyrplay')) { tipOpen = false; return; }
    const el = document.createElement('div'); el.className = 'pyr-tip';
    const card = document.createElement('div'); card.className = 'pyr-tip__card';
    const pic = document.createElement('i'); pic.className = 'pyr-tip__img';
    if (d.img) pic.style.backgroundImage = `url("./images/pyramid/${d.img}.webp")`; else pic.textContent = d.em;
    if (d.img === 'bats') pic.classList.add('is-bats');
    card.appendChild(pic);
    const t = document.createElement('b'); t.textContent = `새 장치 · ${d.t}`; card.appendChild(t);
    const p = document.createElement('p'); p.textContent = d.d; card.appendChild(p);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn'; btn.textContent = '알겠어요';
    btn.addEventListener('click', () => {
      S.tips = S.tips || {}; S.tips[k] = 1; save(); el.remove(); tipOpen = false; sfx('click');
      const nx = F && Object.keys(TIPS).find((x) => (Array.isArray(F[x]) ? F[x].length : F[x]) && !S.tips[x]);   // 이 층에 처음 보는 장치가 더 있으면 이어서
      if (nx) { tipOpen = true; showTip(nx); }
    });
    card.appendChild(btn); el.appendChild(card); inner.appendChild(el);
  }
  function saveCur() {
    if (!F || F.secs || over) { if (S.cur && (over || (F && F.secs))) { S.cur = null; save(); } return; }
    S.cur = { f: fn, tiles: tiles.map((t) => ({ v: t.v, r: t.r, c: t.c, w: t.w, d: t.d })), moves, rs: rng, sands: [...sands], sn: sandNext, ex: extra.moves, bl: bless };
    save();
  }

  function move(dir) {
    if (tipOpen || npcOn()) return;
    if (locked) { if (!over) pend = dir; return; }
    if (over || !F) return;
    const [dr, dc] = DIRS[dir];
    const snap = snapshot();
    const m = cellMap(), dead = [], grown = [];
    let moved = false;
    for (let i = 0; i < SIZE; i++) {
      const line = [];
      for (let k = 0; k < SIZE; k++) {
        const idx = (dr + dc > 0) ? SIZE - 1 - k : k;   // 움직이는 쪽 가장자리 칸부터
        line.push(dr === 0 ? [i, idx] : [idx, i]);
      }
      // 돌 블록·붕대 타일에서 줄이 끊겨요: 그 너머 칸부터 새로 쌓아요
      let slot = 0, last = null, merged = null;
      line.forEach(([r, c], k) => {
        const t = m[r][c];
        if (isStone(r, c) || (t && t.w > 0)) { slot = k + 1; last = null; return; }
        if (!t) return;
        if (last && last.v === t.v && merged !== last) {
          t.r = last.r; t.c = last.c; dead.push(t);
          last.v *= 2; grown.push(last); merged = last; moved = true; xpGain += last.v;
        } else {
          const [tr, tc] = line[slot];
          if (t.r !== tr || t.c !== tc) moved = true;
          t.r = tr; t.c = tc; slot++; last = t;
        }
      });
    }
    if (!moved) return;
    undo = snap;   // 견습 마법사의 '되돌리기'용: 이 수 바로 전 판
    locked = true; moves++;
    if (F.secs && !t0) startClock();
    sfx('move');
    tiles.forEach(setPos);
    updateHud();
    setTimeout(() => {
      dead.forEach((t) => t.el.remove());
      tiles = tiles.filter((t) => !dead.includes(t));
      tiles.forEach((t) => { if (t.d > 0) { t.d--; if (!t.d) paint(t); } });   // 보석은 한 수마다 옅어져요
      grown.forEach((t) => { t.d = 0; paint(t); if (t.v > maxTile) maxTile = t.v; pop(t); });   // 합친 타일은 다시 보여요
      if (grown.length) sfx('merge', grown.map((t) => t.v));
      // 붕대: 바로 옆(위·아래·왼·오른) 칸에서 합쳐지면 이번 수에 한 겹 풀려요
      let freed = false;
      tiles.forEach((w) => {
        if (!(w.w > 0)) return;
        if (grown.some((g) => Math.abs(g.r - w.r) + Math.abs(g.c - w.c) === 1)) {
          w.w--; paint(w); unwrapFx(w);
          if (!w.w) freed = true;
        }
      });
      if (freed) toast('붕대가 풀렸어요! 이제 움직여요');
      if (maxTile >= F.goal) { locked = false; win(); return; }
      sandTick();   // 쌓인 모래는 한 수씩 흘러내려요
      addRandomTile();
      if (F.sand) sandStep();
      if (F.bats && moves % F.bats === 0) bats();
      else if (F.bats && moves % F.bats === F.bats - 2) batWarn();
      locked = false;
      updateHud();
      if (F.moves && moves >= F.moves + extra.moves) { fail('수를 다 썼어요'); return; }
      if (!canMove()) { fail('더 못 움직여요'); return; }
      saveCur();
      if (pend) { const d = pend; pend = ''; move(d); }
    }, animMs() + SETTLE_GAP);
  }

  function pop(t) {
    if (window.AppMotion && window.AppMotion.lite()) return;
    t.el.classList.add('is-pop'); clearTimeout(t.el._pt); t.el._pt = setTimeout(() => t.el.classList.remove('is-pop'), 260);
    if (calm()) return;
    const sp = t.el.firstChild;
    if (sp && sp.animate) sp.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)', offset: 0.42 }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
  }
  // 붕대 한 겹이 풀릴 때: 천 조각이 살짝 흩날려요 (동작 줄이기면 반짝임만)
  function unwrapFx(t) {
    const i = document.createElement('i'); i.className = 'pyr-unwrap'; t.el.appendChild(i);
    setTimeout(() => i.remove(), 700);
  }

  // ============ 박쥐 떼 ============
  // 가로 한 줄이나 세로 한 줄을 골라(층마다 같은 순서) 박쥐가 휩쓸고 지나가요. 그 줄 타일은 BAT_DARK 수 동안 숫자가 안 보여요
  // 보석 그림(images/pyramid/bat-gem.webp)이 있으면 그걸 써요. 박쥐 층에 처음 들어갈 때 한 번만 불러 봐요 (없으면 CSS 보석)
  let gemTried = false;
  function gemProbe() {
    if (gemTried) return; gemTried = true;
    const im = new Image(); im.onload = () => document.documentElement.classList.add('pyr-gemimg'); im.src = './images/pyramid/bat-gem.webp';
  }
  function bats() {
    const row = rand() < 0.5, i = Math.floor(rand() * SIZE);
    // 박쥐가 그 칸 위를 지날 즈음 보석이 덮여요 (CSS 날기 1.2초, 판 밖 -14% → 114%)
    tiles.forEach((t) => { if ((row ? t.r : t.c) === i) { t.d = BAT_DARK; t.el.style.setProperty('--gd', Math.round(1200 * (0.14 + ((row ? t.c : t.r) + 0.5) / SIZE) / 1.28)); paint(t); } });
    sfx('bats');   // 파닥파닥 (sound.js)
    const layer = document.createElement('div');
    layer.className = 'pyr-bats ' + (row ? 'pyr-bats--row' : 'pyr-bats--col');
    layer.style.setProperty('--i', i);
    const bs = [];
    for (let k = 0; k < 5; k++) { const b = document.createElement('i'); b.style.setProperty('--k', k); layer.appendChild(b); bs.push(b); }
    $('pyrBoard').querySelector('.board__inner').appendChild(layer);
    let f = 0; const flap = setInterval(() => { f = (f + 1) % 4; bs.forEach((b, k) => frame(b, (f + k) % 4, 4)); }, 90);   // 날갯짓 4칸 (아이폰에서도 넘어가게 직접 넘겨요)
    setTimeout(() => { clearInterval(flap); layer.remove(); }, 1600);
    toast(`${vampFree() ? '주인 잃은 박쥐들!' : F && vampHere(fn) ? '묘티스몬의 박쥐 떼!' : '박쥐 떼!'} ${row ? `${i + 1}번째 가로줄` : `${i + 1}번째 세로줄`}이 ${BAT_DARK}수 동안 보석에 갇혀요`);
  }

  // ============ 모래 함정 ============
  // F.sand 수마다 빈 칸 하나에 모래 더미 (SAND_LEFT 수 동안 돌처럼 막혀요). 한 수 전에 떨어질 칸을 골라 반짝여 알려 줘요
  const emptyCells = () => { const m = cellMap(), out = []; for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!m[r][c] && !isStone(r, c)) out.push(key(r, c)); return out; };
  function sandTick() {
    let ch = false;
    sands.forEach((l, k) => { if (l <= 1) sands.delete(k); else sands.set(k, l - 1); ch = true; });
    if (ch) drawSand();
  }
  function sandStep() {
    const ph = moves % F.sand;
    if (ph === F.sand - 1 && sands.size < SAND_MAX) {   // 다음 수에 떨어질 칸 미리 고르기
      const em = emptyCells();
      sandNext = em.length ? em[Math.floor(rand() * em.length)] : -1;
      if (sandNext >= 0) { toast('모래가 흘러내리는 소리… 모래알이 떨어지는 칸을 조심해요'); sfx('sand', 0); }
      drawSand();
    } else if (ph === 0 && sandNext >= 0) {
      const em = emptyCells();
      let k = sandNext; sandNext = -1;
      if (!em.includes(k)) k = em.length ? em[Math.floor(rand() * em.length)] : -1;   // 그 칸에 타일이 들어왔으면 다른 빈 칸
      if (k >= 0) { sands.set(k, SAND_LEFT); sandNew = k; sandFx(k); sfx('sand', 1); }
      drawSand();
    }
  }
  // 모래 더미·예고 칸 그리기 (칸 위 층 .pyr-sand)
  function drawSand() {
    const inner = $('pyrBoard').querySelector('.board__inner');
    inner.querySelectorAll('.pyr-sand').forEach((e) => { if (!e.classList.contains('pyr-sand--fall')) e.remove(); });
    const put = (k, cls, l) => {
      const e = document.createElement('i'); e.className = 'pyr-sand ' + cls;
      e.style.setProperty('--r', Math.floor(k / SIZE)); e.style.setProperty('--c', k % SIZE);
      if (l) e.dataset.l = l;
      inner.appendChild(e);
    };
    sands.forEach((l, k) => put(k, 'pyr-sand--pile' + (k === sandNew ? ' pyr-sand--new' : ''), l));
    sandNew = -1;
    if (sandNext >= 0) {   // 떨어질 칸: 천장 틈에서 모래알이 졸졸 + 바닥에 작은 모래 (다음 수에 와르르)
      put(sandNext, 'pyr-sand--warn');
      const w = inner.lastChild;
      w.appendChild(document.createElement('s'));
      [[-3, 0], [2, -0.3], [-1, -0.6], [4, -0.85], [-5, -0.45]].forEach(([x, d]) => { const g = document.createElement('i'); g.style.setProperty('--x', x + 'px'); g.style.setProperty('--d', d + 's'); w.appendChild(g); });
      w.appendChild(document.createElement('b'));
    }
  }
  function sandFx(k) {
    const inner = $('pyrBoard').querySelector('.board__inner');
    const e = document.createElement('i'); e.className = 'pyr-sand pyr-sand--fall';
    e.style.setProperty('--r', Math.floor(k / SIZE)); e.style.setProperty('--c', k % SIZE);
    const im = document.createElement('i'); e.appendChild(im);   // 쏟아지는 모래 4칸 (sand-fall.webp, 아이폰에서도 넘어가게 직접 넘겨요)
    inner.appendChild(e);
    let f = 0; const t = setInterval(() => { f = Math.min(3, f + 1); frame(im, f, 4); }, 140);
    setTimeout(() => { clearInterval(t); e.remove(); }, 700);
  }

  // ============ 모래시계 ============
  function stopClock() { clearInterval(timer); timer = null; }
  function startClock() {
    t0 = Date.now(); stopClock();
    timer = setInterval(() => {
      if (!$('screen-pyrplay').classList.contains('active')) { stopClock(); if (!over) startFloor(fn); return; }   // 화면을 나가면 그 판은 처음부터
      updateHud();
      if (leftSecs() <= 0 && !locked) fail('시간 끝!');
    }, 250);
  }
  const leftSecs = () => Math.max(0, F.secs + extra.secs - (t0 ? Math.floor((Date.now() - t0) / 1000) : 0));

  // ============ 화면 ============
  function applyUI() {
    $('pyrTitle').textContent = `${isSky(fn) ? '하늘 계단' : '피라미드'} ${fn}층`;
    const rs = rulesOf(F);
    $('pyrHint').textContent = `${F.boss ? '보스 · ' : ''}${F.name} · ${F.goal} 만들기${rs.length ? ' · ' + rs.join(' · ') : ''}`;
    const sc = $('screen-pyrplay'); sc.classList.toggle('pyr-boss', !!F.boss); sc.classList.toggle('pyr-sky', isSky(fn));
    drawMageBtn(); drawBagBtn();
  }
  function updateHud() {
    if (!F) return;
    $('pyrFloor').textContent = `${fn}층`;
    $('pyrGoal').textContent = F.goal;
    const box = $('pyrLeft').parentNode;
    if (F.secs) {
      const l = leftSecs();
      $('pyrLeftLbl').textContent = '남은 시간';
      $('pyrLeft').textContent = `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`;
      box.classList.toggle('hud__box--low', l <= 15);
    } else if (F.moves) {
      const l = Math.max(0, F.moves + extra.moves - moves);
      $('pyrLeftLbl').textContent = '남은 수';
      $('pyrLeft').textContent = l;
      box.classList.toggle('hud__box--low', l <= 15);
    } else {
      $('pyrLeftLbl').textContent = '움직인 수';
      $('pyrLeft').textContent = moves;
      box.classList.remove('hud__box--low');
    }
    $('pyrGoal').parentNode.classList.toggle('pyr-goal--near', maxTile * 2 >= F.goal);
  }
  let toastT = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

  function win() {
    over = true; stopClock();
    const first = fn > (S.top | 0);
    const redeem = !first && isSkip(fn);   // 파라오가 열어 준 층을 직접 깼어요
    const prev = S.clr[fn];
    if (S.fails) delete S.fails[fn];
    if (redeem) delete S.skip[fn];
    S.top = Math.max(S.top | 0, fn);
    let star = 0;
    if (!isSky(fn)) star = F.secs ? (leftSecs() >= F.secs * 0.3 ? 3 : leftSecs() >= F.secs * 0.12 ? 2 : 1) : (moves <= PAR[fn - 1] ? 3 : moves <= par2(fn) ? 2 : 1);
    const oldStar = starOf(fn);
    S.clr[fn] = { m: prev && prev.m ? Math.min(prev.m, moves) : moves, at: Date.now(), s: Math.max((prev && prev.s) | 0, star) };
    S.cur = null; save();
    try { window.dispatchEvent(new CustomEvent('pyramid:clear', { detail: { floor: fn, moves, first } })); } catch (e) { /* 무시 */ }
    try { if (xpGain) window.dispatchEvent(new CustomEvent('game2048:xp', { detail: { score: xpGain, kind: 'pyramid' } })); } catch (e) { /* 무시 */ }
    xpGain = 0;
    // 처음 깬 층이면 계정에 남기고 보상을 받아요 (못 남기면 다음에 피라미드에 들어올 때 다시)
    const t = first ? TREASURES.find((k) => k.floor === fn) : null;
    showReward(first ? rewardText(fn) : '', t);
    if (first && !isSky(fn)) { $('pyrMReward').hidden = false; $('pyrMRewardList').textContent += ' · 📖 탐험 일기 한 장'; }
    if (first && BANDAGE.includes(fn)) { $('pyrMReward').hidden = false; const k = pieces(); $('pyrMRewardList').textContent += ` · 아무무의 붕대 조각 (${k}/${BANDAGE.length})`; }
    if (redeem) {
      const full = rewardOf(fn).gold, rest = full - Math.floor(full / 2);
      $('pyrMReward').hidden = false;
      $('pyrMRewardText').textContent = '이번엔 직접 문을 열었어요! 횃불이 금빛으로 바뀌어요';
      $('pyrMRewardList').textContent = `남은 보상: ${rest}골드`;
      if (G() && G().pyramidRedeem) G().pyramidRedeem(fn, rest).then((g) => { if (g) toast(`피라미드 보상: ${g}골드`); }).catch(() => { $('pyrMRewardNote').textContent = '인터넷이 연결되면 보상이 들어와요'; skips()[fn] = 1; save(); });
    }
    if (first) {
      const p = syncAccount();
      if (p) p.then((got) => { if (!got && fn > accTop()) $('pyrMRewardNote').textContent = '인터넷이 연결되면 보상이 들어와요'; });
    }
    sfx('win'); try { if (window.AppSound) window.AppSound.buzz([40, 40, 120]); } catch (e) { /* 무시 */ }
    const next = fn + 1 <= MAXF() ? floorOf(fn + 1) : null;
    if (star) setTimeout(starSync, 600);
    showModal(true, `${fn}층 돌파!`,
      (star ? `<span class="pyr-mstar" style="--k:${star}">${[1, 2, 3].map((i) => `<i class="${i <= star ? 'on' : ''}">★</i>`).join('')}</span>${star > oldStar && oldStar ? '<small class="pyr-mstar__new">별 새 기록!</small>' : ''}` : '') +
      `${moves}수 만에 ${F.goal}을 만들었어요${prev && prev.m ? `<br>이 층 최고 기록 <b>${Math.min(prev.m, moves)}수</b>` : ''}`,
      next ? (first ? `${isSky(fn + 1) ? '아템' : '모카'}${isSky(fn + 1) ? '이' : '가'} ${fn + 1}층으로 가는 계단을 찾았어요!` : '') : '지금 만든 층은 여기까지예요. 더 높은 층은 곧 열려요!',
      next ? '계단 오르기' : '');
    if (next) climbTo = fn + 1;
    undo = null;
    if (F.bats && vampHere(fn) && fn !== VAMP_LAIR) setTimeout(() => toast(`묘티스몬: "${pick(VP.clear)}"`), 900);   // 박쥐 층을 깨면 분해하는 한마디
    if (fn === VAMP_LAIR && first) { $('pyrMReward').hidden = false; $('pyrMRewardList').textContent += ' · 묘티스몬을 물리쳤어요!'; }
    if (fn === FLOORS.length && !S.ending) { endPending = true; $('pyrMMain').textContent = '엔딩 보기'; $('pyrMMain').hidden = false; $('pyrMNote').textContent = '모카가 드디어 꼭대기에 닿았어요!'; }
  }
  let endPending = false;
  function fail(why) {
    if (over) return;
    over = true; stopClock();
    try { if (xpGain) window.dispatchEvent(new CustomEvent('game2048:xp', { detail: { score: xpGain, kind: 'pyramid' } })); } catch (e) { /* 무시 */ }
    xpGain = 0;
    S.cur = null;
    sfx('over');
    // 아직 못 깬 층에서 연속으로 실패하면 잊혀진 파라오가 나타나요 (일반 3번 · 보스 5번)
    undo = null;
    const fresh = fn > (S.top | 0) && !isSky(fn), need = F.boss ? RESCUE.boss : RESCUE.normal;   // 하늘 계단(51층~)엔 파라오가 안 나와요 (견습 마법사가 대신)
    let k = 0;
    if (fresh) { S.fails = S.fails || {}; k = S.fails[fn] = (S.fails[fn] | 0) + 1; }
    save();
    const top = S.top | 0, phOk = phReady();
    const note = (top ? `모카가 오른 최고 ${top}층 기록은 그대로예요. 이 층만 처음부터 다시 해요.` : '같은 층을 처음부터 다시 도전해요.') + ' 시작 배치와 나오는 타일 순서는 늘 같아요.'
      + (fresh && phOk && k === need - 1 ? ' …어디선가 오래된 기운이 느껴져요.' : '')
      + (fresh && !phOk && k >= need ? ' 잊혀진 파라오는 오늘 이미 힘을 썼어요. 아침 6시가 지나면 다시 나타나요.' : '');
    showModal(false, why, `목표 <b>${F.goal}</b> · 만든 가장 큰 타일 <b>${maxTile}</b> · ${moves}수`, note, '다시 도전');
    if (fresh && phOk && k >= need) setTimeout(() => { if (over && $('pyrModal').classList.contains('show')) pharaoh(); }, 900);
  }


  // ============ 견습 마법사 (하늘 계단 도우미) ============
  // 하루 MAGE_DAY 번(아침 6시에 다시 채워져요, 받은 수는 기기 S.mage {d, n}). 판 위 버튼 → 보석 깨기(박쥐 보석·모래 더미 모두 풀기) 또는 되돌리기(바로 전 한 수)
  // 그림: images/pyramid/mage.webp(얼굴 320) · mage-cast.webp(4칸: 날아오기·지팡이 들기·휘두르기·윙크)
  const MAGE_DAY = 3;
  let undo = null, mageBusy = false;
  const mageLeft = () => Math.max(0, MAGE_DAY - (S.mage && S.mage.d === today() ? S.mage.n | 0 : 0));
  const MG = {
    hello: ['왕님! 견습 마법사 등장이에요~ 뭐 도와드릴까요?', '부르셨어요, 왕님? 오늘도 반짝반짝 힘내요!', '헤헤, 제 마법이 필요하신 거죠? 맡겨 주세요!'],
    empty: '으앙… 오늘 마력은 다 써 버렸어요. 내일 아침에 꼭 다시 올게요, 왕님!',
    gem: '반짝반짝~ 보석아, 모래야, 다 사라져라! 얍!',
    undo: '시간아 시간아, 딱 한 걸음만 뒤로~! 얍!',
    done: ['헤헤, 성공이에요! 왕님 화이팅!', '짠! 어때요, 저 꽤 늘었죠?', '왕님이라면 꼭대기까지 갈 수 있어요!']
  };
  function snapshot() { return { tiles: tiles.map((t) => ({ v: t.v, r: t.r, c: t.c, w: t.w, d: t.d })), sands: [...sands], sn: sandNext, moves, rng, max: maxTile }; }
  function restore(sn) {
    $('pyrTiles').textContent = ''; tiles = []; maxTile = 0;
    sn.tiles.forEach((t) => makeTile(t.v, t.r, t.c, t.w, '', t.d));
    sands = new Map(sn.sands); sandNext = sn.sn; moves = sn.moves; rng = sn.rng; maxTile = Math.max(maxTile, sn.max);
    drawSand(); updateHud(); saveCur();
  }
  function drawMageBtn() {
    const b = $('pyrMage'); if (!b) return;
    b.hidden = !(F && isSky(fn));
    $('pyrMageN').textContent = `${mageLeft()}/${MAGE_DAY}`;
    b.classList.toggle('is-empty', !mageLeft());
  }
  function mageSay(t) { $('pyrMgLine').textContent = t; }
  function mageOpen() {
    if (over || mageBusy || !isSky(fn)) return;
    const box = $('pyrMg'); box.hidden = false; box.className = 'pyr-mg';
    const left = mageLeft(), canGem = tiles.some((t) => t.d > 0) || sands.size > 0 || sandNext >= 0;
    mageSay(left ? MG.hello[Math.floor(Math.random() * MG.hello.length)] : MG.empty);
    $('pyrMgGem').disabled = !left || !canGem; $('pyrMgUndo').disabled = !left || !undo;
    $('pyrMgGem').hidden = $('pyrMgUndo').hidden = !left;
    $('pyrMgLeft').textContent = `오늘 남은 마법 ${left}번`;
    sfx('click');
  }
  function mageClose(now) {
    const box = $('pyrMg'); if (!box || box.hidden) return;
    if (now === true || calm()) { box.hidden = true; mageBusy = false; return; }
    box.classList.add('is-out'); setTimeout(() => { box.hidden = true; box.className = 'pyr-mg'; }, 260);
  }
  // 마법: 대화창을 닫고 판 위로 마법사가 날아와 지팡이를 휘둘러요 → 별가루 → 효과
  function mageCast(kind) {
    if (mageBusy || over || !mageLeft()) return;
    if (kind === 'undo' && !undo) return;
    mageBusy = true;
    mageSay(MG[kind]);
    $('pyrMgGem').disabled = $('pyrMgUndo').disabled = true;
    S.mage = { d: today(), n: (S.mage && S.mage.d === today() ? S.mage.n | 0 : 0) + 1 }; save();
    const go = () => {
      if (kind === 'gem') { tiles.forEach((t) => { if (t.d > 0) { t.d = 0; paint(t); } }); sands.clear(); sandNext = -1; drawSand(); }
      else if (undo) { restore(undo); undo = null; }
      saveCur(); drawMageBtn();
      toast(MG.done[Math.floor(Math.random() * MG.done.length)]);
    };
    setTimeout(() => {
      mageClose(true);
      const inner = $('pyrBoard').querySelector('.board__inner');
      const fx = document.createElement('div'); fx.className = 'pyr-cast' + (calm() ? ' is-calm' : '');
      const who = document.createElement('i'); fx.appendChild(who);
      const burst = document.createElement('b'); fx.appendChild(burst);
      inner.appendChild(fx);
      sfx('seal', 1);
      const steps = calm() ? [[0, 3]] : [[0, 0], [420, 1], [820, 2], [1300, 3]];
      steps.forEach(([ms, i]) => setTimeout(() => { frame(who, i, 4); if (i === 2) { fx.classList.add('is-burst'); sfx('pharaoh'); go(); } }, ms));
      if (calm()) go();
      setTimeout(() => { fx.remove(); mageBusy = false; }, calm() ? 900 : 2000);
    }, calm() ? 300 : 900);
  }

  // ============ 잊혀진 파라오의 구원 ============
  // 봉인이 풀리며 나타나 그 층을 열어 줘요(건너뛰기). 그 층은 첫 골드 반, 보물은 그대로, 푸른 횃불(floor-blue). 나중에 직접 깨면 금빛 + 남은 골드
  // 그림 images/pyramid/pharaoh.webp (정사각 초상 한 장 — 바꾸려면 같은 이름으로 덮어쓰기)
  const RESCUE = { normal: 3, boss: 5 };
  // 하루에 한 번만 층을 넘겨 줘요 (받은 날을 기기에 S.phDay 로, 하루는 아침 6시에 바뀌어요 = gold.js dayKey). '한 번 더 해 볼게요'는 안 셈
  const today = () => { try { return G().dayKey(); } catch (e) { return new Date().toDateString(); } };
  const phReady = () => S.phDay !== today();
  const PH = {
    hello: ['기다려라, 작은 여행자여. 이 피라미드에 잠든 왕… 이름조차 잊혀진 자가 바로 나다.', '또 만났군, 모카. 네 발걸음이 멈추는 걸 보고 잠에서 깨어났다.'],
    offer: '네 발걸음이 멈추는 걸 더는 볼 수 없군. 이 층의 문은 내가 열어 주마!',
    yes: ['봉인된 문이여, 왕의 이름으로 명한다. 열려라!', '잊지 마라. 길을 연 건 나지만, 계단을 오르는 건 너 자신이다.'],
    no: '훗… 좋은 눈빛이다. 그 마음이 있는 한 넌 지지 않는다.',
    lore: [   // 만날 때마다 한 줄씩 이어지는 이야기 (50층 엔딩에서 이름을 되찾아요)
      '내 이름은 모래에 묻혀 버렸다. 꼭대기의 왕관만이 그것을 기억하고 있지.',
      '이 피라미드는 원래 나의 집이었다. 지금은 나를 가둔 감옥이 되었지만.',
      '모카, 너와 함께라면… 잃어버린 기억의 조각을 되찾을 수 있을 것 같다.',
      '고양이 여신의 가면… 그 눈빛을 본 적이 있다. 아주 오래전에.',
      '꼭대기에 닿으면, 내 이름을 불러 다오. 그때 이 봉인도 끝이 난다.'
    ]
  };
  let phT = [];
  const phLater = (ms, fn2) => { phT.push(setTimeout(fn2, ms)); };
  function phSay(text) {
    const el = $('pyrPhLine'); el.textContent = '';
    if (calm()) { el.textContent = text; return; }
    let i = 0; const chars = [...text];
    const tick = () => { el.textContent = chars.slice(0, ++i).join(''); if (i < chars.length) phLater(28, tick); };
    tick();
  }
  function pharaoh() {
    const box = $('pyrPh'); if (!box) return;
    phT.forEach(clearTimeout); phT = [];
    S.ph = (S.ph | 0) + 1; save();
    const met = S.ph;
    box.hidden = false; box.className = 'pyr-ph';
    $('pyrPhBtns').hidden = true; $('pyrPhLine').textContent = '';
    $('pyrPhFace').src = './images/pyramid/pharaoh.webp';
    const slow = calm() ? 0.25 : 1;
    sfx('seal', 0);   // 봉인이 흔들리는 낮은 울림
    phLater(60, () => box.classList.add('is-seal'));
    phLater(1500 * slow, () => { box.classList.add('is-break'); sfx('seal', 1); try { if (window.AppSound) window.AppSound.buzz([30, 30, 80]); } catch (e) { /* 무시 */ } });   // 쩡! 봉인이 깨져요
    phLater(1900 * slow, () => { box.classList.add('is-open'); sfx('pharaoh'); });   // 빛 속에서 파라오가 나타나요
    phLater(2500 * slow, () => phSay(PH.hello[met > 1 ? 1 : 0]));
    phLater(2500 * slow + 3200, () => {
      const lore = PH.lore[(met - 1) % PH.lore.length];
      phSay(`${lore} ${PH.offer}`);
      phLater(1400, () => { $('pyrPhBtns').hidden = false; });
    });
  }
  function phClose(ms) { phLater(ms, () => { const box = $('pyrPh'); box.classList.add('is-out'); phLater(calm() ? 200 : 500, () => { box.hidden = true; box.className = 'pyr-ph'; }); }); }
  function phYes() {
    $('pyrPhBtns').hidden = true;
    phSay(PH.yes[0]);
    $('pyrPh').classList.add('is-bless'); sfx('seal', 1);
    phLater(2200, () => phSay(PH.yes[1]));
    phLater(4600, () => {
      skipFloor();
      phClose(0);
    });
  }
  function phNo() {
    $('pyrPhBtns').hidden = true;
    phSay(PH.no);
    if (S.fails) { S.fails[fn] = Math.max(0, (S.fails[fn] | 0) - 2); save(); }   // 두 번 더 실패하면 다시 나타나요
    phClose(2200);
  }
  // 이 층을 넘겨요: 통과로 치고(푸른 횃불) 다음 층 계단으로
  function skipFloor() {
    if (!(fn > (S.top | 0))) return;
    S.top = fn; skips()[fn] = 1; S.phDay = today();
    if (S.fails) delete S.fails[fn];
    S.cur = null; save();
    try { window.dispatchEvent(new CustomEvent('pyramid:clear', { detail: { floor: fn, moves: 0, first: true, skip: true } })); } catch (e) { /* 무시 */ }
    syncAccount();
    climbTo = fn + 1 <= MAXF() && floorOf(fn + 1) ? fn + 1 : 0;
    $('pyrModal').classList.remove('show');
    const b = document.querySelector('#screen-pyrplay [data-back]'); if (b) b.click();
  }
  // ============ 피라미드 주민 (사막 상인 · 블랙 매지션 · 아무무) ============
  // 대화창은 하나(#pyrNpc)를 같이 써요. who 로 색과 그림이 바뀌어요. 그림: images/pyramid/merchant·magician·mummy·mummy-smile(초상 320) · floor-shop·magician-door(뒤 배경)
  const NPC = {
    merchant: { name: '페넥 할멈', face: 'merchant', scene: 'floor-shop' },
    magician: { name: '블랙 매지션', face: 'magician', scene: 'magician-door' },
    mummy: { name: '아무무', face: 'mummy', scene: '' },
    bag: { name: '모카의 가방', face: '', scene: '' },
    diary: { name: '모카의 탐험 일기', face: 'diary', scene: '' },
    vampire: { name: '묘티스몬', face: 'vampire', scene: '' }
  };
  let npcT = [], npcWho = '';
  const npcLater = (ms, f) => { npcT.push(setTimeout(f, ms)); };
  function npcSay(text, sub) {
    npcT.forEach(clearTimeout); npcT = [];
    const el = $('pyrNpcLine'); el.textContent = '';
    $('pyrNpcSub').textContent = sub || '';
    if (calm()) { el.textContent = text; return; }
    let i = 0; const chars = [...text];
    const tick = () => { el.textContent = chars.slice(0, ++i).join(''); if (i < chars.length) npcLater(24, tick); };
    tick();
  }
  // btns: [{ t: 글자, sub: 작은 글자, main: 강조, dis: 못 누름, fn }]
  function npcBtns(list) {
    const box = $('pyrNpcBtns'); box.textContent = '';
    list.forEach((b) => {
      const x = document.createElement('button'); x.type = 'button';
      x.className = 'btn' + (b.main ? '' : ' btn--sub') + (b.wide ? ' is-wide' : '');
      x.textContent = b.t;
      if (b.sub) { const sm = document.createElement('small'); sm.textContent = b.sub; x.appendChild(sm); }
      x.disabled = !!b.dis;
      x.addEventListener('click', () => { sfx('click'); b.fn(); });
      box.appendChild(x);
    });
  }
  function npcOpen(who, opt) {
    const d = NPC[who], box = $('pyrNpc'); if (!box || !d) return;
    npcWho = who;
    box.hidden = false; box.className = 'pyr-npc pyr-npc--' + who;
    const sc = $('pyrNpcScene'); sc.style.backgroundImage = d.scene ? `url("./images/pyramid/${d.scene}.webp")` : ''; sc.hidden = !d.scene;
    const face = $('pyrNpcFace'); face.hidden = !d.face;
    if (d.face) face.src = `./images/pyramid/${(opt && opt.face) || d.face}.webp`;
    $('pyrNpcName').textContent = d.name;
    npcBtns([]);
  }
  function npcClose(now) {
    const box = $('pyrNpc'); if (!box || box.hidden) return;
    npcT.forEach(clearTimeout); npcT = []; npcWho = '';
    if (now === true || calm()) { box.hidden = true; return; }
    box.classList.add('is-out'); setTimeout(() => { if (box.classList.contains('is-out')) { box.hidden = true; box.className = 'pyr-npc'; } }, 260);
  }
  const npcOn = () => { const b = $('pyrNpc'); return !!(b && !b.hidden && !b.classList.contains('is-out')); };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---- 사막 상인 페넥 할멈: 15·25·35·45층 앞 쉼터. 산 물건은 가방에 들어가요(기기에 S.bag, 모두 합쳐 BAG_MAX 개). 아무 층에서나 한 번씩 써요
  const SHOP_FLOORS = [15, 25, 35, 45], BAG_MAX = 3;
  const GOODS = [
    { id: 'undo', em: '↶', name: '되돌리기 부적', price: 150, desc: '바로 전 한 수를 되돌려요' },
    { id: 'bat', em: '🔔', name: '박쥐 쫓는 방울', price: 120, desc: '보라 보석에 갇힌 타일을 모두 풀어요' },
    { id: 'sand', em: '🧹', name: '모래 빗자루', price: 120, desc: '쌓인 모래와 떨어질 모래를 쓸어 내요' },
    { id: 'time', em: '⏳', name: '모래시계 조각', price: 150, desc: '시간 층은 +30초, 수 제한 층은 +20수' }
  ];
  const MC = {
    first: '어이구, 고양이 손님이네. 이런 데까지 올라오다니 기특하구먼. 이 앞은 험하다우. 할멈 물건 좀 보고 가겠수?',
    hello: ['또 왔구먼. 할멈 물건은 다 진짜배기라우.', '어서 오라우. 오늘은 뭘 챙겨 가겠수?', '박쥐 소리가 요란하더니, 손님이 온 거였구먼. 헤헤.'],
    buy: ['옳지, 잘 골랐수. 가방에 넣어 두라우. 아무 층에서나 한 번 쓸 수 있다우.', '에누리는 없지만 효과는 확실하다우. 헤헤.'],
    poor: '에구, 골드가 모자라구먼. 외상은 안 된다우.',
    full: '가방이 꽉 찼구먼. 쓰고 나서 다시 오라우.',
    off: '인터넷이 끊겼나 보구먼. 장사는 이따 하자우.',
    bye: '조심히 올라가라우. 할멈은 늘 여기 있수.'
  };
  const bag = () => (S.bag = S.bag || {});
  const bagN = () => GOODS.reduce((a, g) => a + (bag()[g.id] | 0), 0);
  const shopAt = (n) => SHOP_FLOORS.includes(n) && unlocked(n);
  function shopOpen(first) {
    npcOpen('merchant');
    if (first) { S.shopMet = 1; save(); }
    npcSay(first ? MC.first : pick(MC.hello), `가방 ${bagN()}/${BAG_MAX} · 내 골드 ${G() ? G().gold : 0}`);
    drawShop();
  }
  function drawShop() {
    const full = bagN() >= BAG_MAX;
    npcBtns(GOODS.map((g) => ({ t: `${g.em} ${g.name} · ${g.price}골드`, sub: `${g.desc}${bag()[g.id] ? ` (가방에 ${bag()[g.id]}개)` : ''}`, main: true, wide: true, dis: full, fn: () => shopBuy(g) }))
      .concat([{ t: '다음에 올게요', wide: true, fn: () => { npcSay(MC.bye); npcBtns([]); npcLater(1400, () => npcClose()); } }]));
  }
  let buying = false;
  async function shopBuy(g) {
    if (buying) return;
    if (bagN() >= BAG_MAX) { npcSay(MC.full); return; }
    if (!G() || (G().gold | 0) < g.price) { npcSay(MC.poor, `내 골드 ${G() ? G().gold : 0}`); return; }
    buying = true;
    try { await G().pay(g.price); }
    catch (e) { buying = false; npcSay(/모자라/.test(e && e.message) ? MC.poor : MC.off); return; }
    buying = false;
    bag()[g.id] = (bag()[g.id] | 0) + 1; save();
    sfx('bell');
    npcSay(pick(MC.buy), `가방 ${bagN()}/${BAG_MAX} · 내 골드 ${G().gold}`);
    drawShop();
  }

  // ---- 가방 (판 위 버튼): 가게 물건 + 블랙 매지션의 가호
  function bagCan(id) {
    if (over || !F) return false;
    if (id === 'undo' || id === 'bless') return !!undo;
    if (id === 'bat') return tiles.some((t) => t.d > 0);
    if (id === 'sand') return sands.size > 0 || sandNext >= 0;
    if (id === 'time') return !!(F.secs || F.moves);
    return false;
  }
  function drawBagBtn() {
    const b = $('pyrBag'); if (!b) return;
    const n = bagN() + bless;
    b.hidden = !(F && n);
    $('pyrBagN').textContent = n;
  }
  function bagOpen() {
    if (over || !F || locked) return;
    npcOpen('bag');
    npcSay(bless ? '블랙 매지션의 가호가 함께해요. 필요할 때 꺼내 써요.' : '할멈에게 산 물건이 들어 있어요. 이 판에서 한 번씩 쓸 수 있어요.');
    const list = [];
    if (bless) list.push({ t: '🔮 마법사의 가호 · 되돌리기', sub: undo ? '이 보스 판에서 한 번, 바로 전 수로' : '한 수 움직인 뒤에 쓸 수 있어요', main: true, wide: true, dis: !bagCan('bless'), fn: () => bagUse('bless') });
    GOODS.forEach((g) => { if (bag()[g.id]) list.push({ t: `${g.em} ${g.name} ×${bag()[g.id]}`, sub: bagCan(g.id) ? g.desc : g.id === 'time' ? '시간·수 제한 층에서만 써요' : g.id === 'undo' ? '한 수 움직인 뒤에 쓸 수 있어요' : '지금은 쓸 데가 없어요', main: true, wide: true, dis: !bagCan(g.id), fn: () => bagUse(g.id) }); });
    list.push({ t: '닫기', wide: true, fn: () => npcClose() });
    npcBtns(list);
  }
  function bagUse(id) {
    if (!bagCan(id)) return;
    if (id === 'bless') bless = 0; else { bag()[id] = Math.max(0, (bag()[id] | 0) - 1); if (!bag()[id]) delete bag()[id]; }
    if (id === 'undo' || id === 'bless') { restore(undo); undo = null; toast(id === 'bless' ? '보랏빛 마법이 시간을 한 수 되돌렸어요' : '부적이 반짝! 한 수 되돌렸어요'); }
    else if (id === 'bat') { tiles.forEach((t) => { if (t.d > 0) { t.d = 0; paint(t); } }); toast('딸랑! 박쥐 보석이 깨졌어요'); }
    else if (id === 'sand') { sands.clear(); sandNext = -1; drawSand(); toast('싹싹! 모래를 쓸어 냈어요'); }
    else if (id === 'time') { if (F.secs) { extra.secs += 30; toast('모래시계 조각: 30초 늘었어요'); } else { extra.moves += 20; toast('모래시계 조각: 20수 늘었어요'); } }
    sfx('undo');
    save(); saveCur(); updateHud(); drawBagBtn();
    npcClose();
  }

  // ---- 블랙 매지션: 피라미드 보스 층(10·20·30·40·50) 문 앞에서 수수께끼. 맞히면 그 보스 판마다 '가호'(되돌리기 1번). 한 번 맞힌 층은 다음부터 바로 가호
  const RIDDLES = {
    10: { q: '같은 숫자 타일 두 개가 만나면 어떻게 되는가?', a: ['하나로 합쳐져 두 배가 된다', '둘 다 사라진다', '작은 쪽만 남는다'] },
    20: { q: '64와 64가 만나면 무엇이 되는가?', a: ['128', '96', '256'] },
    30: { q: `쏟아진 모래 더미는 몇 수가 지나야 흘러내리는가?`, a: [`${SAND_LEFT}수`, '1수', '10수'] },
    40: { q: '박쥐 떼가 휩쓸고 간 줄의 타일은 무엇에 갇히는가?', a: ['보라 보석', '붕대', '모래'] },
    50: { q: '마지막 문이다. 1024 하나를 만들려면 512가 몇 개 필요한가?', a: ['2개', '4개', '3개'] }
  };
  const MM = {
    hello: '멈춰라, 작은 여행자여. 이 문 너머는 왕께서 남기신 시험의 방. 지혜를 보여라.',
    right: '훌륭하다. 왕께서도 기뻐하시겠군. 마법사의 가호를 내리마. 이 방에서 한 번, 시간을 되돌릴 수 있다.',
    wrong: (a) => `아쉽군. 답은 '${a}'였다. 문은 열어 주마. 다시 찾아오면 가호를 내리지.`,
    again: '다시 왔군. 약속대로 가호를 내리마. 망설이지 말고 나아가라.',
    vamp: '…조심하라. 위층 박쥐의 둥지에 어둠의 군주 묘티스몬이 기다린다. 왕의 피라미드를 제 성이라 우기는 자다.'
  };
  const rdDone = (n) => !!(S.rd && S.rd[n]);
  let rdPass = false;
  const needRiddle = (n) => !!(RIDDLES[n] && !isSky(n) && unlocked(n) && !(S.cur && S.cur.f === n));
  function riddleOpen(n) {
    const r = RIDDLES[n];
    npcOpen('magician');
    npcSay(MM.hello);
    // 보기 순서는 층마다 정해진 대로 섞어요
    let h = hashSeed('rd' + n); const opts = r.a.map((t, i) => ({ t, ok: i === 0 }));
    for (let i = opts.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    npcLater(calm() ? 200 : 2200, () => {
      npcSay(r.q);
      npcBtns(opts.map((o) => ({ t: o.t, main: true, wide: true, fn: () => riddleAns(n, o.ok, r.a[0]) })));
    });
  }
  function riddleAns(n, ok, ans) {
    npcBtns([]);
    if (ok) { S.rd = S.rd || {}; S.rd[n] = 1; save(); sfx('pharaoh'); $('pyrNpc').classList.add('is-bless'); }
    else sfx('over');
    npcSay(ok ? MM.right : MM.wrong(ans), n === 40 && !vampFree() ? MM.vamp : '');
    npcBtns([{ t: '문으로 들어가기', main: true, wide: true, fn: () => { npcClose(true); enterFloor(n); } }]);
  }
  function enterFloor(n) { rdPass = true; view = n; $('pyrEnter').click(); rdPass = false; }

  // ---- 아무무: 5층을 깨면 만나요. 붕대 층 8곳을 처음 깰 때마다 붕대 조각(따로 저장 없이 깬 층으로 세요). 다 모으면 웃는 얼굴 + 커피바에 가끔 놀러 와요(계정 'pyr:mummy')
  const BANDAGE = [8, 13, 18, 24, 29, 33, 43, 48];
  const pieces = () => BANDAGE.filter((k) => isDone(k)).length;
  const mm = () => (S.mm = S.mm || {});   // { met, seen: 본 조각 수, done }
  const MU = {
    intro: ['…훌쩍. 누, 누구야…? 나… 나쁜 미라 아니야…', '내 붕대가 다 풀려서… 피라미드 여기저기로 날아가 버렸어. 혼자서는… 못 찾겠어…', '정말…? 같이 찾아 줄 거야…? …고마워. 나, 여기서 기다릴게…'],
    piece: ['어…! 내 붕대다…! …고마워. 따뜻해…', '두 개째야… 누가 이렇게 도와준 거, 처음이야…', '있잖아… 나랑… 친구 해 줄 수 있어…?', '벌써 반이나 모였어…! 나, 조금 덜 무서워졌어.', '모카는 왜 피라미드에 왔어…? 커피바…? 거기… 따뜻한 곳이야?', '붕대가 감기니까 몸이 가벼워져. 신기해…', '하나만 더…! 두근두근해…'],
    wait: (k) => `…다음 붕대는 ${k}층 어딘가에 떨어져 있을 것 같아… 붕대 감긴 타일이 있는 층이야…`,
    done: ['다 모였어…! 봐, 나 이제 안 울어! …헤헤.', '모카, 친구 해 줘서 고마워. 나… 가끔 커피바에 놀러 가도 돼?', '약속이야…! 커피 냄새 따라서 놀러 갈게!'],
    after: ['헤헤… 붕대가 반짝반짝해. 커피바에서 또 만나!', '나 이제 하나도 안 무서워. 모카 덕분이야.']
  };
  function mummyTalk(lines, face, end) {
    npcOpen('mummy', { face });
    let i = 0;
    const next = () => {
      npcSay(lines[i]);
      const last = i === lines.length - 1;
      npcBtns([{ t: last ? (end ? end.t : '또 올게!') : '응…', main: true, wide: true, fn: () => { if (last) { npcClose(); if (end) end.fn(); } else { i++; next(); } } }]);
    };
    next();
  }
  function mummyIntro() {
    mm().met = 1; mm().seen = pieces(); save();
    npcOpen('mummy');
    npcSay(MU.intro[0]);
    npcBtns([{ t: '괜찮아, 무슨 일이야?', main: true, wide: true, fn: () => {
      npcSay(MU.intro[1]);
      npcBtns([{ t: '내가 찾아 줄게!', main: true, wide: true, fn: () => { npcSay(MU.intro[2], `붕대 조각 ${pieces()}/${BANDAGE.length} · 붕대 층을 처음 깰 때마다 하나씩`); npcBtns([{ t: '조금만 기다려!', main: true, wide: true, fn: () => npcClose() }]); drawMummy(); } }]);
    } }]);
  }
  function mummyDone() {
    mm().done = 1; mm().seen = BANDAGE.length; save();
    if (G() && G().pyramidMark) G().pyramidMark('mummy').catch(() => { mm().done = 0; save(); });   // 못 남기면 다음에 다시
    mummyTalk(MU.done, 'mummy-smile', { t: '언제든 놀러 와!', fn: () => { toast('아무무가 가끔 커피바에 놀러 와요'); drawMummy(); } });
    $('pyrNpc').classList.add('is-bless');
  }
  // 아무무 칸을 눌렀을 때: 지금 상태로 한 마디
  function mummyOpen() {
    const k = pieces();
    if (k >= BANDAGE.length) { if (!mm().done) mummyDone(); else mummyTalk([pick(MU.after)], 'mummy-smile'); return; }
    const nx = BANDAGE.find((x) => !isDone(x));
    mummyTalk([k ? MU.piece[Math.min(k, MU.piece.length) - 1] : '…와 줬구나. 아직 붕대는 하나도 못 찾았어…', MU.wait(nx)]);
  }
  // 피라미드 화면에 들어올 때 차례대로: 아무무 처음 만남 → 새 조각 인사 → 다 모음 → 할멈 처음 만남
  function residentsOnTower() {
    if (npcOn() || !$('pyrStory').hidden || ($('pyrPh') && !$('pyrPh').hidden)) return;
    const top = S.top | 0, k = pieces();
    if (top >= 5 && !mm().met) { mummyIntro(); return; }
    if (mm().met && k >= BANDAGE.length && !mm().done) { mummyDone(); return; }
    if (mm().met && k > (mm().seen | 0)) { mm().seen = k; save(); mummyTalk([MU.piece[k - 1], `(붕대 조각 ${k}/${BANDAGE.length})`].filter(Boolean)); return; }
    if (isDone(VAMP_LAIR) && !vp().down) { vampDown(); return; }
    if (curFloor() >= SHOP_FLOORS[0] && curFloor() <= FLOORS.length && !S.shopMet && view === curFloor()) { shopOpen(true); }
  }
  // ---- 묘티스몬: 박쥐 층의 주인을 자처하는 흡혈 마왕. 박쥐 떼는 이 녀석이 보내요 (기기 S.vp { met, down })
  // 6층부터 42층(박쥐의 둥지)까지 박쥐 층에서 대사. 42층을 깨면 쓰러져 도망가고, 그 뒤 박쥐는 '주인 잃은 박쥐들'
  // 그림: images/pyramid/vampire(초상 320)·vampire-down(쓰러진 초상)·vampire-full(망토 펼친 전신, 투명 배경)
  const VAMP_LAIR = 42;
  const vp = () => (S.vp = S.vp || {});
  const vampFree = () => !!vp().down || isDone(VAMP_LAIR);
  const vampHere = (n) => !isSky(n) && n <= VAMP_LAIR && !vampFree();
  const VP = {
    intro: ['후후후… 고양이 따위가 내 성에 발을 들이다니.', '나는 어둠의 군주 묘티스몬. 이 피라미드의 박쥐는 모두 내 것이다. 내 박쥐들이 상대해 주마!'],
    wave: ['나이트 레이드…! 가라, 박쥐들아!', '어둠 속에서 헤매거라. 후후후.', '박쥐들아, 저 고양이의 눈을 가려라!', '숫자 따위 보이지 않게 해 주마.', '이번엔 어느 줄을 가려 줄까? 후후.'],
    clear: ['흥, 운이 좋았군.', '크윽… 다음 층은 이렇게 쉽지 않을 거다.', '제법이군… 하지만 내 둥지는 아직 멀었다.', '고양이 주제에… 기억해 두지.'],
    lair: ['여기까지 오다니… 이곳은 나의 둥지, 박쥐의 둥지다.', '이번엔 봐주지 않는다. 내 박쥐들을 모두 보내 주마!'],
    down: ['크윽… 이 내가… 고양이 따위에게…!', '기억해 둬라! 어둠은 언제든 돌아온다…!']
  };
  let vsT = 0;
  // 판 위 말풍선 (초상 + 한마디). 묘티스몬이 있을 때만 → true
  function vampSays(text) {
    if (!F || !vampHere(fn)) return false;
    const inner = $('pyrBoard').querySelector('.board__inner');
    const old = inner.querySelector('.pyr-vsay'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'pyr-vsay';
    const im = document.createElement('img'); im.src = './images/pyramid/vampire.webp'; im.alt = ''; im.draggable = false; el.appendChild(im);
    const p = document.createElement('p'); const b = document.createElement('b'); b.textContent = '묘티스몬'; p.appendChild(b);
    p.appendChild(document.createTextNode(text)); el.appendChild(p);
    inner.appendChild(el);
    clearTimeout(vsT); vsT = setTimeout(() => el.remove(), 2400);
    return true;
  }
  function batWarn() {
    if (vampSays(pick(VP.wave))) return;
    toast(vampFree() ? '주인 잃은 박쥐들이 파닥파닥 날아와요…' : '어디선가 박쥐 날갯짓 소리가…');
  }
  // 층 시작 때: 처음 만나는 박쥐 층이면 망토를 펼치며 등장, 42층이면 둥지 컷인. 대화가 끝나야 판이 움직여요
  function vampIntro(n, f) {
    if (!f.bats || !vampHere(n)) return false;
    const lair = n === VAMP_LAIR;
    if (!lair && vp().met) return false;
    tipOpen = true;
    const inner = $('pyrBoard').querySelector('.board__inner');
    let wait;
    if (lair) wait = cutIn(n, f, true);
    else {
      const el = document.createElement('div'); el.className = 'pyr-vamp' + (calm() ? ' is-calm' : '');
      const im = document.createElement('img'); im.src = './images/pyramid/vampire-full.webp'; im.alt = ''; im.draggable = false; el.appendChild(im);
      for (let k = 0; k < 6; k++) { const b = document.createElement('i'); b.style.setProperty('--k', k); el.appendChild(b); }
      inner.appendChild(el);
      sfx('bats');
      setTimeout(() => el.remove(), 2300);
      wait = 1900;
    }
    const lines = lair ? VP.lair : VP.intro;
    cutT = setTimeout(() => {
      if (over || !isOn('pyrplay') || fn !== n) { tipOpen = false; return; }
      vp().met = 1; save();
      npcOpen('vampire');
      let i = 0;
      const next = () => {
        npcSay(lines[i], i === lines.length - 1 ? (lair ? `${f.goal}을 만들면 묘티스몬을 물리칠 수 있어요` : '박쥐 층마다 묘티스몬이 박쥐 떼를 보내요') : '');
        const last = i === lines.length - 1;
        npcBtns([{ t: last ? (lair ? '오늘로 끝내 주겠어!' : '물러서지 않을 거야!') : '…누구야?', main: true, wide: true, fn: () => {
          if (!last) { i++; next(); return; }
          npcClose(); tipOpen = false; tipsFrom(f, 300);
        } }]);
      };
      next();
    }, wait);
    return true;
  }
  // 42층을 깨고 피라미드 화면으로 돌아오면: 쓰러진 묘티스몬 → 도망
  function vampDown() {
    vp().down = 1; vp().met = 1; save();
    npcOpen('vampire', { face: 'vampire-down' });
    $('pyrNpc').classList.add('is-down');
    npcSay(VP.down[0]);
    npcBtns([{ t: '박쥐들을 놓아줘!', main: true, wide: true, fn: () => {
      npcSay(VP.down[1]);
      npcBtns([{ t: '…도망갔다!', main: true, wide: true, fn: () => { npcClose(); toast('묘티스몬이 박쥐를 버리고 도망갔어요. 이제 박쥐들은 주인이 없어요'); } }]);
    } }]);
  }
  // ---- 모카의 탐험 일기: 1~50층을 처음 깰 때마다 한 장 (깬 층으로 세요, 파라오가 넘겨 준 층도). 글은 /mnt/project-files/pyramid/diary-draft.md
  const DIARY = [
    '피라미드 안은 시원하다. 할아버지 커피바보다 조금 더 시원하다. 모래가 발바닥에 붙는다. 싫다.',
    '길이 길다. 꼬리로 벽을 쓸면서 걸었다. 내 꼬리는 빗자루가 아닌데.',
    '커다란 돌이 길을 막고 있었다. 밀어 봤다. 안 밀린다. 돌아서 갔다. 돌 따위.',
    '바닥에 반짝이는 게 잔뜩! 앞발로 툭툭 쳐 봤다. 굴러간다. 재밌다.',
    '구석에서 누가 훌쩍이고 있었다. 붕대 감은 꼬마. 이름은 아무무래. 붕대를 찾아 주기로 했다.',
    '박쥐가 내 머리 위로 휙 지나갔다. 가면 쓴 이상한 아저씨가 웃고 있었다. 묘티스몬이래. 하나도 안 무서웠다. 진짜로.',
    '길이 두 개. 냄새를 맡아 봤다. 왼쪽에서 커피 냄새가 나는 것 같았다. 착각이었다.',
    '벽에 걸린 붕대 한 조각을 찾았다! 아무무 거다. 입에 물고 왔다. 좀 짜다.',
    '모래가 다 떨어지기 전에 가야 했다. 이렇게 빨리 뛴 건 할아버지가 츄르 꺼낼 때 말고 처음이다.',
    '보라색 옷 입은 마법사가 문제를 냈다. 맞혔다! 안쪽에서 금빛 풍뎅이를 찾았다. 반짝반짝.',
    '바람이 불어서 수염이 다 휘었다. 거울이 없어서 다행이다.',
    '딱정벌레가 우르르. 하나 잡을 뻔했다. 참았다. 나는 여행 중이니까.',
    '붕대 조각 두 번째. 아무무가 \'누가 도와준 거 처음이야\'라고 했다. 귀가 간지러웠다.',
    '천장에서 모래가 쏟아졌다. 등에 잔뜩 쌓였다. 털면 또 쌓인다. 포기했다.',
    '계단참에 여우 할머니 가게가 있었다. 사탕을 줬다. 사실 팔았다.',
    '또 모래시계다. 이번엔 박쥐까지 왔다. 묘티스몬이 멀리서 \'나이트 레이드!\'라고 외쳤다. 이름은 멋있다.',
    '발밑이 흔들렸다. 고양이는 착지를 잘한다. 오늘도 증명했다.',
    '미라들이 줄지어 서 있었다. 무서웠는데, 다 움직이지 않는 인형이었다. 붕대 조각 세 번째!',
    '계단을 오르다 다리가 아팠다. 잠깐 식빵 자세로 쉬었다. 5분만.',
    '마법사가 또 문제를 냈다. 저울 위에서 달의 앙크를 찾았다. 내 몸무게는 비밀이다.',
    '빈 바닥에 모래가 와르르. 한 수 전에 반짝이는 걸 보고 피했다. 나 좀 똑똑한 듯.',
    '모래 언덕을 미끄럼틀처럼 내려왔다. 한 번 더 하고 싶었다.',
    '모래도 오고 박쥐도 온다. 묘티스몬이 박쥐를 더 데려온 것 같다. 오늘 피라미드는 기분이 안 좋은가 보다.',
    '모래 속에서 붕대 조각을 파냈다. 앞발이 아프다. 아무무가 반이나 모였다고 좋아했다.',
    '할멈 가게에서 쉬었다. 할멈이 \'고양이 손님은 단골 할인 없다우\'라고 했다. 아무도 안 물어봤다.',
    '모래시계가 세 번째. 이제 모래 떨어지는 소리만 들어도 뛴다.',
    '무너진 기둥 사이로 별이 보였다. 할아버지도 이 별을 보고 있을까.',
    '모래가 강처럼 흐른다. 고양이는 물을 싫어하지만 모래는… 그래도 싫다.',
    '무덤 안에서 붕대 조각 다섯 번째. 아무무가 커피바가 어떤 곳이냐고 물었다. 따뜻한 곳이라고 했다.',
    '마법사의 문제를 또 맞혔다. 모래시계 홀을 찾았다. 이제 사막의 탐험가라고 불러도 된다.',
    '큰 보물들이 잠들어 있었다. 깨우지 않게 살금살금. 고양이는 살금살금 전문이다.',
    '머리를 많이 썼다. 머리를 쓰면 배가 고프다. 할아버지 쿠키 생각이 났다.',
    '자물쇠처럼 감긴 붕대를 풀었더니 여섯 번째 조각이 나왔다. 아무무 몸이 가벼워졌대.',
    '박쥐 동굴. 이제 박쥐가 와도 꼬리만 살짝 선다. 묘티스몬이 \'흥, 운이 좋았군\' 하고 사라졌다. 운 아니고 실력이다.',
    '할멈이 \'여기까지 온 고양이는 처음이구먼\' 했다. 어깨가 으쓱했다. 고양이도 어깨가 있다.',
    '딱 백 걸음 안에 지나가야 하는 문. 세면서 걸었다. 99에서 헷갈렸다.',
    '90초. 이 정도면 할아버지 커피 한 잔 내리는 시간이다. 충분하다.',
    '탑이 거꾸로 서 있었다. 고개를 기울이고 봤다. 그래도 거꾸로였다.',
    '벽화 속 고양이 여신이 나를 보는 것 같았다. 꾸벅 인사했다.',
    '고양이 여신의 가면을 찾았다. 써 보니 딱 맞는다. 혹시 내가 여신…?',
    '금빛 길이 쭉 이어진다. 꼭대기가 가까워지는 냄새가 난다.',
    '박쥐 둥지에서 묘티스몬을 이겼다! 망토가 너덜너덜해져서 도망갔다. 아기 박쥐들은 이제 자유다.',
    '일곱 번째 붕대 조각! 아무무가 \'하나만 더\'라며 두근두근했다. 나도 두근두근.',
    '다리가 끊어져 있었다. 뛰었다. 고양이 점프 만세.',
    '할멈의 마지막 가게. \'꼭대기에서 내려오면 차 한잔하러 오라우.\' 약속했다.',
    '60초. 할아버지 우유 데우는 시간이다. 빠듯했다.',
    '꼭대기 쪽에서 금빛 그림자가 내려왔다. 누군가 나를 기다리는 것 같다.',
    '마지막 붕대 조각을 찾았다! 아무무가 처음으로 웃었다. 오늘 일기는 여기까지. 너무 기뻐서.',
    '봉인이 덜컹덜컹 흔들린다. 파라오 아저씨 목소리가 들렸다. \'조금만 더, 모카.\'',
    '왕관을 들었다. 빛이 쏟아지고, 아저씨가 이름을 되찾았다. 아템. 이제 집에 갈 시간이다. 할아버지, 나 왔어요.'
  ];
  const diaryN = () => DIARY.filter((x, i) => isDone(i + 1)).length;
  let diaryAt = 1;
  function diaryOpen() {
    const last = Math.min(FLOORS.length, Math.max(1, S.top | 0));
    diaryAt = last; npcOpen('diary'); diaryPage();
  }
  function diaryPage() {
    const n = diaryAt, f = floorOf(n), ok = isDone(n);
    npcSay(ok ? DIARY[n - 1] : `…아직 빈 장이에요. ${n}층을 깨면 모카가 써 둘 거예요.`, `${n}층 · ${f.name} · ${diaryN()} / ${DIARY.length}장`);
    npcBtns([
      { t: '◀ 앞 장', dis: n <= 1, fn: () => { diaryAt--; diaryPage(); } },
      { t: '다음 장 ▶', dis: n >= DIARY.length, fn: () => { diaryAt++; diaryPage(); } },
      { t: '덮기', wide: true, fn: () => npcClose() }
    ]);
  }
  function drawDiary() { const b = $('pyrDiaryN'); if (b) b.textContent = `${diaryN()} / ${DIARY.length}`; }
  function drawMummy() {
    const b = $('pyrMm'); if (!b) return;
    b.hidden = !mm().met;
    const k = pieces();
    b.classList.toggle('is-done', k >= BANDAGE.length);
    $('pyrMmN').textContent = `${k} / ${BANDAGE.length}`;
    $('pyrMmFace').src = `./images/pyramid/${k >= BANDAGE.length ? 'mummy-smile' : 'mummy'}.webp`;
    $('pyrMmTxt').textContent = k >= BANDAGE.length ? '붕대를 다 찾았어요! 가끔 커피바에 놀러 와요' : '흩어진 붕대 조각을 찾아 주세요';
  }

  // 깨기 창 보상 칸: 보물이면 그림을 크게 보여 줘요
  function showReward(text, t) {
    const box = $('pyrMReward');
    box.hidden = !text;
    box.classList.toggle('pyr-mr--tre', !!t);
    $('pyrMRewardImg').hidden = !t;
    if (t) $('pyrMRewardImg').style.setProperty('--i', TREASURES.indexOf(t));
    $('pyrMRewardText').textContent = t ? `파라오의 보물 발견! ${t.name}` : '';
    $('pyrMRewardList').textContent = text ? `보상: ${text}` : '';
    $('pyrMRewardNote').textContent = '';
  }
  function showModal(ok, title, stats, note, mainBtn) {
    if (!ok) showReward('', null);
    const md = $('pyrModal');
    if ($('pyrMMonXp')) $('pyrMMonXp').hidden = true;   // 몬스터 경험치 줄은 monster.js 가 채워요
    md.classList.toggle('pyr-modal--ok', ok);
    $('pyrMTitle').textContent = title;
    $('pyrMStats').innerHTML = stats;
    $('pyrMNote').textContent = note;
    frame($('pyrMMocha'), ok ? 6 : 7, 8);   // 모카(하늘 계단은 아템): 뿌듯 / 지침
    $('pyrMMocha').classList.toggle('is-atem', isSky(fn));
    $('pyrMMocha').classList.toggle('pyr-mm--ok', ok);
    $('pyrMMain').textContent = mainBtn; $('pyrMMain').hidden = !mainBtn;
    md.classList.add('show');
  }

  // ============ 피라미드 (층 보기) ============
  // 스프라이트 칸 넘기기: 한 줄로 이어 붙인 그림에서 i 번째 칸 (n 칸)
  function frame(el, i, n) { if (el) el.style.backgroundPosition = `${(i * 100) / (n - 1)}% 0`; }
  // 층 칸 그림 안 자리 (그림 크기 기준 %): 계단은 왼쪽 아래(발 x 0%, 아래에서 12%)에서 오른쪽 계단참(x 57%, 48%)까지, 계단참 바닥은 아래에서 50%
  const STAIR = { x0: 0, b0: 12, x1: 57, b1: 48, land: 49.5, stand: 60, mw: 12 };   // mw: 모카 너비(%)
  // 하늘 계단 칸(sky-floor): 계단이 왼쪽 아래(아래에서 15%)에서 오른쪽 위 다리(x 60%, 아래에서 67%)까지
  const SKY_STAIR = { x0: 0, b0: 14, x1: 60, b1: 66, land: 66.5, stand: 72, mw: 12 };
  const stairOf = (n) => (isSky(n) ? SKY_STAIR : STAIR);
  // 층 보기에서 위로 넘겨 볼 수 있는 곳: 피라미드는 끝까지, 하늘 계단은 지금 층 위로 몇 칸만
  const viewMax = () => Math.min(MAXF(), Math.max(FLOORS.length, curFloor() + 3));
  let view = 0, climbTo = 0, walkT = null, anim = null;
  const curFloor = () => Math.min(MAXF(), (S.top | 0) + 1);
  const isDone = (n) => n >= 1 && n <= (S.top | 0);

  function paneFor(n) {
    const f = floorOf(n), el = document.createElement('div');
    el.className = 'pyr-pane';
    const bg = document.createElement('img'); bg.className = 'pyr-pane__bg'; bg.alt = ''; bg.draggable = false;
    if (n === 0) {   // 입구
      bg.src = './images/pyramid/entrance.webp'; el.appendChild(bg);
      el.classList.add('pyr-pane--entrance');
      plate(el, '입구', '');
      return el;
    }
    const st = isDone(n) ? 'done' : unlocked(n) ? 'cur' : 'lock';
    if (isSky(n)) {   // 하늘 계단: 깬 층은 별등이 켜져요. 문 대신 다리 끝이 빛나요
      bg.src = `./images/pyramid/${st === 'done' ? 'sky-floor-lit' : 'sky-floor'}.webp`; el.appendChild(bg);
      el.classList.add('pyr-pane--sky', 'pyr-pane--' + st); if (f.boss) el.classList.add('pyr-pane--boss');
      const gl = document.createElement('i'); gl.className = 'pyr-skygate'; el.appendChild(gl);
      plate(el, `${n}층${f.boss ? ' · 보스' : ''}`, st === 'lock' ? '🔒' : st === 'done' ? '★' : String(f.goal));
      return el;
    }
    bg.src = `./images/pyramid/${isDone(n) ? (isSkip(n) ? 'floor-blue' : 'floor-lit') : 'floor'}.webp`; el.appendChild(bg);   // 파라오가 열어 준 층은 푸른 횃불
    el.classList.add('pyr-pane--' + st); if (f.boss) el.classList.add('pyr-pane--boss');
    const door = document.createElement('img'); door.className = 'pyr-door' + (f.boss ? ' pyr-door--boss' : ''); door.alt = ''; door.draggable = false;
    door.src = `./images/pyramid/${f.boss ? 'door-boss' : st === 'lock' ? 'door-closed' : 'door-open'}.webp`;
    el.appendChild(door);
    // 아무무: 붕대 층(과 처음 만나는 5층)의 계단참 문 오른쪽에 서 있어요. 아직 못 깬 층은 울고, 깬 층은 손을 흔들어요 (mummy-walk.webp 8칸)
    if (BANDAGE.includes(n) || n === 5) { const mu = document.createElement('i'); mu.className = 'pyr-mumsp' + (isDone(n) ? ' is-happy' : ''); frame(mu, isDone(n) ? 6 : 7, 8); el.appendChild(mu); }
    plate(el, `${n}층${f.boss ? ' · 보스' : ''}`, st === 'lock' ? '🔒' : st === 'done' ? (isSkip(n) ? '✦ 파라오' : starOf(n) ? starStr(starOf(n)) : '✓') : String(f.goal));
    return el;
  }
  function plate(el, a, b) {
    const p = document.createElement('div'); p.className = 'pyr-plate';
    const x = document.createElement('b'); x.textContent = a; p.appendChild(x);
    if (b) { const y = document.createElement('small'); y.textContent = b; p.appendChild(y); }
    el.appendChild(p);
  }

  // 층 바꾸기: dir 1 = 위층(새 칸이 위에서 내려와요), -1 = 아래층. 동작 줄이기면 살짝 흐려지며 바뀌어요
  function showFloor(n, dir) {
    view = Math.max(0, Math.min(viewMax(), n));
    const scr = document.querySelector('[data-screen="pyramid"]'); if (scr) scr.classList.toggle('pyr-sky', isSky(view));
    const box = $('pyrPanes');
    while (box.children.length > 1) box.firstElementChild.remove();   // 빨리 여러 번 넘기면 지나가던 칸이 남지 않게
    const old = box.firstElementChild, nw = paneFor(view);
    if (old && old.getAnimations) old.getAnimations().forEach((x) => x.cancel());
    box.appendChild(nw);
    if (old && dir) {
      const k = calm() ? 0 : 100, ms = calm() ? 260 : 420;
      if (nw.animate) {
        nw.animate([{ transform: `translateY(${-dir * k}%)`, opacity: calm() ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'ease-out' });
        old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${dir * k}%)`, opacity: calm() ? 0 : 1 }], { duration: ms, easing: 'ease-out' }).onfinish = () => old.remove();
      } else old.remove();
    } else if (old) old.remove();
    placeMocha();
    if (dir) walkUp(view, 350);   // 모카(아템)가 있는 층으로 넘어오면, 칸이 들어온 뒤 계단을 다시 걸어 올라와요
    $('pyrUp').disabled = view >= viewMax();
    $('pyrDn').disabled = view <= 0;
    drawCard();
  }

  // 모카: 지금 도전할 층(다 깼으면 맨 위 층)의 계단참에 서 있어요. 다른 층을 볼 때는 안 보여요
  function placeMocha() {
    const m = $('pyrMocha');
    stopWalk();
    const here = view === curFloor();
    m.hidden = !here;
    if (!here) return;
    const SP = stairOf(view);
    m.classList.toggle('is-atem', isSky(view));   // 하늘 계단은 아템이 올라요
    m.style.left = SP.stand + '%'; m.style.bottom = SP.land + '%';
    frame(m, 6, 8);
  }
  const climbing = () => !!anim || lighting;
  // 방금 깬 층: 꺼진 횃불 그림이 사라지며 불이 붙고(floor-lit), 잠깐 뒤 다음 층으로 올라가요
  let lighting = false;
  function lightUp(n, then) {
    if (n < 1 || isSky(n) || calm()) { then(); return; }
    lighting = true;
    showFloor(n, 0);
    const pane = $('pyrPanes').lastElementChild;
    if (pane) {
      const dark = document.createElement('img'); dark.className = 'pyr-pane__bg pyr-pane__dark'; dark.alt = ''; dark.src = './images/pyramid/floor.webp';
      pane.insertBefore(dark, pane.children[1] || null);
      pane.classList.add('is-lighting');
      sfx('seal', 0);
    }
    setTimeout(() => { lighting = false; then(); }, 1300);
  }
  function stopWalk() { clearInterval(walkT); walkT = null; if (anim) { anim.cancel(); anim = null; } }
  // 층을 깨고 돌아오면: 다음 층 칸으로 넘어가서 모카가 계단 아래에서 계단참까지 걸어 올라가요
  function climb(n) { showFloor(n, 1); }
  // 계단 아래에서 계단참까지 걸어 올라와요 (층 칸이 미끄러져 들어오는 동안은 숨어 있다가)
  function walkUp(n, delay) {
    const m = $('pyrMocha'); if (m.hidden) return;
    if (calm() || !m.animate) {   // 조용한 버전: 계단참에 살며시 나타나요
      if (m.animate) m.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay, fill: 'backwards' });
      return;
    }
    const SP = stairOf(n);
    const xb = (x) => SP.b0 + ((x + SP.mw / 2 - SP.x0) / (SP.x1 - SP.x0)) * (SP.b1 - SP.b0);   // 발 위치의 계단 높이
    const x1 = SP.x1 - SP.mw / 2;
    const kf = [
      { left: '-4%', bottom: xb(-4) + '%', opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.04 },
      { left: x1 + '%', bottom: SP.b1 + '%', offset: 0.75 },
      { left: SP.stand + '%', bottom: SP.land + '%', offset: 1 }
    ];
    anim = m.animate(kf, { duration: 2600, delay, easing: 'linear', fill: 'backwards' });
    let i = 0; const t0 = performance.now();
    walkT = setInterval(() => {
      const t = (performance.now() - t0 - delay) / 2600;
      if (t < 0) return;
      if (t >= 1) { stopWalk(); frame(m, 6, 8); return; }
      i++;
      frame(m, t < 0.75 ? 4 + (i % 2) : i % 4, 8);   // 계단은 오르기 2칸, 계단참은 걷기 4칸
    }, 140);
    anim.onfinish = () => { anim = null; };
  }

  function drawTower() {
    checkOwner(); checkReset();
    const top = S.top | 0;
    $('pyrTopRec').textContent = top >= FLOORS.length && skyOn() ? (top > FLOORS.length ? `하늘 계단 최고 ${top}층 · 아템은 지금 ${curFloor()}층에 있어요` : `피라미드 꼭대기 정복! 이제 아템과 하늘 계단으로`) : top >= FLOORS.length ? `꼭대기 ${top}층까지 올랐어요! 모카는 커피바로 돌아갔어요` : top >= MAXF() ? `${top}층까지 모두 올랐어요! 더 높은 층은 곧 열려요` : top ? `최고 ${top}층 · 모카는 지금 ${curFloor()}층에 있어요` : '모카와 함께 1층부터 올라가요';
    if (climbTo && climbTo === curFloor()) { const n = climbTo; climbTo = 0; lightUp(n - 1, () => climb(n)); }
    else { climbTo = 0; showFloor(curFloor(), 0); }
    if (endPending) { endPending = false; showStory(0, ENDING); }
    else if (!S.story) showStory(0, STORY);
    else if (curFloor() >= SKY_FROM && S.ending && !S.sky) showStory(0, SKY_STORY);   // 하늘 계단에 처음 오를 때
    drawTreasure(); drawRank(false); drawMummy(); drawDiary(); drawStars(); starSync();
    $('pyrReset').hidden = !isAdm();
    syncAccount();
    setTimeout(() => { if (isOn('pyramid')) residentsOnTower(); }, climbing() ? 4600 : 500);   // 모카가 계단을 다 오른 뒤에
  }

  // ============ 파라오의 보물 진열장 ============
  const hasTre = (t, owned) => (owned || (G() && G().ownedList ? G().ownedList() : [])).includes('pyr:' + t.id);
  let treOn = -1;
  function drawTreasure() {
    const row = $('pyrTre'); if (!row) return;
    row.textContent = '';
    let n = 0;
    TREASURES.forEach((t, i) => {
      const got = hasTre(t); if (got) n++;
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'pyr-tre__slot' + (got ? ' got' : '') + (i === treOn ? ' on' : '');
      const im = document.createElement('i'); im.className = 'pyr-tre__img'; im.style.setProperty('--i', i); b.appendChild(im);
      const l = document.createElement('span'); l.textContent = got ? '✓' : `${t.floor}층`; b.appendChild(l);
      b.addEventListener('click', () => { treOn = i; drawTreasure(); });
      row.appendChild(b);
    });
    $('pyrTreCount').textContent = `${n} / ${TREASURES.length}`;
    const t = TREASURES[treOn];
    $('pyrTreInfo').textContent = !t ? '10층마다 보물이 하나씩 숨겨져 있어요. 다섯 개를 모두 모으면 특별한 꾸미기 세트를 받아요.'
      : hasTre(t) ? `${t.name} — ${t.desc}` : `${t.floor}층 보스 방 어딘가에 숨겨져 있어요.${t.floor > MAXF() ? ' (아직 문이 열리지 않은 층이에요)' : ''}`;
  }

  // ============ 친구들 층 순위 ============
  // 계정 owned 의 'pt:<층>' 으로 그려요. 30초 안에는 다시 안 불러요 (cloud.js loadAll 도 60초 캐시)
  let rankAt = 0;
  async function drawRank(force) {
    const ol = $('pyrRankList'), note = $('pyrRankNote'); if (!ol) return;
    const C = window.AppCloud;
    if (!C || !C.enabled || !C.uid) { ol.textContent = ''; note.textContent = '로그인하면 친구들이 몇 층까지 올랐는지 볼 수 있어요.'; return; }
    if (!force && rankAt && Date.now() - rankAt < 30000) return;
    rankAt = Date.now();
    let list;
    try { list = await C.loadAll(!!force); } catch (e) { note.textContent = '친구 기록을 불러오지 못했어요.'; rankAt = 0; return; }
    const me = C.uid;
    const rows = list.map((u) => {
      const mine = u.uid === me, owned = mine && G() ? G().ownedList() : (u.owned || []);
      return { u, me: mine, top: mine ? Math.max(accTop(), S.top | 0) : (G() ? G().pyramidTop(owned) : 0), tre: TREASURES.map((t, i) => (hasTre(t, owned) ? i : -1)).filter((i) => i >= 0) };
    }).sort((a, b) => b.top - a.top || (a.me ? -1 : b.me ? 1 : 0));
    ol.textContent = '';
    let rank = 0, prev = -1;
    rows.forEach((x, k) => {
      if (x.top !== prev) { rank = k + 1; prev = x.top; }
      const idle = !x.top;   // 아직 1층도 안 깬 친구: 맨 아래 흐리게 '아직 입구'
      const li = document.createElement('li');
      li.className = [x.me ? 'me' : '', idle ? 'is-idle' : '', !idle && rank <= 3 ? 'r' + rank : '', x.top > FLOORS.length ? 'is-sky' : ''].filter(Boolean).join(' ');
      const no = document.createElement('span'); no.className = 'pyr-rank__no'; no.textContent = idle ? '·' : rank; li.appendChild(no);
      if (window.AppUI && window.AppUI.avatarEl) li.appendChild(window.AppUI.avatarEl(x.u.avatar, x.u.nickname, x.u.frame, x.u.photo));
      const info = document.createElement('div'); info.className = 'pyr-rank__info';
      const nm = document.createElement('span'); nm.className = 'pyr-rank__nm'; nm.textContent = (x.u.nickname || '이름 없음') + (x.me ? ' (나)' : ''); info.appendChild(nm);
      // 보물 · 별 · 아무무 붕대 조각 한 줄
      const sk = x.me ? starTotal() : (G() && G().pyramidStars ? G().pyramidStars(x.u.owned || []).reduce((a, b) => a + b, 0) : 0);
      const pc = x.me ? pieces() : BANDAGE.filter((b) => b <= x.top).length;
      if (x.tre.length || sk || pc) {
        const sub = document.createElement('span'); sub.className = 'pyr-rank__sub';
        x.tre.forEach((t) => { const im = document.createElement('i'); im.className = 'pyr-tre__img'; im.style.setProperty('--i', t); sub.appendChild(im); });
        if (sk) { const b = document.createElement('em'); b.className = 'pyr-rank__st'; b.textContent = `★${sk}`; sub.appendChild(b); }
        if (pc) { const b = document.createElement('em'); b.className = 'pyr-rank__bd'; b.textContent = `${pc}/${BANDAGE.length}`; sub.appendChild(b); }
        info.appendChild(sub);
      }
      // 얼마나 올랐는지: 50층까지 모래 막대, 하늘 계단은 별빛 막대
      if (!idle) { const bar = document.createElement('span'); bar.className = 'pyr-rank__bar'; const fill = document.createElement('i'); fill.style.width = `${Math.min(1, x.top / FLOORS.length) * 100}%`; bar.appendChild(fill); info.appendChild(bar); }
      li.appendChild(info);
      const fl = document.createElement('span'); fl.className = 'pyr-rank__fl'; fl.textContent = idle ? '아직 입구' : `${x.top}층`;
      if (x.top > FLOORS.length) { const sm = document.createElement('small'); sm.textContent = '하늘 계단'; fl.appendChild(sm); }
      li.appendChild(fl);
      ol.appendChild(li);
    });
    note.textContent = rows.filter((x) => x.top > 0).length <= 1 ? '아직 피라미드에 오른 친구가 적어요. 같이 올라가자고 해 볼까요?' : '';
  }

  function drawCard() {
    const card = $('pyrCard'), n = view, f = floorOf(n);
    const ul = $('pyrCardRules'); ul.textContent = '';
    const btn = $('pyrEnter'), sb = $('pyrStoryBtn');
    card.classList.toggle('pyr-card--boss', !!(f && f.boss));
    if (!f) {   // 입구
      $('pyrCardTitle').textContent = '피라미드 입구';
      const li = document.createElement('li'); li.textContent = '모카가 사막을 건너 도착한 곳이에요. 계단을 따라 한 층씩 올라가요.'; ul.appendChild(li);
      $('pyrCardRec').textContent = '';
      btn.hidden = true; sb.hidden = false; $('pyrEndBtn').hidden = !S.ending; $('pyrShopBtn').hidden = true;
      return;
    }
    btn.hidden = false; sb.hidden = true; $('pyrEndBtn').hidden = !(S.ending && n === FLOORS.length);   // 꼭대기 층에서도 엔딩 다시 보기
    const open = unlocked(n), done = isDone(n), rec = S.clr[n];
    $('pyrCardTitle').textContent = `${isSky(n) ? '하늘 계단 ' : ''}${n}층 · ${f.name}${f.boss ? ' (보스)' : ''}`;
    [`목표: ${f.goal} 만들기`].concat(rulesOf(f).map(explain)).forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    const rw = document.createElement('li'); rw.className = 'pyr-card__rw'; const half = rewardOf(n).gold - Math.floor(rewardOf(n).gold / 2);
    rw.textContent = isSkip(n) ? `직접 깨면: 남은 ${half}골드 + 금빛 횃불` : `${done ? '받은 보상' : '처음 깨면'}: ${rewardText(n)}`; ul.appendChild(rw);
    $('pyrCardRec').textContent = !open ? `${n - 1}층을 깨면 문이 열려요` : isSkip(n) ? '잊혀진 파라오가 열어 준 층이에요' : done ? `깬 층이에요${rec && rec.m ? ` · 최고 ${rec.m}수` : ''}` : isSky(n) ? '아템이 별빛 다리 끝에서 기다려요' : '모카가 문 앞에서 기다려요';
    if (starRule(n)) { const li = document.createElement('li'); li.className = 'pyr-card__star'; const k = starOf(n); li.textContent = `${done && k ? starStr(k) + ' · ' : ''}${starRule(n)}`; ul.appendChild(li); }
    if (SHOP_FLOORS.includes(n)) { const li = document.createElement('li'); li.className = 'pyr-card__npc'; li.textContent = '🏮 이 층 계단참엔 페넥 할멈의 가게가 있어요'; ul.appendChild(li); }
    if (RIDDLES[n] && !isSky(n)) { const li = document.createElement('li'); li.className = 'pyr-card__npc'; li.textContent = rdDone(n) ? '🔮 블랙 매지션의 가호: 도전할 때마다 되돌리기 1번' : '🔮 문 앞에서 블랙 매지션이 수수께끼를 내요'; ul.appendChild(li); }
    $('pyrShopBtn').hidden = !shopAt(n);
    const resume = S.cur && S.cur.f === n;
    btn.disabled = !open;
    btn.textContent = !open ? '잠겨 있어요' : resume ? `이어하기 · ${S.cur.moves}수째` : done ? '다시 도전' : '입장';
  }
  function explain(r) {
    if (/^돌/.test(r)) return `${r}: 움직이지 않는 칸이에요. 타일이 거기서 막혀요`;
    if (/^붕대/.test(r)) return `${r}: 묶여서 못 움직이고 못 합쳐져요. 바로 옆 칸에서 두 번 합치면 풀려요`;
    if (/흩어진/.test(r)) return '흩어진 시작: 타일이 여기저기 놓인 채로 시작해요';
    if (/수 안에/.test(r)) return `수 제한: ${r} 목표를 만들어야 해요`;
    if (/^모래 함정/.test(r)) return `${r}: 빈 칸 하나에 모래가 쏟아져 ${SAND_LEFT}수 동안 막혀요. 한 수 전에 떨어질 칸이 반짝여요`;
    if (/^박쥐/.test(r)) return `${r}: 한 줄을 휩쓸고 지나가요. 그 줄 타일이 ${BAT_DARK}수 동안 보라 보석에 갇혀 안 보여요`;
    return `${r}: 첫 수부터 시간이 흘러요`;
  }

  // ============ 이야기 (처음 한 번, 입구에서 다시 보기) ============
  const STORY = [
    { img: 'story-1', text: '어느 밤, 커피바의 고양이 모카가 편지 한 장을 문 앞에 두고 길을 떠났어요.' },
    { img: 'story-2', text: '사막 끝에서 모카가 찾은 건 끝이 보이지 않는 피라미드. 한 층씩, 꼭대기까지 올라가 볼까요?' }
  ];
  // 50층 엔딩: 왕관을 들어 올리자 봉인이 풀리고 잊혀진 파라오가 이름(아템)을 되찾아요 → 모카가 커피바로 돌아가요
  const PH_NAME = '아템';
  const ENDING = [
    { img: 'ending-1', text: '꼭대기의 제단에서 모카가 태양 원반 왕관을 들어 올리자, 피라미드를 묶고 있던 봉인이 산산이 부서졌어요.' },
    { img: 'ending-1', text: `"기억났다… 나의 이름을! 나는 ${PH_NAME}. 고맙다, 모카. 네가 오른 계단 하나하나가 나를 여기까지 데려왔다."` },
    { img: 'ending-2', text: '모카는 사막을 건너 커피바로 돌아왔어요. 할아버지가 눈물을 글썽이며 두 팔을 벌렸어요.' },
    { img: 'ending-2', text: `노을 진 하늘 위에서 ${PH_NAME}이 손을 흔들었어요. — 무한의 피라미드, 끝. 모카의 커피바에 들러 보세요!` }
  ];
  // 하늘 계단 (51층에 처음 오를 때)
  const SKY_STORY = [
    { img: 'sky-story', text: `피라미드 꼭대기가 열리고, 별빛 계단이 하늘 끝까지 이어졌어요. ${PH_NAME}이 그 앞에 섰어요.` },
    { img: 'sky-story', text: `"모카가 열어 준 길이다. 이번엔 내가 별까지 가 보겠다!" — 하늘 계단은 끝이 없어요. 얼마나 높이 오를 수 있을까요?` },
    { img: 'sky-story', text: '"왕님~! 저도 따라갈래요!" 어디선가 견습 마법사가 날아왔어요. 힘들 땐 하루 세 번, 마법으로 도와준대요.' }
  ];
  let storyAt = -1, storyList = STORY;
  function showStory(i, list) {
    const box = $('pyrStory');
    if (list) storyList = list;
    const L = storyList;
    if (i >= L.length) {
      box.hidden = true; storyAt = -1;
      if (L === STORY && !S.story) { S.story = 1; save(); }
      if (L === ENDING && !S.ending) { S.ending = 1; save(); drawCard(); try { window.dispatchEvent(new CustomEvent('pyramid:ending')); } catch (e) { /* 무시 */ } }
      if (L === SKY_STORY && !S.sky) { S.sky = 1; save(); }
      storyList = STORY;
      if (L === ENDING && skyOn() && !S.sky && (S.top | 0) >= FLOORS.length) { showStory(0, SKY_STORY); return; }   // 엔딩 다음 바로 하늘 계단
      return;
    }
    storyAt = i;
    $('pyrStoryImg').src = `./images/pyramid/${L[i].img}.webp`;
    $('pyrStoryText').textContent = L[i].text;
    $('pyrStoryHint').textContent = i < L.length - 1 ? '눌러서 넘기기' : L === ENDING ? '눌러서 닫기' : '눌러서 시작하기';
    box.classList.toggle('pyr-story--end', L === ENDING);
    box.classList.toggle('pyr-story--sky', L === SKY_STORY);
    box.hidden = false;
    if (box.animate) box.querySelector('.pyr-story__card').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  }

  // ============ 연결 ============
  function bind() {
    $('pyrUp').addEventListener('click', () => { if (view < viewMax()) showFloor(view + 1, 1); });
    $('pyrDn').addEventListener('click', () => { if (view > 0) showFloor(view - 1, -1); });
    // 층 칸을 위아래로 밀어도 층이 바뀌어요 (위로 밀면 위층)
    let vy = null;
    $('pyrView').addEventListener('pointerdown', (e) => { vy = e.clientY; });
    $('pyrView').addEventListener('pointerup', (e) => {
      if (vy == null) return; const dy = e.clientY - vy; vy = null;
      if (Math.abs(dy) < 40) return;
      if (dy > 0 && view < viewMax()) showFloor(view + 1, 1);
      else if (dy < 0 && view > 0) showFloor(view - 1, -1);
    });
    $('pyrStory').addEventListener('click', () => showStory(storyAt + 1));
    $('pyrStoryBtn').addEventListener('click', () => showStory(0, STORY));
    $('pyrEndBtn').addEventListener('click', () => showStory(0, ENDING));
    // 관리자만: 내 기록 초기화 (두 번 눌러야 돼요)
    let rsArm = 0;
    $('pyrReset').addEventListener('click', async () => {
      const b = $('pyrReset');
      if (!isAdm() || !G() || !G().pyramidReset) return;
      if (Date.now() - rsArm > 3000) { rsArm = Date.now(); b.textContent = '한 번 더 누르면 정말 지워져요'; setTimeout(() => { if (Date.now() - rsArm >= 3000) b.textContent = '내 피라미드 기록 초기화 (관리자)'; }, 3100); return; }
      rsArm = 0; b.disabled = true;
      try { const at = await G().pyramidReset(); S = { owner: S.owner, top: 0, clr: {}, cur: null, rsAt: at }; save(); fn = 0; F = null; rankAt = 0; toast('피라미드 기록을 처음부터로 돌렸어요'); drawTower(); }
      catch (e) { toast('초기화를 못 했어요. 인터넷을 확인해 주세요'); }
      b.disabled = false; b.textContent = '내 피라미드 기록 초기화 (관리자)';
    });
    $('pyrPhYes').addEventListener('click', phYes);
    $('pyrPhNo').addEventListener('click', phNo);
    $('pyrMage').addEventListener('click', mageOpen);
    $('pyrMgGem').addEventListener('click', () => mageCast('gem'));
    $('pyrMgUndo').addEventListener('click', () => mageCast('undo'));
    $('pyrMgClose').addEventListener('click', mageClose);
    $('pyrShopBtn').addEventListener('click', () => { if (shopAt(view)) shopOpen(!S.shopMet); });
    $('pyrBag').addEventListener('click', bagOpen);
    $('pyrMm').addEventListener('click', mummyOpen);
    $('pyrDiary').addEventListener('click', diaryOpen);
    $('pyrNpc').addEventListener('click', (e) => { if (e.target === $('pyrNpc')) { if (npcWho === 'merchant' || npcWho === 'bag') npcClose(); } });
    // 보스 문 앞 블랙 매지션: 입장 전에 수수께끼 (맞힌 층은 바로 들어가고 판에서 가호)
    $('pyrEnter').addEventListener('click', (e) => {
      if (rdPass || !needRiddle(view) || rdDone(view)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      riddleOpen(view);
    }, true);
    // 입장 버튼은 data-go="pyrplay" 라서 app.js 가 화면을 바꿔요. 그 전에 어느 층인지 정해 둬요
    $('pyrEnter').addEventListener('click', () => { pendingFloor = view; });
    $('pyrRestart').addEventListener('click', () => { if (fn) { if (S.cur && S.cur.f === fn) { S.cur = null; save(); } startFloor(fn); } });
    $('pyrMMain').addEventListener('click', () => {
      $('pyrModal').classList.remove('show');
      if ($('pyrModal').classList.contains('pyr-modal--ok')) { const b = document.querySelector('#screen-pyrplay [data-back]'); if (b) b.click(); }   // 계단 오르기: 피라미드로 돌아가 모카가 다음 층으로 올라가요
      else startFloor(fn);
    });
    $('pyrMBack').addEventListener('click', () => {
      $('pyrModal').classList.remove('show');
      if (!$('pyrModal').classList.contains('pyr-modal--ok')) climbTo = 0;
      const b = document.querySelector('#screen-pyrplay [data-back]'); if (b) b.click();   // app.js 뒤로가기와 같게
    });

    const board = $('pyrBoard');
    let sx = 0, sy = 0, tracking = false;
    board.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; tracking = true; });
    board.addEventListener('pointercancel', () => { tracking = false; });
    board.addEventListener('pointerup', (e) => {
      if (!tracking) return; tracking = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    window.addEventListener('keydown', (e) => {
      if (!$('screen-pyrplay').classList.contains('active') || $('pyrModal').classList.contains('show')) return;
      const map = { ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', a: 'left', w: 'up', d: 'right', s: 'down' };
      const d = map[e.key]; if (!d) return;
      e.preventDefault(); move(d);
    });
    // 게임 화면처럼 판 도중에는 페이지가 스크롤되지 않게 (game.js 와 같은 방법)
    document.addEventListener('touchmove', (e) => { if ($('screen-pyrplay').classList.contains('active') && e.cancelable) e.preventDefault(); }, { passive: false });
    window.addEventListener('themechange', () => tiles.forEach(paint));
    // 계정 기록이 들어오면(로그인·다른 기기) 맞춰요. 피라미드 화면이 아니면 깰 때·들어올 때 맞춰요
    window.addEventListener('cloud:ready', () => { if (isOn('pyramid')) { syncAccount(); drawRank(true); } });
    let rankRe = 0;
    window.addEventListener('gold:change', () => { if (isOn('pyramid')) { syncAccount(); drawTreasure(); drawStars(); clearTimeout(rankRe); rankRe = setTimeout(() => { rankAt = 0; drawRank(false); }, 400); } });   // 내 줄의 별·보물도 새로

    window.addEventListener('screenchange', (e) => {
      if (e.detail === 'pyramid') { stopClock(); drawTower(); } else stopWalk();
      if (e.detail !== 'pyrplay') mageClose(true);
      npcClose(true);
      if (e.detail !== 'pyrplay' && $('pyrPh') && !$('pyrPh').hidden) { phT.forEach(clearTimeout); phT = []; $('pyrPh').hidden = true; $('pyrPh').className = 'pyr-ph'; }
      if (e.detail === 'pyrplay') {
        checkOwner();
        let n = pendingFloor || (S.cur && S.cur.f) || Math.min(MAXF(), (S.top | 0) + 1);
        pendingFloor = 0;
        if (!unlocked(n)) n = Math.min(MAXF(), (S.top | 0) + 1);
        if (n === fn && !over && tiles.length && !F.secs) { updateHud(); return; }   // 잠깐 나갔다 온 같은 판
        startFloor(n, true);
        if (bless && !moves) setTimeout(() => toast('블랙 매지션의 가호: 이 판에서 한 번 되돌릴 수 있어요 (🎒)'), 400);
      }
    });
  }
  let pendingFloor = 0;

  window.AppPyramid = {
    FLOORS, TREASURES, rewardOf, floorOf,
    state: () => ({ top: S.top | 0, cur: S.cur ? S.cur.f : 0, total: MAXF() }),
    // (시험용) 판을 직접 놓아 보기
    _debug: { get tiles() { return tiles.map((t) => ({ v: t.v, r: t.r, c: t.c, w: t.w, d: t.d })); }, move, startFloor, showFloor, climb, win: () => win(), fail: (w) => fail(w || '시험'), pharaoh, skipFloor, get moves() { return moves; }, setTop(n) { S.top = n; save(); }, mageLeft, magePut(n) { S.mage = { d: today(), n }; save(); drawMageBtn(); }, shopOpen, bagOpen, riddleOpen, mummyOpen, residentsOnTower, get bless() { return bless; }, get extra() { return extra; }, bagPut(o) { S.bag = o; save(); drawBagBtn(); }, pieces }
  };
  bind();
})();
