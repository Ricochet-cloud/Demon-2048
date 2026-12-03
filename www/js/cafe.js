// 커피바 — 쉬어 가는 곳. 선반의 LP 를 턴테이블에 올리면 배경음악이 바뀌고, 바텐더 할아버지가 말을 걸어줘요
// 소리는 sound.js(AppSound.music)가 내고, 여기서는 화면만 그려요. 곡 목록은 js/cafetracks.js
(() => {
  'use strict';
  const M = window.AppSound && window.AppSound.music;
  const bar = document.getElementById('cafeBar');
  if (!M || !bar) return;
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const TRACKS = M.tracks, MODES = window.CAFE_MODES || [{ id: 'one', label: '🔂 한 곡 반복' }, { id: 'all', label: '🔁 전체 반복' }, { id: 'shuffle', label: '🔀 섞어서' }];
  const rec = $('cbRec');
  let vis = -1, busy = false;   // vis: 지금 턴테이블에 올라가 있는 판
  const onScreen = () => location.hash === '#cafe' && bar.offsetParent !== null;
  const motionLite = () => { try { return localStorage.getItem('game2048.motion') === 'lite'; } catch (e) { return false; } };
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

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
      + '<g stroke="#ffd9a8" stroke-width="1.6" opacity=".6"><path d="M8 42h46M14 48h34M20 54h22"/></g><circle cx="48" cy="13" r="1.4" fill="#fff"/><circle cx="16" cy="18" r="1" fill="#fff"/>'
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
  const wxTalk = () => (sky.wx === 'clear' && sky.phase === 'night' ? WX_TALK.night : WX_TALK[sky.wx] || []);

  // ───────── 할아버지 말 ─────────
  const LINES = [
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
    '모카 봤나? 저 녀석이 이 가게 진짜 사장이라네.',
    '고양이는 카운터에 올라오면 안 되는데… 모카는 말을 안 들어. 허허.'
  ];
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
  let lastLine = '', typeT = 0, hideT = 0;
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
    hideT = setTimeout(() => b.classList.remove('show'), text.length * 40 + 5200);
  }
  function talk() {
    $('cbHint').style.opacity = '0';
    const st = M.state(), n = nick();
    let pool = LINES;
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
  TRACKS.forEach((t, i) => {
    const slot = document.createElement('div'); slot.className = 'cb-slot';
    const peek = document.createElement('div'); peek.className = 'cb-peek';
    const pl = document.createElement('div'); pl.className = 'cb-lbl'; pl.style.background = labelBg(t); peek.appendChild(pl);
    const jk = document.createElement('button'); jk.type = 'button'; jk.className = 'cb-jk'; jk.setAttribute('aria-label', t.name + ' — ' + t.desc);
    jk.style.background = 'linear-gradient(160deg, ' + t.color[0] + ', ' + t.color[1] + ')';
    jk.innerHTML = '<svg viewBox="0 0 62 62" aria-hidden="true">' + (ART[t.art] || '') + '</svg>';
    jk.addEventListener('click', () => choose(i));
    slot.append(peek, jk); $('cbRow').appendChild(slot); slots.push(slot);
    const n = document.createElement('span'); n.textContent = t.name; $('cbNames').appendChild(n); names.push(n);
  });
  function markShelf() { slots.forEach((s, i) => { s.classList.toggle('on', i === vis); names[i].classList.toggle('on', i === vis); }); }
  function setRecord(i) { vis = i; $('cbRecLbl').style.background = labelBg(TRACKS[i]); rec.classList.remove('out'); markShelf(); }

  // 판 바꾸기: 톤암이 올라가고 → 지금 판이 빠지고 → 선반의 판이 턴테이블로 날아가 → 바늘이 내려가요
  async function swapTo(i, pick) {
    busy = true;
    try {
      if (calm() || !onScreen()) { setRecord(i); if (pick) M.select(i); return; }
      const lite = motionLite();
      const wasOn = M.state().on;
      bar.classList.add('lift');
      await wait(wasOn ? (lite ? 200 : 420) : 120);
      if (vis >= 0) { rec.classList.add('out'); await wait(lite ? 120 : 240); }
      vis = i; markShelf();
      if (!lite) {
        const from = slots[i].querySelector('.cb-peek').getBoundingClientRect();
        const pr = $('cbPlatter').getBoundingClientRect(), size = pr.width * 96 / 102;
        const fly = document.createElement('div'); fly.className = 'cb-fly';
        const fl = document.createElement('div'); fl.className = 'cb-lbl'; fl.style.background = labelBg(TRACKS[i]); fly.appendChild(fl);
        Object.assign(fly.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
        document.body.appendChild(fly);
        fly.getBoundingClientRect();   // 시작 위치를 먼저 잡고 나서 움직여요
        const tx = pr.left + pr.width / 2 - (from.left + from.width / 2), ty = pr.top + pr.height / 2 - (from.top + from.height / 2);
        fly.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + (size / from.width) + ') rotate(220deg)';
        await wait(740);
        fly.remove();
      }
      setRecord(i);
      if (pick) M.select(i);
    } finally {
      bar.classList.remove('lift'); busy = false;
      draw();
    }
  }
  function choose(i) {
    if (busy) return;
    const st = M.state();
    if (i === vis) { M.setOn(!st.on); return; }   // 이미 올라간 판을 또 누르면 재생/멈춤
    swapTo(i, true);
  }
  function pick(dir) {
    const n = TRACKS.length, at = vis < 0 ? 0 : vis, st = M.state();
    if (st.mode === 'shuffle' && n > 1) { let k; do { k = Math.floor(Math.random() * n); } while (k === at); return k; }
    return (at + dir + n) % n;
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
  function catPlace(x, sec) { catEl.style.transitionDuration = (sec || 0) + 's'; catEl.style.left = x + 'px'; catX = x; }
  function catNext(ms) { clearTimeout(catT); if (onScreen() && !calm()) catT = setTimeout(catStep, ms); }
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
    if (window.AppSound) window.AppSound.play('meow');
    if (Math.random() < 0.3) setTimeout(() => say(any(CAT_TALK)), 700);
    catNext(3000 + Math.random() * 3000);
  });
  catEl.addEventListener('animationend', (e) => { if (e.animationName === 'cb-hop') catEl.classList.remove('hop'); });
  function catEnter() { catPose(Math.random() < 0.3 ? 'sleep' : 'sit'); catPlace(Math.round(CAT_MIN + Math.random() * (CAT_MAX - CAT_MIN)), 0); catNext(2500); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && onScreen()) catNext(1500); });

  // ───────── 지금 커피바에 있는 사람 (1분마다 '왔어요'를 남기고, 2분 반 넘게 소식이 없으면 자리에서 빠져요) ─────────
  const C = window.AppCloud, G = window.AppGold;   // G.dayKey(): 아침 6시에 바뀌는 하루
  const HERE_MS = 150e3, BEAT_MS = 60e3, BOARD_N = 8;
  let stopHere = null, stopBoard = null, beatT = 0, tickT = 0, hereList = [], boardList = [], users = {};
  const online = () => !!(C && C.enabled && C.loaded);
  async function refreshUsers() { try { (await C.loadAll()).forEach((u) => { users[u.uid] = u; }); } catch (e) { /* 다음에 다시 */ } }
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
      const cup = document.createElement('i'); cup.className = 'cb-mug'; cup.setAttribute('aria-hidden', 'true');
      seat.append(av, cup, nm); box.appendChild(seat);
    });
    $('cbSeatN').textContent = order.length > 1 ? order.length + '명' : '혼자 있어요';
    $('cbSeats').hidden = false;
  }
  function beat() { if (online() && onScreen() && !document.hidden) C.cafeHere(true).catch(() => {}); }
  function enterSocial() {
    if (!online()) { $('cbSeats').hidden = true; $('cbBoard').hidden = true; return; }
    refreshUsers().then(() => { drawSeats(); drawBoard(); });
    drawSeats();
    beat(); clearInterval(beatT); beatT = setInterval(beat, BEAT_MS);
    clearInterval(tickT); tickT = setInterval(() => { drawSeats(); drawBoard(); paintSky(); }, 30e3);
    if (!stopHere) stopHere = C.watchCafe((l) => { hereList = l; if (l.some((h) => !users[h.uid])) refreshUsers().then(drawSeats); drawSeats(); });
    if (!stopBoard) stopBoard = C.watchBoard(BOARD_N, (l) => { boardList = l; if (l.some((b) => !users[b.uid])) refreshUsers().then(drawBoard); drawBoard(); });
    $('cbBoard').hidden = false;
  }
  function leaveSocial() {
    clearInterval(beatT); clearInterval(tickT);
    if (stopHere) { stopHere(); stopHere = null; }
    if (stopBoard) { stopBoard(); stopBoard = null; }
    if (online()) C.cafeHere(false).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (!onScreen() || !online()) return;
    if (document.hidden) C.cafeHere(false).catch(() => {}); else beat();   // 앱을 내리면 자리에서 일어나요
  });
  window.addEventListener('pagehide', () => { if (onScreen() && online()) C.cafeHere(false).catch(() => {}); });

  // ───────── 방명록 칠판 (최근 8줄, 한 사람이 하루 3줄까지, 내 글은 지울 수 있어요) ─────────
  function ago(t) {
    const m = Math.max(0, Math.round((Date.now() - t) / 60e3));
    if (m < 1) return '방금'; if (m < 60) return m + '분 전';
    const h = Math.round(m / 60); if (h < 24) return h + '시간 전';
    return Math.round(h / 24) + '일 전';
  }
  function drawBoard() {
    const ul = $('cbChalk'); ul.textContent = '';
    if (!boardList.length) { const li = document.createElement('li'); li.className = 'cb-empty'; li.textContent = '아직 깨끗해요. 첫 줄을 남겨 보세요!'; ul.appendChild(li); return; }
    boardList.forEach((b, i) => {
      const u = users[b.uid] || {};
      const li = document.createElement('li'); li.className = 'cb-line c' + (hash(b.uid || '') % 4);
      li.style.setProperty('--tilt', ((hash(b.id) % 7) - 3) * 0.25 + 'deg');
      const who = document.createElement('b'); who.textContent = (u.nickname || '손님');
      const tx = document.createElement('span'); tx.textContent = b.text;
      const when = document.createElement('em'); when.textContent = ago(b.at);
      li.append(who, tx, when);
      if (b.uid === C.uid) {
        const x = document.createElement('button'); x.type = 'button'; x.className = 'cb-erase'; x.setAttribute('aria-label', '내 글 지우기'); x.textContent = '✕';
        x.addEventListener('click', () => { C.removeBoard(b.id).catch(() => { $('cbErr').textContent = '지우지 못했어요. 잠시 뒤에 다시 해 보세요.'; }); });
        li.appendChild(x);
      }
      ul.appendChild(li);
    });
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
      say(any(['허허, 글씨가 반듯하구먼.', '좋은 말이네. 지우지 말고 둬야겠어.', '칠판이 한결 따뜻해졌구먼.']));
    } catch (x) { err.textContent = '적지 못했어요. 잠시 뒤에 다시 해 보세요.'; }
    finally { writing = false; $('cbPen').disabled = false; }
  });

  window.addEventListener('bgmchange', draw);
  let greetT = 0, inCafe = false;
  window.addEventListener('cloud:ready', () => { if (inCafe) enterSocial(); });
  window.addEventListener('screenchange', (e) => {
    clearTimeout(greetT);
    if (e.detail !== 'cafe') {
      clearInterval(typeT); clearTimeout(hideT); $('cbBubble').classList.remove('show');
      if (inCafe) { inCafe = false; leaveSocial(); clearTimeout(catT); }
      return;
    }
    fit(); draw(); paintSky(true);
    if (!inCafe) { inCafe = true; enterSocial(); catEnter(); }
    greetT = setTimeout(() => { if (onScreen()) say(greeting()); }, 500);   // 들어오면 먼저 인사해요
  });
  draw(); paintSky(true);
  window.AppCafe = { sky: (at) => paintSky(true, at), skyNow };   // 확인용: AppCafe.sky(시각) 으로 그 시각의 창밖을 볼 수 있어요
})();
