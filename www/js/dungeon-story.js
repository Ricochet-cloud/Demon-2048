// 몬스터 탐험대 스토리 — 대사(TEXT)와 대사 화면(play), 본 장면 기록. 부르는 곳은 js/dungeon.js
// - 배경: 같은 힘을 먹을 때마다 두 배로 커지는 '텅 빈 소년'(absorber)의 심장을 네 토막(코어 256)으로 갈라 안개 섬 미궁 넷에 봉인했다. 지금 그 봉인이 풀리고 있다
// - 한 장면 = 줄 목록. 줄: [누구, 글] 또는 { w: 누구, t: 글, n: 타일, m: [몬스터, 단계], bg: 배경 }. 누구: s 사자 · m 원숭이 · f 개구리 · '' 설명 · p 쪽지 · b 5층 주인
// - 본 장면은 기기에 바로 적고(game2048.dunstory.<uid>), 탐험을 마칠 때 owned 'mni:<오프닝>:<1장>:<2장>:<3장>:<4장>' 에도 적어서 다른 기기와 이어져요
(() => {
  'use strict';
  const BG = { sea: './images/monsters/world/maze-title.webp', ruin: './images/monsters/world/maze-moon.webp', black: '' };
  const WHO = { s: ['sunlion', '해바라기 사자'], m: ['firemonkey', '불꽃 원숭이'], f: ['droplet', '물장구 개구리'], p: ['', '1차 탐험대의 기록'], b: ['', '???'] };
  const TEXT = {
    open: [
      { t: '백 년 전, 가슴에 구멍이 뚫린 소년이 있었다.', bg: 'black', m: ['absorber', 1] },
      { t: '소년은 배가 고팠다. 그래서 눈에 보이는 것을 전부 삼켰다.', bg: 'black', m: ['absorber', 2] },
      { t: '같은 힘을 삼킬 때마다, 두 배로 커졌다.', bg: 'black', n: 'grow' },
      { t: '사람들은 이름 대신 이렇게 불렀다. 만물을 삼킨 자.', bg: 'black', m: ['absorber', 3], n: [1024] },
      { t: '2048에 닿는 순간 세계가 먹힌다. 토벌군은 1024에서 놈의 심장을 네 토막으로 갈랐다.', bg: 'black', n: [256, 256, 256, 256] },
      { t: '심장 조각의 이름은 코어. 안개 섬의 미궁 넷에 하나씩 봉인했다.', bg: 'ruin' },
      { t: '그리고 사흘 전, 안개가 다시 움직였다.', bg: 'sea' },
      ['s', '1차 탐험대 열두 명이 연락이 끊겼다. 우리가 2차다.'],
      ['m', '보수는 선불, 섬에서 죽어도 환불 없음. 길드다운 계약서네.'],
      ['f', '…들려. 아래에서 부르고 있어.'],
      ['m', '쟤 원래 저래?'],
      ['s', '섬에서 혼자 살아 나온 녀석이다. 흘려듣지 마라.'],
      { t: '안개를 마시면 이성을 잃는다. 각인을 가진 셋만 빼고.' },
      { t: '미궁은 한 번에 하나만 들여보낸다. 나머지 둘은 각인을 통해 목소리만 닿는다.' },
      ['s', '누가 먼저 갈지 정해. 버섯 숲부터 뚫는다.'],
    ],
    mushroom: {
      no: 1, name: '포자 경보', host: ['jewelqueen', 'r'],   // host: 이 장을 끝낼 때까지 5층 주인은 늘 이 몬스터 (끝내면 랜덤)
      intro: [
        ['s', '입구 표식이 전부 안쪽을 가리킨다. 나온 흔적은 없다.'],
        ['f', '길이 바뀌었어. 방금. 우리가 들어와서.'],
        ['m', '야생 놈들 눈이 맛이 갔는데. 말로는 안 통하겠지?'],
        ['s', '침식이다. 쓰러뜨리면 풀린다. 죽이지는 마라.'],
        { t: '1차 탐험대는 층마다 기록을 남겼다. 찾아라.' },
      ],
      notes: [
        [['p', '1일째. 포자 농도 정상. 대원 열둘, 이상 없음. 지도를 그렸는데 돌아보니 길이 달랐다.'], ['m', '첫날부터 글렀네.']],
        [['p', '2일째. 정찰병이 야생에게 손을 뻗었다. 물리지는 않았다. 대신 정찰병이 우리를 못 알아봤다.'], ['s', '각인 없이 들어왔군. 길드가 말해 주지 않은 거다.']],
        [['p', '2일째 밤. 대원 열하나. 통신병이 잠을 안 자고 같은 숫자를 적는다. 2, 4, 8, 16, 32…'], ['f', '…나도 알아, 그 숫자. 끝까지 세면 안 돼.']],
        [['p', '3일째. 남은 대원 넷. 길드에 철수를 요청했다. 답신은 한 줄. "코어를 확보할 때까지 철수는 없다."'], ['m', '잠깐. 길드는 코어가 깨어난 걸 알고 있었다는 거잖아.'], ['s', '…내려가서 확인한다.']],
      ],
      boss: [
        ['f', '여기야. 목소리가 이 층에서 나.'],
        { t: '야영지였다. 천막 열두 개. 전부 안쪽에서 찢겨 있다.' },
        ['m', '밖에서 습격당한 게 아니네.'],
        { t: '숲의 벌레 소리가 한꺼번에 끊겼다. 잔해 위에서 날개가 펴진다.', m: ['jewelqueen', 3] },
        { w: 'b', t: '…부족해. …하나만 더. 하나만 더 삼키면.' },
        ['s', '주인이다. 코어를 삼켰어. 물러서지 마라.'],
      ],
      clear: [
        { t: '숙주가 쓰러지자 검은 조각이 떨어졌다. 표면에 숫자가 떠오른다.', n: [256] },
        ['m', '이게 코어? 생각보다 작네. 비싸게 팔리겠는데.'],
        ['f', '만지지 마. …그거, 나를 알아.'],
        { t: '찢어진 천막 안에 마지막 쪽지가 있었다.' },
        ['p', '꼬리에 불이 붙은 녀석이 오거든 전해라. 네 형은 살아 있다. 용암 동굴로 내려갔다. 길드는 믿지 마라.'],
        ['m', '…….'],
        ['s', '형이 있었나.'],
        ['m', '다음은 용암 동굴이다. 내가 앞장선다.'],
        { t: '1장 「포자 경보」 끝. 코어 1 / 4', n: [256] },
      ],
    },
  };

  // ============ 본 장면 기록 ============
  const RE = /^mni:([01]):(\d{1,3}):(\d{1,3}):(\d{1,3}):(\d{1,3})$/, ORDER = ['mushroom', 'lava', 'moon', 'rainbow'];
  const uid = () => (window.AppCloud && window.AppCloud.uid) || 'me', key = () => 'game2048.dunstory.' + uid();
  let mem = {};   // 저장소를 못 쓰는 기기는 켜져 있는 동안만
  const merge = (a, b) => a.map((v, i) => v | (b[i] || 0)), read = (s) => { const r = RE.exec(String(s)); return r ? r.slice(1).map(Number) : null; };
  function state(owned) {
    let s = mem[uid()] || [0, 0, 0, 0, 0]; try { s = merge(s, read(localStorage.getItem(key())) || []); } catch (e) { /* 무시 */ }
    (owned || (window.AppGold ? window.AppGold.ownedList() : [])).forEach((x) => { const r = read(x); if (r) s = merge(s, r); }); return s;
  }
  // 장면 이름: 'open' 또는 '<미로>.intro' · '<미로>.n1'~'n4' · '<미로>.boss' · '<미로>.clear'
  const BIT = { intro: 0, n1: 1, n2: 2, n3: 3, n4: 4, boss: 5, clear: 6 };
  const at = (id) => { if (id === 'open') return [0, 1]; const [m, k] = id.split('.'); return [ORDER.indexOf(m) + 1, 1 << BIT[k]]; };
  const lines = (id) => { if (id === 'open') return TEXT.open; const [m, k] = id.split('.'), c = TEXT[m]; return !c ? null : k[0] === 'n' ? c.notes[k[1] - 1] : c[k]; };
  const seen = (id) => { const [i, b] = at(id); return !!(state()[i] & b); };
  const host = (maze) => { const c = TEXT[maze]; return c && c.host && !seen(maze + '.clear') ? { id: c.host[0], g: c.host[1] } : null; };
  const fresh = (id) => !!lines(id) && !seen(id);
  function mark(id) { const s = state(), [i, b] = at(id); s[i] |= b; mem[uid()] = s; try { localStorage.setItem(key(), 'mni:' + s.join(':')); } catch (e) { /* 무시 */ } }
  // 탐험을 마칠 때 같이 저장할 owned (dungeon.js claim)
  const into = (owned) => { const s = state(owned); return s.some(Boolean) ? [...owned.filter((x) => !RE.test(String(x))), 'mni:' + s.join(':')] : owned; };

  // ============ 대사 화면 ============
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const reduce = () => document.documentElement.dataset.rm === '1', sfx = (n) => { try { window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let box = null, close = null;
  const tile = (n) => el('i', 'dst__n dst__n--' + n, String(n));
  function play(id, bg, done) {
    stop(); const L = lines(id); if (!L) { done(); return; }
    const host = document.querySelector('.screen--dungeon'); box = el('div', 'dst'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '스토리'); box.tabIndex = -1;
    const pic = el('div', 'dst__bg'), num = el('div', 'dst__num'), who = el('div', 'dst__who'), tx = el('div', 'dst__box'), nm = el('b', 'dst__nm'), p = el('p'), sk = el('button', 'dst__skip', '건너뛰기'); sk.type = 'button';
    p.setAttribute('aria-live', 'polite'); tx.appendChild(nm); tx.appendChild(p); [pic, num, who, tx, sk].forEach((e) => box.appendChild(e)); host.appendChild(box); document.documentElement.classList.add('dun-tell');
    let i = -1, T = 0, G = 0, full = '', last = '', img = null; const my = box;
    const end = (ok) => { clearInterval(T); clearInterval(G); my.remove(); window.removeEventListener('keydown', key2, true); if (box === my) { box = null; close = null; document.documentElement.classList.remove('dun-tell'); } if (ok) { mark(id); done(); } };
    const show = () => { clearInterval(T); T = 0; p.textContent = full; tx.classList.add('on'); };
    function go() {
      if (T) { show(); return; }
      if (++i >= L.length) { end(true); return; }
      const q = Array.isArray(L[i]) ? { w: L[i][0], t: L[i][1] } : L[i], w = q.w || ''; if (i) sfx('select');
      const b = q.bg ? BG[q.bg] : img == null ? bg : img; if (b !== img) { img = b; pic.classList.toggle('sea', q.bg === 'sea'); pic.style.backgroundImage = b ? `url(${b})` : 'none'; }
      clearInterval(G); num.textContent = '';
      if (q.n === 'grow') { let v = 2; const put = () => { num.textContent = ''; num.appendChild(tile(v)); }; if (reduce()) v = 1024; put(); if (v < 1024) G = setInterval(() => { v *= 2; put(); if (v >= 1024) clearInterval(G); }, 190); }
      else (q.n || []).forEach((v, k) => { const t = tile(v); t.style.animationDelay = k * 90 + 'ms'; num.appendChild(t); });
      const H = w === 'b' ? [(TEXT[id.split('.')[0]].host || [''])[0], 3] : q.m || (w && WHO[w][0] ? [WHO[w][0], 2] : null), hk = H ? H.join() : '';
      if (hk !== last) { who.textContent = ''; last = hk; if (H && H[0]) who.appendChild(window.AppMonster.sprite(window.AppMonster.monOf(H[0]), H[1], 1.7, 'idle')); } who.classList.toggle('dark', !!q.m && b === '');
      nm.textContent = w ? WHO[w][1] : ''; nm.hidden = !w; tx.className = 'dst__box dst__box--' + (w || 'x'); full = q.t; p.textContent = '';
      if (reduce()) { show(); return; } let c = 0; T = setInterval(() => { c++; p.textContent = full.slice(0, c); if (c >= full.length) show(); }, 26);
    }
    const key2 = (e) => { if (!document.querySelector('.screen--dungeon.active')) return; if (['Enter', ' ', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) go(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(true); } };
    close = () => end(false); window.addEventListener('keydown', key2, true); box.addEventListener('click', go); sk.addEventListener('click', (e) => { e.stopPropagation(); sfx('click'); end(true); }); box.focus({ preventScroll: true }); go();
  }
  const stop = () => { if (close) close(); };   // 화면을 떠나면 안 본 걸로 두고 닫아요
  window.DunStory = { play, stop, on: () => !!box, seen, fresh, host, into, state, TEXT, ORDER };
})();
