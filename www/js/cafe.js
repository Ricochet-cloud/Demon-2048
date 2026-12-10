// 커피바 — 쉬어 가는 곳. 선반의 LP 를 턴테이블에 올리면 배경음악이 바뀌고, 바텐더 할아버지가 말을 걸어줘요
// 소리는 sound.js(AppSound.music)가 내고, 여기서는 화면만 그려요. 곡 목록은 js/cafetracks.js
(() => {
  'use strict';

  // 모카 여행 중(12/9~): 고양이 모카가 편지 한 장만 두고 사라졌어요. 카운터엔 모카 대신 편지(#cbLetter)가 놓여 있고, 할아버지가 모카 얘기를 해요.
  // 단골 카드 서비스(조커)는 할아버지가 대신 줘요.
  // 모카 귀환: 무한의 피라미드가 공개된 뒤(app.js PYR_PUBLIC) 누군가(나 포함) 50층을 처음 깨면 모두의 커피바에 모카가 돌아와요.
  // 친구 문서의 owned 'pt:50' 으로 알아내고(규칙 변경 없음), 한 번 알면 이 기기에 game2048.mochaBack {by,at} 로 기억해요
  const BACK_KEY = 'game2048.mochaBack', BACK_SEEN = 'game2048.mochaBackSeen';
  let mochaBack = null; try { mochaBack = JSON.parse(localStorage.getItem(BACK_KEY) || 'null'); } catch (e) { mochaBack = null; }
  const away = () => !mochaBack;
  const M = window.AppSound && window.AppSound.music;
  const bar = document.getElementById('cafeBar');
  if (!M || !bar) return;
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const TRACKS = M.tracks, MODES = window.CAFE_MODES || [{ id: 'one', label: '🔂 한 곡 반복' }, { id: 'all', label: '🔁 전체 반복' }, { id: 'shuffle', label: '🔀 섞어서' }];
  const rec = $('cbRec');
  let vis = -1, busy = false;   // vis: 지금 턴테이블에 올라가 있는 판
  const onScreen = () => location.hash === '#cafe' && bar.offsetParent !== null;
  // calm: 기기 '동작 줄이기'가 켜져 있고 설정에서 무시하지 않았을 때 (판 갈아 끼우기는 페이드만, 타자 효과는 빼요. 고양이는 다리 움직임 없이 천천히 걸어요)
  const calm = () => (window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
  // 단골 등급 (모은 도장 수로 정해요). 숨은 LP·단골 메뉴의 lv 도 이 도장 수예요
  const LEVELS = [
    { id: 'guest', name: '손님', at: 0, icon: '☕' },
    { id: 'regular', name: '단골', at: 10, icon: '🥐' },
    { id: 'vip', name: 'VIP', at: 30, icon: '🎩' },
    { id: 'owner', name: '바 지분 보유자', at: 80, icon: '🗝️' },
    { id: 'legend', name: '전설의 단골', at: 200, icon: '👑' }
  ];
  const levelOf = (n) => { let k = 0; LEVELS.forEach((l, i) => { if (n >= l.at) k = i; }); return k; };
  const stampsNow = () => (window.AppGold && window.AppGold.cafeStamps ? window.AppGold.cafeStamps().n : 0);
  const lvName = (need) => (LEVELS.find((l) => l.at === need) || { name: '도장 ' + need + '개' }).name;
  const motionLite = () => calm();   // 기기 동작 줄이기일 때만 조용하게 (설정 '타일 움직임 간략'은 타일에만)

  // ───────── LP 재킷 그림 ─────────
  const ART = {
    rain: '<g fill="#eef3f7" opacity=".92"><circle cx="24" cy="24" r="8"/><circle cx="34" cy="20" r="10"/><circle cx="43" cy="25" r="7"/><rect x="17" y="23" width="32" height="9" rx="4.5"/></g>'
      + '<g stroke="#d5e3ef" stroke-width="1.7" stroke-linecap="round" opacity=".85"><path d="M22 38l-2 6M31 38l-2 6M40 38l-2 6M26 47l-2 6M35 47l-2 6M44 47l-2 6"/></g>',
    moon: '<circle cx="35" cy="27" r="12" fill="#f3dc94"/><circle cx="41" cy="22" r="11" fill="#252a4f"/>'
      + '<g fill="#f3e6b8"><circle cx="15" cy="16" r="1.3"/><circle cx="50" cy="44" r="1.1"/><circle cx="20" cy="46" r="1.5"/><circle cx="46" cy="12" r="1"/></g>'
      + '<path d="M8 54q12-6 24 0t26 0" stroke="#4b5288" stroke-width="2" fill="none"/>',
    sun: '<circle cx="31" cy="27" r="10" fill="#fff5d4"/><g stroke="#fff5d4" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M31 10v4M31 40v4M14 27h4M44 27h4M19 15l3 3M40 36l3 3M43 15l-3 3M22 36l-3 3"/></g>'
      + '<rect x="6" y="46" width="50" height="10" fill="#c9752f" opacity=".6"/>',
    cup: '<path d="M18 30h22l-2 16H20z" fill="#f6ead6"/><path d="M40 33c6 0 6 9-1 9" fill="none" stroke="#f6ead6" stroke-width="2.4"/><ellipse cx="29" cy="49" rx="15" ry="2.5" fill="#f6ead6" opacity=".7"/>'
      + '<g stroke="#f6ead6" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"><path d="M25 25c-3-4 3-6 0-11M32 25c-3-4 3-6 0-11"/></g>'
      + '<path d="M46 12v13a3 3 0 1 1-2-2.8V12l7-2v4z" fill="#f0b95a"/>',
    dawn: '<rect x="0" y="36" width="62" height="26" fill="#3f3462" opacity=".65"/><path d="M14 36a17 17 0 0 1 34 0z" fill="#ffd9a8"/>'
      + '<g stroke="#ffd9a8" stroke-width="1.6" opacity=".6"><path d="M8 42h46M14 48h34M20 54h22"/></g><circle cx="48" cy="13" r="1.4" fill="#fff"/><circle cx="16" cy="18" r="1" fill="#fff"/>',
    // 숨은 LP 재킷
    bossa: '<path d="M8 50q14-8 23 0t23 0v12H8z" fill="#244022" opacity=".7"/><g transform="rotate(-28 31 32)"><ellipse cx="31" cy="40" rx="10" ry="9" fill="#e7b46a"/><ellipse cx="31" cy="30" rx="7.5" ry="7" fill="#e7b46a"/>'
      + '<circle cx="31" cy="35" r="3" fill="#4a2a12"/><rect x="29.6" y="6" width="2.8" height="24" fill="#6b3f1f"/><rect x="28.5" y="4" width="5" height="5" rx="1" fill="#4a2a12"/></g>'
      + '<g fill="#f3e2b0"><path d="M46 14v9a2.4 2.4 0 1 1-1.6-2.2V14z"/><path d="M14 18v7a2 2 0 1 1-1.4-1.8V18z"/></g>',
    velvet: '<path d="M0 0h62v8q-8 10-16 2t-15 2-15-2-16 0z" fill="#b8344f"/><path d="M0 8v54h10q-4-30 2-54z M62 8v54H52q4-30-2-54z" fill="#5a1020"/>'
      + '<path d="M25 30l-7-4v8z M37 30l7-4v8z" fill="#e8c27a"/><circle cx="31" cy="30" r="2.6" fill="#e8c27a"/><path d="M22 46h18" stroke="#e8c27a" stroke-width="1.4" opacity=".7"/>',
    waltz: '<rect x="15" y="30" width="32" height="20" rx="2" fill="#f6e7c8"/><path d="M15 30l4-10h24l4 10z" fill="#e9cfa0"/><circle cx="31" cy="40" r="4" fill="#c9a2d8"/>'
      + '<path d="M47 40h5v-4" fill="none" stroke="#f6e7c8" stroke-width="2"/><g fill="#fff0f6"><circle cx="20" cy="12" r="1.3"/><circle cx="44" cy="10" r="1"/><circle cx="52" cy="22" r="1.2"/></g>'
      + '<path d="M28 8l1.5 4 4 .4-3 2.6 1 4-3.5-2.2-3.5 2.2 1-4-3-2.6 4-.4z" fill="#fff0f6" opacity=".9"/>',
    legend: '<circle cx="31" cy="34" r="17" fill="none" stroke="#2a1a0a" stroke-width="1.2" opacity=".5"/><path d="M20 30h22v6a11 11 0 0 1-22 0z" fill="#2a1a0a"/><path d="M42 31.5c5 0 5 7-1 7" fill="none" stroke="#2a1a0a" stroke-width="2.2"/>'
      + '<path d="M20 22l4 3 3-6 4 6 4-6 3 6 4-3-2 6H22z" fill="#fff3c4" stroke="#2a1a0a" stroke-width="1"/><g fill="#fff3c4"><circle cx="10" cy="12" r="1.4"/><circle cx="52" cy="50" r="1.2"/><circle cx="50" cy="12" r="1"/></g>'
  };
  const labelBg = (t) => 'radial-gradient(circle, ' + t.label + ' 0 58%, ' + t.color[1] + ' 60% 100%)';

  // ───────── 장면 크기: 400×262 로 그린 걸 화면 너비에 맞춰 줄여요 ─────────
  const stage = $('cbStage');
  function fit() { if (stage.clientWidth) stage.style.setProperty('--k', (stage.clientWidth / 400).toFixed(4)); }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); else window.addEventListener('resize', fit);

  // ───────── 창밖: 시간대(새벽·아침·낮·저녁·밤)와 날씨 ─────────
  // 날씨는 바깥 서비스 없이 날짜와 3시간 단위로 정해요. 같은 시각이면 친구들 모두 같은 날씨를 봐요 (겨울엔 눈, 여름엔 비가 잦아요)
  const PHASES = {
    dawn:    { name: '새벽', glass: ['#3f3462', '#b77a9a', '#ffcf9e'], sun: [300, 100, 10, '#ffc98a', .85], moon: false, stars: .35, city: '#5a3a4a', lit: .5, glow: .35, dim: .12 },
    morning: { name: '아침', glass: ['#bfe0f2', '#f3e3c0', '#f7c98a'], sun: [290, 46, 10, '#fff6d6', .9], moon: false, stars: 0, city: '#9a6a52', lit: 0, glow: .3, dim: 0 },
    day:     { name: '낮', glass: ['#8fc3e6', '#cfe6f2', '#f3dcae'], sun: [342, 40, 11, '#fffbe8', .95], moon: false, stars: 0, city: '#8a6a58', lit: 0, glow: .28, dim: 0 },
    evening: { name: '저녁', glass: ['#ffd58a', '#f0a457', '#b65e38'], sun: [342, 52, 11, '#fff0c4', .75], moon: false, stars: 0, city: '#8d4a2f', lit: .3, glow: .5, dim: .04 },
    night:   { name: '밤', glass: ['#141a3a', '#252a4f', '#3a2e52'], sun: [342, 46, 10, '#f3dc94', .95], moon: true, stars: 1, city: '#1c1830', lit: 1, glow: .68, dim: .2 }
  };
  const WX = { clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' };
  const WX_ICON = { clear: '☀', cloudy: '☁', rain: '☂', snow: '❄' };
  // 달마다 [맑음, 흐림, 비, 눈] 확률(%)
  const SEASON = [[45, 25, 5, 25], [45, 25, 5, 25], [50, 25, 20, 5], [50, 25, 25, 0], [55, 20, 25, 0], [40, 20, 40, 0],
    [35, 20, 45, 0], [40, 20, 40, 0], [55, 25, 20, 0], [60, 25, 15, 0], [50, 25, 20, 5], [40, 25, 5, 30]];
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function skyNow(t) {
    const d = new Date(t || Date.now()), h = d.getHours();
    const phase = (h >= 20 || h < 5) ? 'night' : h < 7 ? 'dawn' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening';
    const r = hash(d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + '/' + Math.floor(h / 3)) % 100;
    const p = SEASON[d.getMonth()];
    let acc = 0, wx = 'clear';
    ['clear', 'cloudy', 'rain', 'snow'].some((k, i) => { acc += p[i]; if (r < acc) { wx = k; return true; } return false; });
    if (window.AppXmas && window.AppXmas.on(d)) wx = 'snow';   // 연말 꾸미기(12월): 창밖은 늘 눈 (js/xmas.js)
    return { phase, wx };
  }
  let sky = { phase: '', wx: '' };
  const SVGNS = 'http://www.w3.org/2000/svg';
  function particles(wx) {
    const g = $('cbWx'); g.textContent = '';
    if (wx !== 'rain' && wx !== 'snow') return;
    const still = calm(), n = motionLite() ? 10 : 22;
    for (let i = 0; i < n; i++) {
      const x = 250 + Math.random() * 130, y = 20 + Math.random() * 100;
      const e = document.createElementNS(SVGNS, wx === 'rain' ? 'line' : 'circle');
      if (wx === 'rain') { e.setAttribute('x1', x); e.setAttribute('y1', y - 30); e.setAttribute('x2', x - 2); e.setAttribute('y2', y - 22); }
      else { e.setAttribute('cx', x); e.setAttribute('cy', y - 30); e.setAttribute('r', (0.9 + Math.random() * 1.1).toFixed(1)); }
      e.setAttribute('class', wx === 'rain' ? 'cb-drop' : 'cb-flake');
      if (!still) { e.style.animationDelay = (-Math.random() * (wx === 'rain' ? 0.8 : 6)).toFixed(2) + 's'; e.style.animationDuration = (wx === 'rain' ? 0.6 + Math.random() * 0.3 : 4 + Math.random() * 3).toFixed(2) + 's'; }
      else e.setAttribute('transform', 'translate(0 ' + (Math.random() * 90).toFixed(0) + ')');
      g.appendChild(e);
    }
  }
  function paintSky(force, at) {
    const now = skyNow(at);
    if (!force && now.phase === sky.phase && now.wx === sky.wx) return;
    sky = now;
    const P = PHASES[now.phase], wet = now.wx !== 'clear';
    const glass = wet ? P.glass.map((c) => mix(c, now.phase === 'night' ? '#20223a' : '#9aa0aa', now.wx === 'cloudy' ? 0.35 : 0.5)) : P.glass;
    ['cbG0', 'cbG1', 'cbG2'].forEach((id, i) => $(id).setAttribute('stop-color', glass[i]));
    const sun = $('cbSun'), [sx, sy, sr, sc, so] = P.sun;
    sun.setAttribute('cx', sx); sun.setAttribute('cy', sy); sun.setAttribute('r', sr); sun.setAttribute('fill', sc);
    sun.setAttribute('opacity', wet ? so * 0.25 : so);
    const cut = $('cbMoonCut'); cut.setAttribute('opacity', P.moon ? (wet ? 0.25 : 1) : 0); cut.setAttribute('fill', glass[1]);
    $('cbStars').setAttribute('opacity', wet ? 0 : P.stars);
    const cl = $('cbClouds');
    cl.setAttribute('opacity', now.wx === 'clear' ? 0 : 0.9);
    cl.setAttribute('fill', now.phase === 'night' ? '#3a3c55' : now.wx === 'rain' ? '#8f939c' : '#e4e0dc');
    $('cbCity').setAttribute('fill', P.city);
    $('cbLit').setAttribute('opacity', P.lit);
    $('cbGlowStop').setAttribute('stop-opacity', P.glow);
    $('cbDim').setAttribute('opacity', P.dim);
    particles(now.wx);
    $('cbWxTag').textContent = (now.wx === 'clear' && P.moon ? '☾' : WX_ICON[now.wx]) + ' ' + WX[now.wx] + ' · ' + P.name;
    bar.dataset.phase = now.phase; bar.dataset.wx = now.wx;
  }
  function mix(a, b, k) {
    const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const x = p(a), y = p(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  const WX_TALK = {
    rain: ['비가 오는구먼. 이런 날엔 따뜻한 걸 마셔야 해.', '빗소리 들리나? 판 소리랑 제법 어울리지.'],
    snow: ['눈이 오네. 오늘은 창가 자리가 명당이야.', '눈 오는 날엔 코코아지. 마시멜로도 하나 올려 줄까?'],
    cloudy: ['하늘이 좀 흐리지? 그래도 여긴 늘 따뜻하다네.'],
    clear: ['날이 맑구먼. 한 판 하고 바람 좀 쐬고 와도 좋아.'],
    night: ['별이 잘 보이는 밤이구먼. 조명은 조금 낮춰 두지.']
  };
  const XMAS_TALK = () => [away() ? '창가에 트리 놓아 봤다네. 별 건드리던 녀석이 없으니 영 허전하구먼.' : '창가에 트리 놓아 봤다네. 꼭대기 별은 모카가 자꾸 건드려서 큰일이야.', '연말이구먼. 올해도 여기 자주 와 줘서 고맙네.', '눈 오는 12월엔 캐럴 판이 제격인데… 오늘은 자네가 골라 보게.', '한 해 마무리는 따뜻한 코코아 한 잔으로 하는 거라네.']
  const wxTalk = () => (window.AppXmas && window.AppXmas.on() ? XMAS_TALK().concat(WX_TALK.snow) : sky.wx === 'clear' && sky.phase === 'night' ? WX_TALK.night : WX_TALK[sky.wx] || []);

  // ───────── 할아버지 말 ─────────
  const LINES_ALL = [
    '천천히 해도 괜찮아. 커피는 식으면 또 내려 주면 되거든.',
    '잘 안 풀리는 날도 있는 법이지. 한 곡 듣고 다시 해 보게.',
    '물 한 잔 마시고 하게. 어깨도 한 번 쭉 펴 보고.',
    '오늘도 왔구먼. 늘 앉던 자리 비워 뒀다네.',
    '타일은 도망 안 가. 차 한 모금 하고 합쳐도 늦지 않아.',
    '판은 바늘이 천천히 지나가야 소리가 좋아. 2048 도 그렇지.',
    '자네, 생각보다 훨씬 잘하고 있어. 내가 오래 봐서 알아.',
    '창밖 좀 보게. 오늘 하늘도 꽤 괜찮구먼.',
    '큰 숫자는 구석에 붙여 두게. 내 컵도 늘 같은 자리에 둔다네.',
    '음악은 내가 챙길 테니, 자네는 한 판 더 하고 오게.',
    '눈이 뻑뻑하면 잠깐 먼 데를 보게. 노래 한 소절이면 충분해.',
    '이 컵은 벌써 서른 번째 닦는 중이야. 반짝여야 기분이 좋거든.',
    '듀얼에서 졌다고? 허허, 다음 판은 이 판 틀어 놓고 해 보게.',
    '여긴 점수 안 매기는 곳이라네. 편하게 쉬다 가게.',
  ];
  const LINES_AWAY = [
    '모카 녀석, 밥은 잘 챙겨 먹고 다니는지 모르겠구먼.',
    '카운터가 이렇게 넓었나… 모카가 없으니 휑하네.',
    '편지 읽어 봤나? 피라미드라니, 고양이가 무슨 배짱인지. 허허.',
    '모카 자리는 그대로 비워 뒀다네. 돌아오면 바로 눕게.'
  ];
  const LINES_PYR = [   // 피라미드가 공개된 뒤에만
    '게임 모드에 \'무한의 피라미드\'가 생겼다더군. 모카 녀석, 거기 있는 게 틀림없어.',
    '피라미드 꼭대기까지 가면 모카를 데려올 수 있을지도 모르겠구먼. 자네가 좀 가 봐 주겠나?'
  ];
  const LINES_HOME = [
    '모카 봤나? 저 녀석이 이 가게 진짜 사장이라네.',
    '고양이는 카운터에 올라오면 안 되는데… 모카는 말을 안 들어. 허허.'
  ];
  const LINES_BACK = [   // 모카가 돌아온 뒤에만. {b} 자리에 데려온 사람 이름
    '모카가 피라미드 얘기를 밤새 하더구먼. 냥냥거려서 하나도 못 알아들었지만. 허허.',
    '{b} 덕분에 카운터가 다시 따뜻해졌다네.',
    '모카 목에 금빛 모래가 아직 묻어 있더라고. 꼭대기까지 갔다 온 게 맞나 봐.'
  ];
  const backBy = () => (mochaBack && mochaBack.by) || '누군가';
  const iga = (w) => { const c = (w || '').charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '이' : '가'; };   // 받침 있으면 '이', 없으면 '가'
  const LINES = () => (away() ? LINES_ALL.concat(LINES_AWAY, window.PYR_PUBLIC === true ? LINES_PYR : []) : LINES_ALL.concat(LINES_HOME, LINES_BACK.map((x) => x.split('{b}').join(backBy()))));
  const NICK = [   // {n} 자리에 닉네임이 들어가요
    '{n}, 오늘은 몇 점까지 갔나? 어제보다 한 칸이면 충분하다네.',
    '어이 {n}, 커피 한 잔 더 할 텐가?',
    '{n} 자리는 늘 비워 두지. 단골이니까.'
  ];
  const IDLE = [
    '판 하나 걸어 줄까? 아래 선반에서 마음 가는 걸로 골라 보게.',
    '조용한 것도 좋지. 듣고 싶어지면 언제든 말하게.',
    '바늘은 쉬고 있다네. 재생 버튼만 누르면 금방 돌아가.'
  ];
  const GREET = [   // [시작 시각, 끝 시각, 인사들]
    [5, 11, ['좋은 아침이구먼. 따뜻한 거 한 잔 내려 놨다네.', '일찍 왔구먼. 아침엔 커피 향부터 맡아야 하루가 풀리지.']],
    [11, 14, ['점심은 먹고 왔나? 빈속에 커피는 안 된다네.', '어서 오게. 한낮엔 잔잔한 판이 제격이지.']],
    [14, 18, ['오후엔 살짝 나른하지? 한 잔 하고 쉬어 가게.', '왔구먼. 창가 햇살이 딱 좋을 때야.']],
    [18, 23, ['오늘 하루도 수고 많았네. 편하게 앉게.', '저녁이구먼. 오늘은 어떤 판으로 마무리할까?']],
    [23, 29, ['이 시간까지 깨어 있구먼. 무리하지 말고, 한 곡만 듣고 가게.', '밤이 깊었네. 따뜻한 우유라도 한 잔 줄까?']]
  ];
  const nick = () => { try { return (window.AppCloud && window.AppCloud.nickname) || ''; } catch (e) { return ''; } };
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  function greeting() {
    let h = new Date().getHours(); if (h < 5) h += 24;
    const g = GREET.find(([a, b]) => h >= a && h < b) || GREET[0];
    const n = nick();
    const w = Math.random() < 0.4 ? wxTalk() : [];
    return (n ? '어서 오게, ' + n + '. ' : '') + any(w.length ? w : g[2]);
  }
  let lastLine = '', typeT = 0, hideT = 0, talkT = 0;
  function say(text) {
    const g = $('cbGrandpa');
    g.classList.remove('nod'); void g.offsetWidth; g.classList.add('nod');
    const b = $('cbBubble'), a = $('cbSayA'), r = $('cbSayB');
    clearInterval(typeT); clearTimeout(hideT);
    b.classList.add('show');
    if (calm()) { a.textContent = text; r.textContent = ''; }
    else {
      let k = 0; a.textContent = ''; r.textContent = text;   // 숨은 글자로 말풍선 크기를 먼저 잡아 두고 한 글자씩 보여줘요
      typeT = setInterval(() => { k++; a.textContent = text.slice(0, k); r.textContent = text.slice(k); if (k >= text.length) clearInterval(typeT); }, 40);
    }
    g.classList.add('talking'); clearTimeout(talkT);
    talkT = setTimeout(() => g.classList.remove('talking'), calm() ? 1200 : text.length * 40 + 400);   // 글자가 나오는 동안 입을 움직여요
    hideT = setTimeout(() => b.classList.remove('show'), text.length * 40 + 5200);
  }
  function talk() {
    $('cbHint').style.opacity = '0';
    const st = M.state(), n = nick();
    let pool = LINES();
    const r = Math.random();
    if (!st.on && r < 0.5) pool = IDLE;
    else if (st.on && TRACKS[st.track].talk && r < 0.4) pool = TRACKS[st.track].talk;
    else if (n && r > 0.82) pool = NICK.map((x) => x.split('{n}').join(n));
    else if (r > 0.66 && wxTalk().length) pool = wxTalk();
    let text; do { text = any(pool); } while (pool.length > 1 && text === lastLine);
    lastLine = text; say(text);
  }
  $('cbGrandpa').addEventListener('click', talk);

  // ───────── LP 선반 ─────────
  const slots = [], names = [];
  // 숨은 LP 는 아래 '단골 선반' 한 줄에 따로 놓아요
  if (TRACKS.some((t) => t.lv)) {
    const crate = document.createElement('div'); crate.className = 'cb-crate cb-crate--reg';
    crate.innerHTML = '<div class="cb-regtag">☕ 단골 선반 <small>도장을 모으면 한 장씩 열려요</small></div><div class="cb-row" id="cbRow2"></div><div class="cb-names" id="cbNames2"></div>';
    $('cbRow').parentNode.after(crate);
  }
  TRACKS.forEach((t, i) => {
    const slot = document.createElement('div'); slot.className = 'cb-slot';
    const peek = document.createElement('div'); peek.className = 'cb-peek';
    const pl = document.createElement('div'); pl.className = 'cb-lbl'; pl.style.background = labelBg(t); peek.appendChild(pl);
    const jk = document.createElement('button'); jk.type = 'button'; jk.className = 'cb-jk'; jk.setAttribute('aria-label', t.name + ' — ' + t.desc);
    jk.style.background = 'linear-gradient(160deg, ' + t.color[0] + ', ' + t.color[1] + ')';
    jk.innerHTML = '<svg viewBox="0 0 62 62" aria-hidden="true">' + (ART[t.art] || '') + '</svg>';
    jk.addEventListener('click', () => choose(i));
    if (t.lv) { const lk = document.createElement('span'); lk.className = 'cb-lock'; lk.innerHTML = '<b>🔒</b><small></small>'; lk.querySelector('small').textContent = '도장 ' + t.lv; jk.appendChild(lk); }
    slot.append(peek, jk); $(t.lv ? 'cbRow2' : 'cbRow').appendChild(slot); slots.push(slot);
    const n = document.createElement('span'); n.textContent = t.name; $(t.lv ? 'cbNames2' : 'cbNames').appendChild(n); names.push(n);
  });
  const isLocked = (i) => (M.locked ? M.locked(i) : false);
  function markShelf() {
    slots.forEach((s, i) => {
      const lk = isLocked(i), t = TRACKS[i];
      s.classList.toggle('on', i === vis); names[i].classList.toggle('on', i === vis);
      s.classList.toggle('locked', lk);
      names[i].textContent = lk ? '???' : t.name;
      s.querySelector('.cb-jk').setAttribute('aria-label', lk ? '잠긴 판 — ' + lvName(t.lv) + ' 등급에서 열려요' : t.name + ' — ' + t.desc);
    });
  }
  function setRecord(i) { vis = i; $('cbRecLbl').style.background = labelBg(TRACKS[i]); rec.classList.remove('out'); markShelf(); }

  // 판 바꾸기 (판을 갈아 끼우는 느낌): 선반에서 고른 판이 재킷 위로 쓱 빠져나오고 나머지 선반은 흐려져요 →
  // 톤암이 올라가고 턴테이블의 원래 판이 들려 사라지고 → 새 판이 위에서 천천히 내려앉고 → 바늘이 넘어가며 돌기 시작해요.
  // 날아가는 구간은 없어요. 기기 '동작 줄이기'면 움직임 없이 살짝 페이드만 해요.
  // 움직임은 element.animate(Web Animations)로 해요: cafe.css 의 동작 줄이기 규칙(transition·animation 끄기)과 안 겹치고,
  // translate·scale 속성만 써서 판이 도는 CSS 애니메이션(transform: rotate)도 안 건드려요.
  const anim = (el, frames, ms, ease) => {
    if (!el || !el.animate) return Promise.resolve();
    try {
      const a = el.animate(frames, { duration: ms, easing: ease || 'ease', fill: 'forwards' });
      (el._cbA || (el._cbA = [])).push(a);
      return a.finished.then(() => a, () => a);
    } catch (e) { return Promise.resolve(); }
  };
  const clearAnim = (el) => { if (el && el._cbA) { el._cbA.forEach((a) => a.cancel()); el._cbA = []; } };   // 내가 붙인 움직임만 지워요 (판 돌기 CSS 는 그대로)
  function pullFromShelf(i, quiet) {   // 선반: 고른 판이 재킷에서 위로 빠져나와요
    const slot = slots[i], peek = slot.querySelector('.cb-peek');
    const shelf = slot.closest('.cb-shelf') || bar;
    shelf.classList.add('cb-picking'); slot.classList.add('pulled');
    if (quiet) return anim(peek, [{ opacity: 1, filter: 'brightness(1)' }, { opacity: 1, filter: 'brightness(1.6) drop-shadow(0 0 6px rgba(255,200,110,.8))' }], 300, 'ease-out');
    return anim(peek, [{ translate: '0 0', filter: 'brightness(1)' }, { translate: '0 -42%', filter: 'brightness(1.25) drop-shadow(0 6px 6px rgba(0,0,0,.55))' }], 320, 'cubic-bezier(.25,.8,.3,1)');
  }
  function backToShelf(i) {
    const slot = slots[i]; if (!slot) return;
    (slot.closest('.cb-shelf') || bar).classList.remove('cb-picking'); slot.classList.remove('pulled');
    clearAnim(slot.querySelector('.cb-peek'));
  }
  async function swapTo(i, pick) {
    busy = true;
    if (pick && window.AppGold) window.AppGold.mission('lp');   // 오늘 미션: LP 골라 틀기
    const quiet = calm();
    try {
      if (!onScreen()) { setRecord(i); if (pick) M.select(i); return; }
      const wasOn = M.state().on, hadRec = vis >= 0 && !rec.classList.contains('out');
      bar.classList.add('lift');
      const steps = [wait(wasOn && !quiet ? 420 : 160)];
      if (pick) steps.push(pullFromShelf(i, quiet));
      await Promise.all(steps);
      clearAnim(rec);
      if (hadRec) {   // 원래 판을 살짝 들어 올리며 치워요
        await anim(rec, quiet ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, translate: '0 0', scale: '1' }, { opacity: 0, translate: '0 -10px', scale: '1.04' }], quiet ? 260 : 300, 'ease-in');
      }
      rec.classList.remove('out');
      vis = i; $('cbRecLbl').style.background = labelBg(TRACKS[i]);
      if (pick) backToShelf(i);
      markShelf();   // 선반의 그 칸은 '빈 재킷'(on)이 돼요
      // 새 판이 위에서 천천히 내려앉아요 (그림자가 판 아래로 좁아지며 '툭' 놓이는 느낌)
      await anim(rec, quiet ? [{ opacity: 0 }, { opacity: 1 }] : [
        { opacity: 0, translate: '0 -26px', scale: '1.1', boxShadow: '0 22px 18px rgba(0,0,0,.35), 0 0 0 1px #0c0c0c' },
        { opacity: 1, offset: 0.35 },
        { opacity: 1, translate: '0 1px', scale: '1', boxShadow: '0 2px 3px rgba(0,0,0,.5), 0 0 0 1px #0c0c0c', offset: 0.88 },
        { opacity: 1, translate: '0 0', scale: '1', boxShadow: '0 0 0 1px #0c0c0c' }
      ], quiet ? 420 : 700, quiet ? 'ease-out' : 'cubic-bezier(.3,.6,.35,1)');
      clearAnim(rec);
      if (!quiet) await wait(120);   // 판이 자리 잡고 한 박자 쉬었다가 바늘이 넘어가요
      if (pick) M.select(i);
    } finally {
      if (pick) backToShelf(i);
      clearAnim(rec);
      if (vis !== i) setRecord(i);
      bar.classList.remove('lift'); busy = false;   // lift 가 빠지면 톤암이 판 위로 넘어가고 판이 돌기 시작해요
      draw();
    }
  }
  function choose(i) {
    if (busy) return;
    if (isLocked(i)) {   // 잠긴 판: 할아버지가 언제 열리는지 알려줘요
      const t = TRACKS[i], left = t.lv - stampsNow();
      say('그 판은 \'' + lvName(t.lv) + '\' 손님한테만 틀어 준다네. 도장 ' + left + '개만 더 모아 오게.');
      return;
    }
    const st = M.state();
    if (i === vis) { M.setOn(!st.on); return; }   // 이미 올라간 판을 또 누르면 재생/멈춤
    swapTo(i, true);
  }
  function pick(dir) {
    const n = TRACKS.length, at = vis < 0 ? 0 : vis, st = M.state();
    const open = TRACKS.map((_, k) => k).filter((k) => !isLocked(k));
    if (st.mode === 'shuffle' && open.length > 1) { let k; do { k = open[Math.floor(Math.random() * open.length)]; } while (k === at); return k; }
    let k = at;
    for (let c = 0; c < n; c++) { k = (k + dir + n) % n; if (!isLocked(k)) return k; }
    return 0;
  }

  // ───────── 화면 그리기 ─────────
  function draw() {
    const st = M.state(), tr = TRACKS[st.track] || TRACKS[0];
    bar.classList.toggle('playing', !!st.on);
    bar.classList.toggle('lite', motionLite());
    $('cbNowT').textContent = tr.name; $('cbNowD').textContent = tr.desc;
    const vol = $('cbVol');
    if (document.activeElement !== vol) vol.value = Math.round(st.vol * 100);
    vol.style.setProperty('--v', vol.value + '%'); $('cbVolN').textContent = vol.value + '%';
    $('cbMode').textContent = (MODES.find((m) => m.id === st.mode) || MODES[0]).label;
    const home = $('homeCafe'); if (home) home.textContent = (st.on ? '♪ ' : '쉬는 중 · ') + tr.name;
    if (vis < 0) setRecord(st.track);
    else if (st.track !== vis && !busy) swapTo(st.track, false);   // 곡이 끝나 자동으로 넘어가면 판도 바꿔 끼워요
  }

  $('cbPlay').addEventListener('click', () => { if (!busy) M.setOn(!M.state().on); });
  $('cbPrev').addEventListener('click', () => { if (!busy) swapTo(pick(-1), true); });
  $('cbNext').addEventListener('click', () => { if (!busy) swapTo(pick(1), true); });
  $('cbMode').addEventListener('click', () => { const i = MODES.findIndex((m) => m.id === M.state().mode); M.setMode(MODES[(i + 1) % MODES.length].id); });
  $('cbVol').addEventListener('input', (e) => {
    const v = e.target.value; $('cbVolN').textContent = v + '%'; e.target.style.setProperty('--v', v + '%');
    M.setVol(v / 100);
  });

  // ───────── 고양이 모카: 카운터 위를 걷다가 앉았다가 졸아요. 누르면 야옹 ─────────
  const catEl = $('cbCat'), meowEl = $('cbMeow');
  const CAT_MIN = 6, CAT_MAX = 142, CAT_SPEED = 26;   // 장면 좌표(px). 오른쪽 턴테이블 뒤로는 안 가요
  const MEOWS = ['야옹~', '냐앙', '먀옹?', '골골골…', '냥!'];
  const CAT_TALK = ['모카가 자네를 좋아하는구먼.', '모카야, 손님 귀찮게 하지 말거라.', '그 녀석 배 만지면 문다네. 조심하게.', '모카도 이 판을 좋아해. 꼬리 흔드는 거 보게.'];
  let catX = 60, catT = 0, catState = 'sit', meowT = 0;
  function catPose(st) { catState = st; catEl.classList.remove('walk', 'sit', 'sleep'); catEl.classList.add(st); }
  function catPlace(x, sec) { catEl.style.setProperty('transition', 'left ' + (sec || 0) + 's linear', 'important');   // 동작 줄이기여도 자리 옮기기는 보이게 (CSS 의 transition: none 보다 앞서요)
     catEl.style.left = x + 'px'; catX = x; }
  function catNext(ms) { clearTimeout(catT); if (onScreen() && !away()) catT = setTimeout(catStep, ms); }   // 동작 줄이기여도 돌아다녀요 (CSS 에서 다리·꼬리 움직임만 멈춰요)
  function catStep() {
    if (!onScreen() || document.hidden) return;
    const r = Math.random(), lite = motionLite();
    if (catState === 'sleep' && r < 0.6) { catNext(6000 + Math.random() * 6000); return; }   // 졸면 좀 더 자요
    if (r < (lite ? 0.35 : 0.55)) {
      let to; do { to = Math.round(CAT_MIN + Math.random() * (CAT_MAX - CAT_MIN)); } while (Math.abs(to - catX) < 30);
      const sec = Math.abs(to - catX) / CAT_SPEED;
      catEl.style.setProperty('--dir', to > catX ? 1 : -1);
      catPose('walk'); catPlace(to, sec);
      catT = setTimeout(() => { catPose('sit'); catNext(2500 + Math.random() * 4000); }, sec * 1000);
    } else if (r < 0.8) { catPose('sit'); catNext(4000 + Math.random() * 5000); }
    else { catPose('sleep'); catNext(9000 + Math.random() * 9000); }
  }
  function meow(text) {
    clearTimeout(meowT);
    meowEl.textContent = text;
    meowEl.style.left = Math.max(4, catX + 4) + 'px';
    meowEl.classList.add('show');
    meowT = setTimeout(() => meowEl.classList.remove('show'), 1600);
  }
  catEl.addEventListener('click', () => {
    clearTimeout(catT);
    const woke = catState === 'sleep';
    if (catState === 'walk') { const now = catEl.getBoundingClientRect(), sc = $('cbScene').getBoundingClientRect(), k = sc.width / 400; catPlace(Math.round((now.left - sc.left) / k), 0); }
    catPose('sit');
    catEl.classList.remove('hop'); void catEl.offsetWidth; catEl.classList.add('hop');
    meow(woke ? '냥…?' : any(MEOWS));
    catEl.classList.add('meow'); setTimeout(() => catEl.classList.remove('meow'), 900);
    if (window.AppSound) window.AppSound.play('meow');
    if (Math.random() < 0.3) setTimeout(() => say(any(CAT_TALK)), 700);
    catNext(3000 + Math.random() * 3000);
  });
  catEl.addEventListener('animationend', (e) => { if (e.animationName === 'cb-cat-hop') catEl.classList.remove('hop'); });
  // ───────── 그림 칸 넘기기 (할아버지 6칸 · 모카 8칸). CSS 애니메이션은 아이폰에서 안 넘어가는 경우가 있어서 직접 넘겨요 ─────────
  const gpImg = document.querySelector('.cb-gpimg'), catImg = document.querySelector('.cb-catimg');
  const showFrame = (el, i, n) => { const v = (i / (n - 1) * 100).toFixed(3) + '% 0'; if (el.style.backgroundPosition !== v) el.style.backgroundPosition = v; };
  let tick = 0, spriteT = 0, blinkAt = 20;
  function spriteTick() {
    tick++;
    const g = $('cbGrandpa'), quiet = calm() || motionLite();   // 동작 줄이기·간략이면 같은 움직임을 천천히 (멈추지는 않아요)
    // 할아버지: 말할 땐 입(2·3), 음악이 나오면 컵 닦기(4·5), 아니면 가만히(0) + 가끔 깜빡(1)
    let gf = 0;
    if (g.classList.contains('talking')) gf = 2 + (Math.floor(tick / (quiet ? 2 : 1)) % 2);
    else if (bar.classList.contains('playing')) gf = 4 + (Math.floor(tick / (quiet ? 5 : 3)) % 2);
    else if (tick >= blinkAt) { gf = 1; if (tick >= blinkAt + 2) blinkAt = tick + 18 + Math.floor(Math.random() * 22); }
    showFrame(gpImg, gf, 6);
    // 모카: 걷기 0~3, 앉기 4, 졸기 5·6, 야옹 7
    let cf = 4;
    if (catEl.classList.contains('meow')) cf = 7;
    else if (catState === 'walk') cf = Math.floor(tick / (quiet ? 2 : 1)) % 4;
    else if (catState === 'sleep') cf = 5 + (Math.floor(tick / 7) % 2);
    showFrame(catImg, cf, 8);
  }
  function spriteRun(on) { clearInterval(spriteT); if (on) { spriteTick(); spriteT = setInterval(spriteTick, 160); } }
  // 모카가 여행 중이면 카운터엔 모카 대신 편지가 놓여 있어요. 누르면 편지를 펼쳐 봐요
  const LETTER_SEEN = 'game2048.mochaLetter';
  function letterOpen() {
    $('cbLetterBox').hidden = false;
    if (window.AppSound) window.AppSound.play('click');
    try { localStorage.setItem(LETTER_SEEN, '1'); } catch (e) { /* 무시 */ }
    $('cbLetter').classList.remove('new');
  }
  $('cbLetter').addEventListener('click', letterOpen);
  $('cbLetterBox').addEventListener('click', () => {
    $('cbLetterBox').hidden = true;
    setTimeout(() => { if (onScreen()) say(any(['끝까지 고양이답구먼… 돌아오면 츄르나 잔뜩 줘야지.', '꼭대기에서 뭘 보려는 건지. 무사히만 돌아오너라, 모카야.'])); }, 300);
  });
  function catEnter() {
    drawBack();
    if (away()) {
      catEl.hidden = true; $('cbLetter').hidden = false;
      let seen = false; try { seen = localStorage.getItem(LETTER_SEEN) === '1'; } catch (e) { /* 무시 */ }
      $('cbLetter').classList.toggle('new', !seen);
      return;
    }
    catEl.hidden = false; $('cbLetter').hidden = true; $('cbLetterBox').hidden = true;
    catPose(Math.random() < 0.3 ? 'sleep' : 'sit'); catPlace(Math.round(CAT_MIN + Math.random() * (CAT_MAX - CAT_MIN)), 0); catNext(2500); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && onScreen()) catNext(1500); });

  // ───────── 메뉴판: 골드로 한 잔 시켜서 마시는 연출만 있어요 (효과는 없어요) ─────────
  // cup: 잔 모양(mug 머그 · glass 유리잔 · bowl 찻잔), liq: 음료 색, foam: 거품·크림 색(없으면 ''), art: 위에 올라가는 것, talk: 내줄 때 할아버지 말
  const MENU = [
    { id: 'americano', name: '아메리카노', desc: '원두를 골라 내려 줘요', price: 10, cup: 'mug', liq: '#3a1d0e', foam: '', art: 'none', band: '#c0652b',
      talk: ['갓 내린 거라 향이 좋을 걸세.'] },
    { id: 'latte', name: '카페라떼', desc: '부드러운 우유 거품에 하트', price: 15, cup: 'mug', liq: '#c79a6c', foam: '#f1dfc4', art: 'heart', band: '#8a6244',
      talk: ['하트 모양 잘 나왔지? 오늘 손이 좀 풀렸어.'] },
    { id: 'mocha', name: '카페모카', desc: '초콜릿에 휘핑크림 듬뿍', price: 18, cup: 'mug', liq: '#5a2f1a', foam: '#fbf3e6', art: 'choco', band: '#6b3a1e',
      talk: ['단 게 당길 땐 모카지. 크림부터 먹게.'] },
    { id: 'vanilla', name: '바닐라라떼', desc: '달콤한 바닐라 향', price: 15, cup: 'mug', liq: '#d6ae7c', foam: '#f6ead2', art: 'leaf', band: '#e0b25a',
      talk: ['바닐라 시럽은 딱 한 펌프 반. 내 비법이야.'] },
    { id: 'choco', name: '핫초코', desc: '마시멜로 동동', price: 12, cup: 'mug', liq: '#4a2414', foam: '', art: 'marsh', band: '#a0522d',
      talk: ['마시멜로 녹기 전에 마셔 보게.'] },
    { id: 'yuja', name: '유자차', desc: '새콤달콤 따뜻한 유자', price: 12, cup: 'bowl', liq: '#f2b632', foam: '', art: 'peel', band: '#e9c46a',
      talk: ['목 아플 땐 유자차가 최고지.'] },
    { id: 'vinchaud', name: '뱅쇼', desc: '과일과 계피를 넣고 끓인 겨울 와인', price: 25, cup: 'glass', liq: '#7a1e2c', foam: '', art: 'orange', band: '#7a1e2c',
      talk: ['계피 향 맡아 보게. 겨울엔 이게 제일이야.', '알코올은 다 날렸으니 걱정 말게.'] },
    { id: 'ssanghwa', name: '쌍화차', desc: '대추·잣 띄운 진한 한방차', price: 20, cup: 'bowl', liq: '#5b2a14', foam: '', art: 'jujube', band: '#6d4c2f',
      talk: ['쌍화차엔 달걀노른자를 띄우던 시절도 있었지. 허허.', '이거 한 잔이면 몸이 뜨끈해진다네.'] },
    // ── 단골 전용 메뉴: lv(단골 도장 수)를 채우면 열려요 ──
    { id: 'house', name: '단골 블렌드', desc: '할아버지가 자네 입맛대로 볶은 원두', price: 15, cup: 'mug', liq: '#4a2412', foam: '#c58d5a', art: 'beans', band: '#5f8a5a', lv: 10,
      talk: ['자네 입맛은 내가 다 알지. 산미는 줄이고 고소하게 볶았다네.', '단골한테만 내주는 원두야. 다른 손님한텐 비밀일세.'] },
    { id: 'einspanner', name: '아인슈페너', desc: '차가운 크림을 높이 올린 비엔나 커피', price: 22, cup: 'glass', liq: '#2a140a', foam: '#fbf5ea', art: 'cream', band: '#7a2142', lv: 30,
      talk: ['크림부터 마시지 말고, 크림 사이로 커피를 마시는 거라네.', 'VIP 잔엔 크림을 한 숟갈 더 올렸지.'] },
    { id: 'catlatte', name: '모카 라떼', desc: '고양이 모카 얼굴을 그린 라떼', price: 25, cup: 'mug', liq: '#c79a6c', foam: '#f1dfc4', art: 'cat', band: '#c9a2d8', lv: 80,
      talk: ['모카 얼굴 닮았나? 본인은 영 마음에 안 드는 눈치야.', '수염 그리는 게 제일 어렵다네. 허허.'], talkAway: ['모카 생각이 나서 그려 봤다네. 어디서 뭘 하고 있을는지.', '얼굴이라도 보니 좀 낫구먼. 허허.'] },
    { id: 'legend', name: '전설의 한 잔', desc: '금빛 크레마, 전설의 단골 명예의 잔', price: 40, cup: 'bowl', liq: '#6b3a14', foam: '#d9a441', art: 'gold', band: '#e7b24a', lv: 200,
      talk: ['이 잔은 이 가게 생기고 처음 내는 걸세. 천천히 음미하게.', '금빛 크레마 보이나? 자네 같은 손님을 위해 아껴 둔 원두야.'] }
  ];
  const BEANS = [
    { id: 'yirga', name: '에티오피아 예가체프', note: '꽃향기와 산뜻한 산미', talk: '예가체프는 꽃향이 나지. 한 모금 머금어 보게.' },
    { id: 'colombia', name: '콜롬비아 수프리모', note: '고소하고 균형 잡힌 맛', talk: '수프리모는 누가 마셔도 편한 맛이야.' },
    { id: 'santos', name: '브라질 산토스', note: '견과류와 초콜릿 느낌', talk: '산토스는 고소해서 아침에 딱이지.' },
    { id: 'antigua', name: '과테말라 안티구아', note: '스모키하고 묵직함', talk: '안티구아는 화산 흙에서 자라 스모키하다네.' },
    { id: 'kenya', name: '케냐 AA', note: '베리처럼 상큼한 과일향', talk: '케냐는 베리 향이 톡 올라와. 신기하지?' }
  ];
  function cupSVG(d, empty) {
    const top = empty ? '#e9dccb' : d.liq, foam = empty ? '' : d.foam;
    let art = '';
    if (!empty) {
      if (d.art === 'heart') art = '<path d="M50 34c-4-5-12-2-9 4 2 3 9 7 9 7s7-4 9-7c3-6-5-9-9-4z" fill="#fff6e6"/>';
      else if (d.art === 'leaf') art = '<path d="M50 30v14M44 34l6 3 6-3M45 39l5 3 5-3" stroke="#fff6e6" stroke-width="2" fill="none" stroke-linecap="round"/>';
      else if (d.art === 'choco') art = '<ellipse cx="50" cy="33" rx="16" ry="7" fill="#fbf3e6"/><ellipse cx="50" cy="29" rx="9" ry="5" fill="#fbf3e6"/><path d="M40 31l4 2M47 28l3 2M55 30l3 2M52 34l3 1" stroke="#5a2f1a" stroke-width="1.6" stroke-linecap="round"/>';
      else if (d.art === 'marsh') art = '<rect x="38" y="33" width="8" height="6" rx="2" fill="#fff" transform="rotate(-12 42 36)"/><rect x="50" y="31" width="8" height="6" rx="2" fill="#ffe3ec" transform="rotate(10 54 34)"/><rect x="45" y="37" width="7" height="5" rx="2" fill="#fff"/>';
      else if (d.art === 'peel') art = '<path d="M40 36q4-3 8 0M50 33q4-3 8 0M46 39q4-3 8 0" stroke="#fff3b0" stroke-width="2" fill="none" stroke-linecap="round"/>';
      else if (d.art === 'orange') art = '<circle cx="56" cy="35" r="6" fill="#f6a23c" stroke="#ffd27a" stroke-width="1.4"/><path d="M56 30v10M51 35h10M52.5 31.5l7 7M59.5 31.5l-7 7" stroke="#ffd27a" stroke-width=".8"/><rect x="40" y="31" width="12" height="2.6" rx="1.3" fill="#8a5a2b" transform="rotate(-14 46 32)"/>';
      else if (d.art === 'beans') art = '<g fill="#4a2412"><ellipse cx="44" cy="35" rx="3.4" ry="2.3" transform="rotate(-20 44 35)"/><ellipse cx="55" cy="34" rx="3.4" ry="2.3" transform="rotate(25 55 34)"/></g><path d="M42 35.6l4-1.2M53 33l4 1.8" stroke="#c58d5a" stroke-width=".9"/>';
      else if (d.art === 'cream') art = '<path d="M30 35c0-9 8-13 20-13s20 4 20 13z" fill="#fbf5ea"/><path d="M36 26q14-8 28 0" stroke="#efe4d2" stroke-width="2" fill="none"/><g fill="#7a4a2a"><circle cx="44" cy="27" r=".9"/><circle cx="51" cy="24" r=".9"/><circle cx="57" cy="28" r=".9"/><circle cx="48" cy="30" r=".8"/></g>';
      else if (d.art === 'cat') art = '<path d="M41 37c0-5 4-8 9-8s9 3 9 8-4 5-9 5-9 0-9-5z" fill="#fff6e6"/><path d="M42 32l1-5 4 3M58 32l-1-5-4 3" fill="#fff6e6"/><g fill="#8a6244"><circle cx="46.5" cy="35" r="1"/><circle cx="53.5" cy="35" r="1"/></g><path d="M50 37.4v1M41 37.5l-4-.6M41 39l-4 .8M59 37.5l4-.6M59 39l4 .8" stroke="#8a6244" stroke-width=".8" stroke-linecap="round"/>';
      else if (d.art === 'gold') art = '<ellipse cx="50" cy="35" rx="14" ry="4" fill="#f3c95e" opacity=".8"/><g fill="#fff3c4"><path d="M44 33l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/><path d="M56 32l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z"/><circle cx="51" cy="37" r=".9"/></g>';
      else if (d.art === 'jujube') art = '<ellipse cx="45" cy="35" rx="3.6" ry="2.4" fill="#a8322a"/><ellipse cx="55" cy="33" rx="3.6" ry="2.4" fill="#a8322a"/><g fill="#f3e3b8"><ellipse cx="50" cy="37" rx="1.4" ry="1"/><ellipse cx="53" cy="38" rx="1.4" ry="1"/><ellipse cx="48" cy="32" rx="1.4" ry="1"/></g>';
    }
    const surf = '<ellipse cx="50" cy="35" rx="22" ry="7" fill="' + top + '"/>' + (foam ? '<ellipse cx="50" cy="35" rx="18" ry="5.4" fill="' + foam + '"/>' : '') + art;
    let body;
    if (d.cup === 'glass') {
      body = '<path d="M27 33h46l-4 46c-1 6-8 9-19 9s-18-3-19-9z" fill="rgba(255,255,255,.22)" stroke="rgba(255,255,255,.6)" stroke-width="1.5"/>'
        + (empty ? '' : '<path d="M29 38h42l-3.6 40c-1 5-7 8-17.4 8s-16.4-3-17.4-8z" fill="' + d.liq + '" opacity=".9"/>')
        + '<path d="M73 44c11-1 12 20 0 22" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="4"/>' + '<path d="M33 40l3 34" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>';
    } else if (d.cup === 'bowl') {
      body = '<path d="M24 35h52c0 26-10 40-26 40S24 61 24 35z" fill="#cfe0cf"/><path d="M24 35h52c0 6-1 11-2 15H26c-1-4-2-9-2-15z" fill="#b8d0bb" opacity=".6"/>'
        + '<path d="M36 76h28l-3 8H39z" fill="#b8ccb9"/><path d="M38 52q12 8 24 0" stroke="#8fae94" stroke-width="1.6" fill="none"/>';
    } else {
      body = '<path d="M26 35h48l-4 42c-1 6-9 9-20 9s-19-3-20-9z" fill="#fbf5ea"/><path d="M66 35h8l-4 42c-1 5-4 7-7 8z" fill="#e7dccb"/>'
        + '<path d="M74 44c13-1 14 22-1 23" fill="none" stroke="#fbf5ea" stroke-width="5"/><rect x="28" y="52" width="44" height="5" fill="' + d.band + '" opacity=".9"/>';
    }
    const rim = d.cup === 'bowl' ? '<ellipse cx="50" cy="35" rx="26" ry="8" fill="#dcebdc"/>' : d.cup === 'glass' ? '<ellipse cx="50" cy="33" rx="23" ry="6" fill="rgba(255,255,255,.25)" stroke="rgba(255,255,255,.7)" stroke-width="1.2"/>' : '<ellipse cx="50" cy="35" rx="24" ry="8" fill="#f3e9da"/>';
    return '<svg viewBox="0 0 100 92" aria-hidden="true"><ellipse cx="50" cy="88" rx="30" ry="4" fill="#000" opacity=".2"/>' + body + rim + (d.cup === 'glass' ? '' : surf.replace(/rx="22" ry="7"/, d.cup === 'bowl' ? 'rx="24" ry="7"' : 'rx="22" ry="7"')) + (d.cup === 'glass' && !empty ? art : '') + '</svg>';
  }
  let pickDrink = null, pickBean = BEANS[0].id, ordering = false;
  function drawMenu() {
    const box = $('cbMenu'); box.textContent = '';
    const have = stampsNow();
    MENU.forEach((d) => {
      const lock = d.lv && have < d.lv;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cb-item' + (pickDrink === d.id ? ' on' : '') + (d.lv ? ' reg' : '') + (lock ? ' locked' : '');
      b.innerHTML = cupSVG(d) + '<b></b><em></em>';
      b.querySelector('b').textContent = lock ? '???' : d.name; b.querySelector('em').textContent = lock ? '🔒 도장 ' + d.lv : d.price + 'G';
      if (lock) b.setAttribute('aria-label', '잠긴 단골 메뉴 — ' + lvName(d.lv) + ' 등급에서 열려요');
      b.addEventListener('click', () => {
        if (lock) { say('그건 \'' + lvName(d.lv) + '\' 손님 전용 메뉴라네. 도장 ' + (d.lv - stampsNow()) + '개만 더 모아 오게.'); return; }
        pickDrink = pickDrink === d.id ? null : d.id; $('cbOrderErr').textContent = ''; drawMenu();
      });
      box.appendChild(b);
    });
    if (pickDrink && MENU.some((x) => x.id === pickDrink && x.lv && have < x.lv)) pickDrink = null;
    const d = MENU.find((x) => x.id === pickDrink);
    $('cbOrder').hidden = !d;
    $('cbGold').textContent = (window.AppGold ? window.AppGold.gold : 0).toLocaleString('ko-KR');
    if (!d) return;
    $('cbOrderName').textContent = d.name; $('cbOrderDesc').textContent = d.desc;
    const beans = $('cbBeans'); beans.hidden = d.id !== 'americano'; beans.textContent = '';
    if (d.id === 'americano') BEANS.forEach((bn) => {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'cb-bean' + (pickBean === bn.id ? ' on' : '');
      c.innerHTML = '<b></b><small></small>'; c.querySelector('b').textContent = bn.name; c.querySelector('small').textContent = bn.note;
      c.addEventListener('click', () => { pickBean = bn.id; drawMenu(); });
      beans.appendChild(c);
    });
    $('cbBuy').textContent = d.price + '골드로 주문하기';
    $('cbBuy').disabled = ordering;
  }
  window.addEventListener('gold:change', () => { if ($('cbGold')) $('cbGold').textContent = (window.AppGold ? window.AppGold.gold : 0).toLocaleString('ko-KR'); });
  function setCounterCup(d, empty) {
    const D = d || MENU[0];
    $('cbCupLiq').setAttribute('fill', empty ? '#e9dccb' : (D.foam || D.liq));
    $('cbCupArt').setAttribute('fill', empty ? '#e9dccb' : (D.foam ? '#c79a6c' : D.id === 'americano' ? '#5a301a' : D.band));
    $('cbCupBand').setAttribute('fill', D.band);
    $('cbCupSteam').style.visibility = empty ? 'hidden' : '';
  }
  let sipT = [];
  function drinkShow(d, bean) {
    sipT.forEach(clearTimeout); sipT = [];
    const sip = $('cbSip'), cup = $('cbSipCup'), tx = $('cbSipTx');
    const still = calm(), later = (ms, f) => sipT.push(setTimeout(f, still ? Math.min(ms, 400) : ms));
    say(bean ? bean.talk : any(away() && d.talkAway ? d.talkAway : d.talk));
    setCounterCup(d, false);
    later(1400, () => {
      cup.innerHTML = cupSVG(d); tx.textContent = '';
      sip.className = 'cb-sip show';
      later(700, () => { sip.classList.add('tilt'); tx.textContent = '후루룩…'; });
      later(1900, () => { sip.classList.remove('tilt'); tx.textContent = any(['캬~', '하아… 좋다', '따뜻해~', '음~!']); sip.classList.add('hearts'); });
      later(2900, () => { cup.innerHTML = cupSVG(d, true); });
      later(3600, () => { sip.className = 'cb-sip'; setCounterCup(d, true); });
      later(3600 + 20000, () => setCounterCup(MENU[0], false));   // 잠시 뒤 할아버지가 빈 잔을 치우고 새 잔으로
    });
  }
  $('cbBuy').addEventListener('click', async () => {
    const d = MENU.find((x) => x.id === pickDrink);
    if (!d || ordering || !window.AppGold || (d.lv && stampsNow() < d.lv)) return;
    ordering = true; $('cbBuy').disabled = true; $('cbOrderErr').textContent = '';
    try {
      await window.AppGold.pay(d.price);
      const bean = d.id === 'americano' ? BEANS.find((b) => b.id === pickBean) : null;
      pickDrink = null;
      drinkShow(d, bean);
    } catch (e) {
      $('cbOrderErr').textContent = (e && e.user && e.message) || '주문하지 못했어요. 잠시 뒤에 다시 해 보세요.';
    } finally { ordering = false; drawMenu(); }
  });
  drawMenu();

  // ───────── 지금 커피바에 있는 사람 (1분마다 '왔어요'를 남기고, 2분 반 넘게 소식이 없으면 자리에서 빠져요) ─────────
  const C = window.AppCloud, G = window.AppGold;   // G.dayKey(): 아침 6시에 바뀌는 하루
  const HERE_MS = 150e3, BEAT_MS = 60e3, BOARD_N = 8;
  let stopHere = null, stopBoard = null, beatT = 0, tickT = 0, hereList = [], boardList = [], users = {};
  const online = () => !!(C && C.enabled && C.loaded);
  async function refreshUsers() { try { (await C.loadAll()).forEach((u) => { users[u.uid] = u; }); checkBack(); } catch (e) { /* 다음에 다시 */ } }

  // ───────── 모카 귀환 (무한의 피라미드 50층) ─────────
  const pyrPublic = () => window.PYR_PUBLIC === true;   // app.js 가 알려줘요. 공개 전엔 관리자가 50층을 깨도 모카는 안 돌아와요
  function setBack(by) {
    if (mochaBack || !pyrPublic()) return;
    mochaBack = { by: by || '누군가', at: Date.now() };
    try { localStorage.setItem(BACK_KEY, JSON.stringify(mochaBack)); } catch (e) { /* 무시 */ }
    if (inCafe) {
      clearTimeout(catT); catEnter(); const w = backWelcome();
      if (w) { clearTimeout(greetT); say(w); if (visitT) { clearTimeout(visitT); visitT = setTimeout(() => { visitT = 0; if (onScreen()) stamp('visit'); }, 7000); } }   // 반기는 말을 다 듣고 도장
    }
  }
  // 친구 문서 중 50층을 깬 사람을 찾아요 (내 기기 기록이 먼저 50층이면 나)
  // 관리자 계정은 공개 전에 미리 끝까지 해 봤을 수 있어서 모카 귀환에서 빼요
  const isAdm = (uid) => { try { return !!(window.AppAdmin && (uid ? window.AppAdmin.isAdminUid && window.AppAdmin.isAdminUid(uid) : window.AppAdmin.isAdmin())); } catch (e) { return false; } };
  function checkBack() {
    if (mochaBack || !pyrPublic() || !G || !G.pyramidTop) return;
    if (G.pyramidTop() >= 50 && !isAdm()) return setBack(nick() || '내가');
    const u = Object.values(users).find((x) => Array.isArray(x.owned) && G.pyramidTop(x.owned) >= 50 && !isAdm(x.uid));
    if (u) setBack(u.uid === C.uid ? (nick() || u.nickname) : u.nickname);
  }
  window.addEventListener('pyramid:ending', () => { if (!isAdm()) setBack(nick() || '내가'); });   // 내가 50층 엔딩을 보면 바로
  // 칠판 맨 위 분필 글씨: "○○가 모카를 데려왔어요!"
  function drawBack() {
    const el = $('cbMochaBack'); if (!el) return;
    el.hidden = away();
    if (mochaBack) { $('cbMochaBackBy').textContent = backBy(); $('cbMochaBackGa').textContent = iga(backBy()); }
  }
  // 모카가 돌아온 걸 이 기기에서 처음 보면 할아버지가 반겨요 (한 번만)
  function backWelcome() {
    if (away()) return '';
    try { if (localStorage.getItem(BACK_SEEN) === '1') return ''; localStorage.setItem(BACK_SEEN, '1'); } catch (e) { return ''; }
    return '왔구먼! 모카가 돌아왔다네! ' + backBy() + iga(backBy()) + ' 피라미드 꼭대기까지 가서 데려왔다지 뭔가. 허허, 오늘은 내가 기분이 좋구먼.';
  }
  // 친구의 단골 도장 수: 친구 문서의 owned 에서 세요 (나는 내 기기 값)
  const stampsOf = (uid) => (uid === C.uid ? stampsNow() : users[uid] && G && G.cafeStampsOf ? G.cafeStampsOf(users[uid].owned) : 0);
  const userOf = (uid) => users[uid] || (uid === C.uid ? { uid, nickname: C.nickname, avatar: C.avatar, frame: C.frame, photo: C.photo, nameFx: C.nameFx } : null);
  function drawSeats() {
    const box = $('cbStools'), now = Date.now();
    const list = hereList.filter((h) => now - h.at < HERE_MS || h.uid === C.uid).map((h) => h.uid);
    if (!list.includes(C.uid)) list.unshift(C.uid);
    const order = [C.uid].concat(list.filter((u) => u !== C.uid));
    box.textContent = '';
    order.forEach((uid) => {
      const u = userOf(uid); if (!u) return;
      const seat = document.createElement('div'); seat.className = 'cb-stool' + (uid === C.uid ? ' cb-mine' : '');
      const av = window.AppUI ? window.AppUI.avatarEl(u.avatar, u.nickname, u.frame, u.photo) : document.createElement('div');
      const nm = window.AppUI ? window.AppUI.nameLine(u, 'cb-who', true) : document.createElement('div');
      const cup = document.createElement('i'), lv = LEVELS[levelOf(stampsOf(uid))];
      cup.className = 'cb-mug cb-mug--' + lv.id; cup.setAttribute('aria-hidden', 'true');   // 자리 위 머그컵이 단골 등급마다 달라져요
      if (lv.at) seat.title = lv.icon + ' ' + lv.name;
      seat.append(av, cup, nm);
      const bb = bubbles[uid];
      if (bb && bb.until > now) { const t = document.createElement('span'); t.className = 'cb-hibub' + (bb.toMe ? ' tome' : ''); t.textContent = bb.text; seat.appendChild(t); }
      if (uid !== C.uid) {   // 친구 자리를 누르면 인사를 고를 수 있어요
        seat.classList.add('cb-tap'); seat.setAttribute('role', 'button'); seat.tabIndex = 0;
        seat.setAttribute('aria-label', (u.nickname || '친구') + '에게 인사하기');
        seat.addEventListener('click', () => openHi(uid));
      }
      if (hiTo === uid) seat.classList.add('picked');
      box.appendChild(seat);
    });
    drawHiPick();
    $('cbSeatN').textContent = order.length > 1 ? order.length + '명' : '혼자 있어요';
    $('cbSeats').hidden = false;
  }
  // ───────── 서로 인사: 친구 자리를 누르고 인사를 고르면, 그 친구 화면에서 내 자리 위에 말풍선이 떠요 ─────────
  const HI = [{ e: '👋', m: '안녕!' }, { e: '☕', m: '한잔해!' }, { e: '🎉', m: '반가워!' }, { e: '💛', m: '화이팅!' }];   // 말풍선이 좁아서 짧게
  const HI_SHOW = 6000, HI_FRESH = 20e3;
  let bubbles = {}, seenHi = {}, hiTo = '', hiWait = 0, bubT = 0, knownHere = null;
  const nameOf = (uid) => ((users[uid] && users[uid].nickname) || (uid === C.uid ? C.nickname : '') || '손님');
  function bubble(uid, text, toMe) {
    bubbles[uid] = { text, toMe: !!toMe, until: Date.now() + HI_SHOW };
    clearTimeout(bubT); bubT = setTimeout(drawSeats, HI_SHOW + 50);
    drawSeats();
  }
  function openHi(uid) { hiTo = hiTo === uid ? '' : uid; drawSeats(); }
  function drawHiPick() {
    let pick = $('cbHiPick');
    if (!pick) { pick = document.createElement('div'); pick.id = 'cbHiPick'; pick.className = 'cb-hipick'; $('cbSeats').appendChild(pick); }
    pick.hidden = !hiTo;
    if (!hiTo) return;
    pick.textContent = '';
    const lb = document.createElement('span'); lb.className = 'cb-hito'; lb.textContent = nameOf(hiTo) + '에게'; pick.appendChild(lb);
    HI.forEach((h, k) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = h.e + ' ' + h.m;
      b.disabled = Date.now() < hiWait;
      b.addEventListener('click', () => sendHi(hiTo, k));
      pick.appendChild(b);
    });
  }
  async function sendHi(to, k) {
    if (Date.now() < hiWait) return;
    hiWait = Date.now() + 4000; setTimeout(drawSeats, 4100);   // 연달아 보내지 않게 4초 쉬어요
    hiTo = '';
    bubble(C.uid, HI[k].e + ' → ' + nameOf(to), false);
    try { await C.cafeHi(to, k); stamp('bonus'); } catch (e) { bubble(C.uid, '인사를 못 보냈어요', false); }
  }
  // 자리 목록이 바뀔 때: 새로 들어온 친구는 종소리로, 새 인사는 말풍선으로 보여줘요
  function onHere(list) {
    const now = Date.now(), fresh = list.filter((h) => now - h.at < HERE_MS).map((h) => h.uid);
    if (knownHere) {
      const came = fresh.filter((u) => u !== C.uid && !knownHere.includes(u));
      if (came.length) {
        if (window.AppSound) window.AppSound.play('bell');
        setTimeout(() => say('어서 오게, ' + nameOf(came[0]) + '! ' + any(['자리 비워 뒀다네.', '오늘은 뭐로 줄까?', '비 맞진 않았나?'])), 400);
      }
    }
    knownHere = fresh;
    list.forEach((h) => {
      const hi = h.hi;
      if (!hi || h.uid === C.uid || !(hi.k >= 0 && hi.k < HI.length)) return;
      if (seenHi[h.uid] && hi.t <= seenHi[h.uid]) return;
      seenHi[h.uid] = hi.t;
      if (now - hi.t > HI_FRESH) return;   // 들어오기 전에 보낸 옛 인사는 건너뛰어요
      const toMe = hi.to === C.uid;
      bubble(h.uid, HI[hi.k].e + ' ' + (toMe ? HI[hi.k].m : '→ ' + nameOf(hi.to)), toMe);
      if (toMe && window.AppSound) window.AppSound.play('hi');
      if (toMe && Math.random() < 0.35) setTimeout(() => say('허허, ' + nameOf(h.uid) + '가 자네한테 인사하는구먼.'), 900);
    });
  }
  function beat() { if (online() && onScreen() && !document.hidden) C.cafeHere(true).catch(() => {}); }
  function enterSocial() {
    if (!online()) { $('cbSeats').hidden = true; $('cbBoard').hidden = true; return; }
    refreshUsers().then(() => { drawSeats(); drawBoard(); });
    drawSeats();
    beat(); clearInterval(beatT); beatT = setInterval(beat, BEAT_MS);
    clearInterval(tickT); tickT = setInterval(() => { drawSeats(); paintSky(); }, 30e3);
    if (!stopHere) stopHere = C.watchCafe((l) => { hereList = l; onHere(l); if (l.some((h) => !users[h.uid])) refreshUsers().then(drawSeats); drawSeats(); });
    if (!stopBoard) stopBoard = C.watchBoard(BOARD_N, (l) => { boardList = l; if (l.some((b) => !users[b.uid])) refreshUsers().then(drawBoard); drawBoard(); });
    $('cbBoard').hidden = false;
  }
  function leaveSocial() {
    clearInterval(beatT); clearInterval(tickT);
    if (stopHere) { stopHere(); stopHere = null; }
    knownHere = null; hiTo = ''; bubbles = {};
    if (stopBoard) { stopBoard(); stopBoard = null; }
    if (online()) C.cafeHere(false).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (!onScreen() || !online()) return;
    if (document.hidden) C.cafeHere(false).catch(() => {}); else beat();   // 앱을 내리면 자리에서 일어나요
  });
  window.addEventListener('pagehide', () => { if (onScreen() && online()) C.cafeHere(false).catch(() => {}); });

  // ───────── 방명록 칠판 (최근 8줄, 한 사람이 하루 3줄까지, 내 글은 지울 수 있어요) ─────────
  // 진짜 카페 칠판처럼 이름·시간 없이 글만, 줄 맞춤 없이 여기저기 흩어 써요.
  // 자리·기울기·크기·분필색은 모두 글 id 로 정해져서 새로고침해도 같은 모습이에요.
  // 내 글은 누르면 ✕ 가 나와 지울 수 있어요(관리자는 관리자 화면에서 지워요).
  const INK = ['#f6f3ea', '#f6f3ea', '#f6f3ea', '#f6f3ea', '#ffe28a', '#ffb7c6', '#a9dcff', '#c8efa6'];
  const DOODLE = [
    'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z',                     // 별
    'M12 20s-7-4.4-8.6-8.6C2.2 8 4.4 5 7.4 5c2 0 3.6 1.2 4.6 3 1-1.8 2.6-3 4.6-3 3 0 5.2 3 4 6.4C19 15.6 12 20 12 20z', // 하트
    'M9 18.5a2.6 2.2 0 1 1-2.6-2.2c1.2 0 2.6.6 2.6 2.2V5l10-2v12.5a2.6 2.2 0 1 1-2.6-2.2c1.2 0 2.6.6 2.6 2.2',      // 음표
    'M4 12c3-5 5 5 8 0s5 5 8 0'                                                                // 물결
  ];
  let seenBoard = null, openNote = '';
  function doodle(seed) {
    const li = document.createElement('li'); li.className = 'cb-scribble'; li.setAttribute('aria-hidden', 'true');
    li.style.setProperty('--tilt', ((seed % 9) - 4) * 4 + 'deg');
    li.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + DOODLE[seed % DOODLE.length] + '"/></svg>';
    return li;
  }
  function drawBoard() {
    const ul = $('cbChalk'); ul.textContent = '';
    if (!boardList.length) { const li = document.createElement('li'); li.className = 'cb-empty'; li.textContent = '아직 깨끗해요. 첫 줄을 남겨 보세요!'; ul.appendChild(li); seenBoard = new Set(); return; }
    const first = seenBoard === null, seen = seenBoard || new Set();
    // 시간 순서 대신 id 로 섞어서 뒤죽박죽으로 놓아요
    const list = boardList.slice().sort((x, y) => hash(x.id + '#') - hash(y.id + '#'));
    const dSeed = hash(list[0].id + '*');
    const dAt = list.length >= 3 ? 1 + dSeed % (list.length - 1) : -1;
    list.forEach((b, i) => {
      if (i === dAt) ul.appendChild(doodle(dSeed));
      const h = hash(b.id), k = hash(b.id + '~');
      const li = document.createElement('li'); li.className = 'cb-note';
      li.style.setProperty('--tilt', ((h % 15) - 7) * 0.9 + 'deg');          // -6.3° ~ 6.3°
      li.style.setProperty('--fs', 13 + ((h >>> 5) % 6) + 'px');              // 13 ~ 18px
      li.style.setProperty('--ink', INK[(h >>> 9) % INK.length]);
      const blv = levelOf(stampsOf(b.uid));
      if (blv >= 2) li.dataset.lv = LEVELS[blv].id;   // VIP 부터는 단골 분필(금색·민트·전설 무지개 금빛)로 써져요. 이름은 여전히 안 보여요
      li.style.setProperty('--dx', ((k % 21) - 10) + 'px');
      li.style.setProperty('--dy', (((k >>> 4) % 11) - 5) + 'px');
      li.style.alignSelf = ['flex-start', 'center', 'flex-end'][(k >>> 8) % 3];
      if (!first && !seen.has(b.id)) li.classList.add('fresh');               // 방금 새로 적힌 글은 분필로 쓰듯 나타나요
      const tx = document.createElement('span'); tx.textContent = b.text; li.appendChild(tx);
      if (b.uid === C.uid) {
        li.classList.add('mine'); li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-label', '내 글: ' + b.text + ' (누르면 지우기 버튼이 나와요)');
        if (openNote === b.id) li.classList.add('open');
        const x = document.createElement('button'); x.type = 'button'; x.className = 'cb-erase'; x.setAttribute('aria-label', '내 글 지우기'); x.textContent = '✕';
        x.addEventListener('click', (e) => {
          e.stopPropagation();
          C.removeBoard(b.id).then(() => { if (openNote === b.id) openNote = ''; }).catch(() => { $('cbErr').textContent = '지우지 못했어요. 잠시 뒤에 다시 해 보세요.'; });
        });
        const toggle = () => {
          const on = !li.classList.contains('open');
          ul.querySelectorAll('.cb-note.open').forEach((n) => n.classList.remove('open'));
          li.classList.toggle('open', on); openNote = on ? b.id : '';
        };
        li.addEventListener('click', toggle);
        li.addEventListener('keydown', (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
        li.appendChild(x);
      }
      ul.appendChild(li);
    });
    seenBoard = new Set(boardList.map((b) => b.id));
  }
  let writing = false;
  $('cbWrite').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (writing || !online()) return;
    const input = $('cbInput'), text = input.value.trim(), err = $('cbErr');
    err.textContent = '';
    if (!text) { err.textContent = '한 글자 이상 적어 주세요.'; return; }
    if ([...text].length > 30) { err.textContent = '30자까지 적을 수 있어요.'; return; }
    writing = true; $('cbPen').disabled = true;
    try {
      const day = G.dayKey(), used = await C.myBoardIds(day);
      const n = [1, 2, 3].find((k) => !used.includes(`${C.uid}_${day}_${k}`));
      if (!n) { err.textContent = '오늘은 세 줄 다 썼어요. 내일 또 남겨 주세요.'; return; }
      await C.addBoard(text, day, n);
      input.value = '';
      G.mission('board');   // 오늘 미션: 방명록 남기기
      say(any(['허허, 글씨가 반듯하구먼.', '좋은 말이네. 지우지 말고 둬야겠어.', '칠판이 한결 따뜻해졌구먼.']));
      setTimeout(() => stamp('bonus'), 1800);   // 할아버지 말이 먼저 나오고 도장
    } catch (x) { err.textContent = '적지 못했어요. 잠시 뒤에 다시 해 보세요.'; }
    finally { writing = false; $('cbPen').disabled = false; }
  });

  // ───────── 단골 도장 카드: 하루 한 번 들르면 도장 1개, 방명록을 쓰거나 인사를 보내면 보너스 1개 (하루 최대 2개) ─────────
  // 도장 수는 gold.js 가 산 물건 목록에 'cf:…' 표시 하나로 남겨요(골드·판수 칭호와 같은 신뢰 수준이라 규칙은 안 바꿨어요).
  // 등급은 모은 도장 수로만 정해요. 등급 보상(숨은 LP·단골 메뉴 등)은 다음 단계에서 붙여요.
  const CARD = 10;   // 도장 카드 한 장 칸 수
  const STAMP_SVG = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="3 1.4"/>'
    + '<path d="M12 17h14v5a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z M26 18.5h2.2a2.8 2.8 0 0 1 0 5.6H25.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>'
    + '<path d="M16 14c-1-1.4 1-2.4 0-4M21 14c-1-1.4 1-2.4 0-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const STAMP_TALK = {
    visit: ['오늘도 왔구먼. 도장 하나 쾅!', '단골 카드 이리 줘 보게. 쾅! 하나 찍었네.', '왔으면 도장부터 찍어야지. 허허.'],
    bonus: ['칠판도 쓰고 인사도 하고… 보너스 도장 하나 더 찍어 주지.', '가게 분위기를 살려 줬으니 덤으로 하나 더!']
  };
  const UP_TALK = {
    regular: '이제 자네도 어엿한 단골이구먼! 늘 앉던 자리는 자네 거야.',
    vip: 'VIP 손님이시구먼. 오늘부터는 잔도 제일 좋은 걸로 내주지.',
    owner: '허허, 이 정도면 이 가게 지분이 자네한테도 있는 셈이야.',
    legend: '전설의 단골이 나타났구먼! 이 커피바 역사에 자네 이름을 새겨 두지.'
  };
  let stampBusy = false, upAt = 0;
  function drawReg(pop) {
    const box = $('cbReg'); if (!box || !G || !G.cafeStamps) return;
    const st = G.cafeStamps(), n = st.n, li = levelOf(n), L = LEVELS[li], nx = LEVELS[li + 1];
    const shown = n === 0 ? 0 : ((n - 1) % CARD) + 1;   // 10칸이 다 차면 다음 도장까지 꽉 찬 카드를 보여줘요
    box.dataset.lv = L.id;
    drawSill(n);
    $('cbRegBadge').textContent = L.icon; $('cbRegName').textContent = L.name;
    $('cbRegN').textContent = '도장 ' + n.toLocaleString('ko-KR') + '개';
    $('cbRegCard').textContent = '카드 ' + (n ? Math.floor((n - 1) / CARD) + 1 : 1) + '장째';
    $('cbRegSum').textContent = L.icon + ' ' + L.name + ' · 도장 ' + n.toLocaleString('ko-KR') + ' · 오늘 ' + ((st.today & 1) ? '●' : '○') + ((st.today & 2) ? '●' : '○');   // 접혔을 때 보이는 한 줄
    const ol = $('cbStamps'); ol.textContent = '';
    for (let i = 0; i < CARD; i++) {
      const c = document.createElement('li'); c.className = 'cb-st' + (i < shown ? ' on' : '');
      if (i < shown) { c.innerHTML = STAMP_SVG; c.style.setProperty('--r', (((hash(n - shown + i + 'st') % 25) - 12)) + 'deg'); }
      else { const b = document.createElement('b'); b.textContent = i + 1; c.appendChild(b); }
      if (pop && i === shown - 1) c.classList.add('pop');
      ol.appendChild(c);
    }
    $('cbRegNext').textContent = nx ? nx.icon + ' ' + nx.name + '까지 도장 ' + (nx.at - n) + '개' : '가장 높은 등급이에요. 늘 와 줘서 고맙네!';
    const t = st.today;
    $('cbRegToday').innerHTML = '';
    [[1, '들르기'], [2, '방명록·인사']].forEach(([bit, nm]) => {
      const s = document.createElement('span'); s.className = 'cb-today' + (t & bit ? ' ok' : '');
      s.textContent = (t & bit ? '✔ ' : '○ ') + nm; $('cbRegToday').appendChild(s);
    });
    const lad = $('cbLadder'); lad.textContent = '';
    LEVELS.forEach((l, i) => {
      if (i) {   // 등급 사이 줄: 그 구간을 얼마나 왔는지 채워요
        const p = LEVELS[i - 1], k = Math.max(0, Math.min(1, (n - p.at) / (l.at - p.at)));
        const seg = document.createElement('i'); seg.className = 'cb-seg'; seg.style.setProperty('--f', Math.round(k * 100) + '%'); lad.appendChild(seg);
      }
      const e = document.createElement('span'); e.className = 'cb-rung' + (i < li ? ' past' : i === li ? ' now' : '');
      e.textContent = l.icon; e.title = l.name + (l.at ? ' · 도장 ' + l.at + '개' : '');
      e.setAttribute('aria-label', e.title); lad.appendChild(e);
    });
  }
  // 창가 꾸미기: 단골 머그(10) · VIP 꽃 화분(30) · 지분 고양이 쿠션(80)
  // 접기·펴기: 제목을 누르면 카드가 접혀요. 이 기기에 기억해요(game2048.cafeRegFold). 접혀 있을 때 도장이 찍히면 잠깐 펼쳐서 보여 주고 다시 접어요
  const FOLD_KEY = 'game2048.cafeRegFold';
  let peekT = 0;
  const foldSaved = () => { try { return localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { return false; } };
  function setFold(on, save) {
    $('cbReg').classList.toggle('folded', on);
    $('cbRegFold').setAttribute('aria-expanded', on ? 'false' : 'true');
    $('cbRegBody').hidden = on;
    if (save) { clearTimeout(peekT); peekT = 0; try { localStorage.setItem(FOLD_KEY, on ? '1' : '0'); } catch (e) { /* 무시 */ } }
  }
  $('cbRegFold').addEventListener('click', () => setFold(!$('cbReg').classList.contains('folded'), true));
  setFold(foldSaved(), false);
  function peekOpen() {   // 도장 연출 동안만 펼쳐요
    if (!foldSaved()) return;
    setFold(false, false); clearTimeout(peekT);
    peekT = setTimeout(() => { peekT = 0; if (foldSaved()) setFold(true, false); }, 3800);
  }
  function drawSill(n) { document.querySelectorAll('#cbSill [data-sill]').forEach((g) => { g.style.display = n >= +g.dataset.sill ? '' : 'none'; }); }
  // 전설의 단골: 골든 크레마 카드 테두리를 바로 넣어 줘요 (edges.js crema)
  let edgeAsk = false;
  async function legendEdge(announce) {
    const E = window.AppEdges, e = E && E.LIST.find((x) => x.cafe);
    if (!e || edgeAsk || !G.claimEdge || stampsNow() < e.cafe || G.owns('ed:' + e.id) || (C && C.enabled && !C.loaded)) return;
    edgeAsk = true;
    try {
      await G.claimEdge(e.id);
      if (announce) setTimeout(() => { if (onScreen()) say('이건 전설의 단골한테만 주는 거라네. 금빛 크레마 테두리… 자네 프로필에 둘러 보게.'); toastMsg('☕ 골든 크레마 카드 테두리를 받았어요! 프로필 > 테두리에서 장착해요'); }, 13000);
    } catch (x) { /* 다음에 들를 때 다시 */ }
    finally { edgeAsk = false; }
  }
  // 도장 찍는 손: 나무 손잡이 고무도장이 위에서 내려와 새 칸을 '쾅!' 누르고 올라가요.
  // 카드가 화면 밖이면 먼저 카드 쪽으로 살짝 내려 줘요. 동작 줄이기·간략이면 도장이 그 자리에서 눌렸다 사라지기만 해요
  const TOOL_SVG = '<svg viewBox="0 0 48 66" aria-hidden="true"><defs><linearGradient id="cbTw" x1="0" x2="1"><stop offset="0" stop-color="#7a4a24"/><stop offset=".45" stop-color="#c48a52"/><stop offset="1" stop-color="#6b3e1c"/></linearGradient></defs>'
    + '<circle cx="24" cy="9" r="8" fill="url(#cbTw)" stroke="#3b200c" stroke-width="1.4"/><path d="M19 15h10l2 18H17z" fill="url(#cbTw)" stroke="#3b200c" stroke-width="1.4"/>'
    + '<rect x="6" y="32" width="36" height="14" rx="3" fill="url(#cbTw)" stroke="#3b200c" stroke-width="1.4"/><rect x="8" y="46" width="32" height="5" fill="#2e1a0c"/>'
    + '<rect x="8" y="51" width="32" height="6" rx="1.5" fill="#c3362b" stroke="#7d1d15" stroke-width="1"/><path d="M20 6.5a5 4 0 0 1 7-1.5" stroke="#f2d1a6" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/></svg>';
  function stampTool() {
    const reg = $('cbReg'), slot = reg && reg.querySelector('.cb-st.pop');
    const ding = (ms) => setTimeout(() => { if (window.AppSound) window.AppSound.play('stamp'); }, ms);
    if (!slot) { ding(0); return; }
    const r0 = slot.getBoundingClientRect();
    if (r0.top < 40 || r0.bottom > innerHeight - 20) slot.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    const quiet = calm() || motionLite(), wait0 = r0.top < 40 || r0.bottom > innerHeight - 20 ? 450 : 0;
    slot.classList.add('waiting');   // 도장이 내려오기 전까지 칸은 비워 둬요
    setTimeout(() => {
      const r = slot.getBoundingClientRect(), b = reg.getBoundingClientRect();
      const tool = document.createElement('div'); tool.className = 'cb-tool' + (quiet ? ' quiet' : '');
      tool.innerHTML = TOOL_SVG + '<b class="cb-bang">쾅!</b>';
      tool.style.left = (r.left - b.left + r.width / 2) + 'px'; tool.style.top = (r.top - b.top + r.height / 2) + 'px';
      tool.style.setProperty('--sz', Math.round(r.width * 1.15) + 'px');
      reg.appendChild(tool);
      setTimeout(() => slot.classList.remove('waiting'), quiet ? 150 : 520);   // 도장이 닿는 순간 칸에 자국이 생겨요
      ding(quiet ? 100 : 480);
      setTimeout(() => tool.remove(), quiet ? 1300 : 1500);
    }, wait0);
  }
  async function stamp(kind) {
    if (!G || !G.cafeStamp || stampBusy) return;
    if (C && C.enabled && !C.loaded) return;   // 클라우드를 다 받은 뒤(cloud:ready)에 다시 해요
    stampBusy = true;
    try {
      const before = G.cafeStamps().n;
      const r = await G.cafeStamp(kind);
      if (!r) return;
      peekOpen();
      drawReg(true);
      stampTool();
      const up = levelOf(r.n) > levelOf(before) ? LEVELS[levelOf(r.n)] : null;
      if (up) {
        upAt = Date.now(); markShelf(); drawMenu();
        if (up.id === 'legend') legendEdge(true);
        const lp = TRACKS.find((t) => t.lv === up.at), dr = MENU.find((x) => x.lv === up.at);
        setTimeout(() => say(UP_TALK[up.id] || '축하하네!'), 600);
        if (lp || dr) setTimeout(() => { if (onScreen()) say('선물이 있다네. ' + (lp ? '단골 선반에 \'' + lp.name + '\' 판을 꽂아 뒀고, ' : '') + (dr ? '메뉴판에 \'' + dr.name + '\'도 새로 올렸지.' : '')); }, 6500);
        toastMsg(up.icon + ' 커피바 등급이 올랐어요: ' + up.name + (lp ? ' · 숨은 LP \'' + lp.name + '\' 열림' : ''));
      } else {
        if (onScreen() && (kind === 'visit' || Math.random() < 0.6)) setTimeout(() => say(any(STAMP_TALK[kind])), kind === 'visit' ? 0 : 300);
        toastMsg(kind === 'visit' ? '☕ 단골 도장 1개! (오늘 들르기)' : '☕ 보너스 도장 1개!');
      }
    } catch (e) { /* 인터넷이 없으면 다음에 들를 때 다시 찍어요 */ }
    finally { stampBusy = false; service(); }
  }
  // 카드 10칸을 다 채우면 고양이 모카가 '한 잔 서비스'로 조커 1장을 물어 와요 (전에 채운 카드 몫도 들를 때 챙겨 줘요)
  const JK_NAME = { undo: '되돌리기', erase: '지우기', shuffle: '섞기', upgrade: '업그레이드' };
  let serviceBusy = false;
  async function service() {
    if (!G || !G.cafeCardJoker || serviceBusy || !G.cafeCardsDue() || (C && C.enabled && !C.loaded)) return;
    serviceBusy = true;
    try {
      const got = await G.cafeCardJoker();
      if (!got.length) return;
      setTimeout(() => {
        if (!inCafe) return;
        if (away()) {   // 모카가 없으니 할아버지가 대신 챙겨 줘요
          $('cbReg').classList.add('served'); setTimeout(() => $('cbReg').classList.remove('served'), 2400);
          say('카드 한 장 다 채웠구먼! 모카 대신 내가 서비스하지. 조커 ' + got.map((k) => '\'' + (JK_NAME[k] || k) + '\'').join(', ') + ' 받아 가게.');
          toastMsg('☕ 할아버지의 한 잔 서비스: 조커 ' + got.map((k) => JK_NAME[k] || k).join(', ') + ' ' + got.length + '장!');
          return;
        }
        clearTimeout(catT); catPose('sit');
        catEl.classList.remove('hop'); void catEl.offsetWidth; catEl.classList.add('hop');
        meow('서비스냥!'); catEl.classList.add('meow'); setTimeout(() => catEl.classList.remove('meow'), 1200);
        if (window.AppSound) window.AppSound.play('meow');
        $('cbReg').classList.add('served'); setTimeout(() => $('cbReg').classList.remove('served'), 2400);
        setTimeout(() => say('카드 한 장 다 채웠구먼! 모카가 한 잔 서비스래. 조커 ' + got.map((k) => '\'' + (JK_NAME[k] || k) + '\'').join(', ') + ' 받아 가게.'), 900);
        toastMsg('🐈 모카의 한 잔 서비스: 조커 ' + got.map((k) => JK_NAME[k] || k).join(', ') + ' ' + got.length + '장!');
        catNext(5000);
      }, Date.now() - upAt < 9000 ? 11500 : 2200);   // 방금 등급이 올랐으면 할아버지 축하가 끝난 뒤에
    } catch (e) { /* 다음에 들를 때 다시 */ }
    finally { serviceBusy = false; }
  }
  function toastMsg(msg) {
    const t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastMsg.t); toastMsg.t = setTimeout(() => t.classList.remove('show'), 2400);
  }
  window.addEventListener('gold:change', () => { if (inCafe) { drawReg(false); markShelf(); } });

  window.addEventListener('bgmchange', draw);
  // ── 아무무 (피라미드에서 붕대 조각을 다 찾아 준 사람의 커피바에 가끔 놀러 와요. 계정 owned 'pyr:mummy') ──
  // 2시간마다 정해진 대로 40% 확률(같은 시간엔 다시 들어와도 같아요). 처음 한 번은 꼭 와요(game2048.mummyCafe)
  const MUM_KEY = 'game2048.mummyCafe';
  const MUM_SAY = ['헤헤… 놀러 왔어…', '커피… 따뜻해…', '모카! 오늘도 같이 놀자!', '할아버지 커피, 최고야…!', '붕대 반짝반짝하지? 헤헤.', '여기… 하나도 안 무서워.'];
  const MUM_GP = ['허허, 오늘은 붕대 감은 꼬마 손님이 왔구먼. 따뜻한 걸로 한 잔 줬다네.', '저 꼬마 미라가 또 왔구먼. 모카랑 아주 단짝이 됐어. 허허.', '꼬마 손님, 커피는 천천히 마시게. 뜨거우니까.'];
  const mumFriend = () => !!(window.AppGold && window.AppGold.ownedList && window.AppGold.ownedList().includes('pyr:mummy'));
  function mumHere() {
    if (!mumFriend()) return false;
    let seen = ''; try { seen = localStorage.getItem(MUM_KEY) || ''; } catch (e) { /* 무시 */ }
    if (!seen) return true;
    const slot = Math.floor(Date.now() / 7200000);
    let h = 2166136261; String(slot).split('').forEach((c) => { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); });
    return (h >>> 0) % 10 < 4;
  }
  let mumT = 0, mumLine = '', mumWalk = 0, mumPose = 4;
  // 시트 mummy-walk.webp 8칸: 0~3 걷기 · 4 컵 들기 · 5 홀짝 · 6 손 흔들기 · 7 울기
  const mumFrame = (i) => { const el = $('cbMummy'); if (el) el.style.backgroundPosition = `${(i * 100) / 7}% 0`; };
  function mumEnter() {
    const el = $('cbMummy'); clearInterval(mumWalk);
    if (calm()) { mumPose = 4; mumFrame(4); return; }
    let i = 0; el.classList.add('walk');
    mumWalk = setInterval(() => {
      i++; mumFrame(i % 4);
      if (i >= 14) { clearInterval(mumWalk); el.classList.remove('walk'); mumPose = 4; mumFrame(4); mumWalk = setInterval(() => { if (mumPose === 4 && Math.random() < 0.3) { mumFrame(5); setTimeout(() => { if (mumPose === 4) mumFrame(4); }, 1400); } }, 4000); }
    }, 150);
  }
  function mumShow() {
    const el = $('cbMummy'); if (!el) return false;
    const on = mumHere(); el.hidden = !on;
    if (!on) return false;
    let first = false; try { first = !localStorage.getItem(MUM_KEY); localStorage.setItem(MUM_KEY, String(Date.now())); } catch (e) { /* 무시 */ }
    mumEnter();
    mumLine = first ? '피라미드에서 왔다는 꼬마 미라 손님이네! 붕대를 찾아 준 친구를 만나러 왔대. 허허, 앞으로 가끔 놀러 온다는구먼.' : any(MUM_GP);
    return true;
  }
  function mumSay() {
    const b = $('cbMumSay'); clearTimeout(mumT);
    b.textContent = any(MUM_SAY); b.classList.add('show');
    const el = $('cbMummy'); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    mumPose = 6; mumFrame(6);
    mumT = setTimeout(() => { b.classList.remove('show'); mumPose = 4; mumFrame(4); }, 1800);
  }
  if ($('cbMummy')) $('cbMummy').addEventListener('click', mumSay);
  // 계정 기록이 늦게 들어오면(앱을 막 열었을 때) 그때 다시 봐요
  window.addEventListener('gold:change', () => { if (inCafe && $('cbMummy') && $('cbMummy').hidden) mumShow(); });
  let greetT = 0, inCafe = false, visitT = 0;
  window.addEventListener('cloud:ready', () => { if (inCafe) { enterSocial(); drawReg(false); legendEdge(false); clearTimeout(visitT); visitT = setTimeout(() => { visitT = 0; if (onScreen()) stamp('visit'); }, 1500); } });
  window.addEventListener('screenchange', (e) => {
    clearTimeout(greetT); clearTimeout(visitT);
    if (e.detail !== 'cafe') {
      clearInterval(typeT); clearTimeout(hideT); $('cbBubble').classList.remove('show');
      clearInterval(mumWalk);
      if (inCafe) { inCafe = false; leaveSocial(); clearTimeout(catT); spriteRun(false); sipT.forEach(clearTimeout); sipT = []; $('cbSip').className = 'cb-sip'; setCounterCup(MENU[0], false); }
      return;
    }
    fit(); draw(); paintSky(true); drawMenu(); drawReg(false); legendEdge(false);
    if (!inCafe) {
      inCafe = true; enterSocial(); catEnter(); spriteRun(true);
      if (window.AppSound) window.AppSound.play('bell');   // 문 열고 들어오면 딸랑딸랑
    }
    let letterNew = false; try { letterNew = away() && localStorage.getItem(LETTER_SEEN) !== '1'; } catch (e) { /* 무시 */ }
    const welcome = backWelcome();
    const mum = mumShow() && !welcome && !letterNew && Math.random() < 0.6 ? mumLine : '';
    greetT = setTimeout(() => { if (onScreen()) say(welcome || mum || (letterNew ? '왔구먼… 모카가 안 보이네. 카운터에 편지 한 장만 두고 사라졌다네. 자네가 좀 읽어 보겠나?' : greeting())); }, 500);   // 들어오면 먼저 인사해요
    visitT = setTimeout(() => { visitT = 0; if (onScreen()) stamp('visit'); }, letterNew || welcome ? 6500 : 2600);   // 모카 편지 얘기는 끝까지 듣게   // 인사를 들은 뒤 오늘 도장을 찍어요
  });
  window.addEventListener('xmaschange', () => paintSky(true));   // 연말 꾸미기를 켜고 끄면 창밖 날씨를 다시 정해요
  draw(); paintSky(true);
  window.AppCafe = { sky: (at) => paintSky(true, at), skyNow, LEVELS, level: (n) => LEVELS[levelOf(n == null ? (G && G.cafeStamps ? G.cafeStamps().n : 0) : n)] };   // 확인용: AppCafe.sky(시각) 으로 그 시각의 창밖을 볼 수 있어요
})();
