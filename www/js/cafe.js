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
    '여긴 점수 안 매기는 곳이라네. 편하게 쉬다 가게.'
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
    return (n ? '어서 오게, ' + n + '. ' : '') + any(g[2]);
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

  window.addEventListener('bgmchange', draw);
  let greetT = 0;
  window.addEventListener('screenchange', (e) => {
    clearTimeout(greetT);
    if (e.detail !== 'cafe') { clearInterval(typeT); clearTimeout(hideT); $('cbBubble').classList.remove('show'); return; }
    fit(); draw();
    greetT = setTimeout(() => { if (onScreen()) say(greeting()); }, 500);   // 들어오면 먼저 인사해요
  });
  draw();
})();
