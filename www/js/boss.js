// 대장 레이드 (12/25 사용자: 다 같이 패서 이겨야 맛) — 하루 한 마리, 친구 모두가 체력 하나를 같이 깎아요
// - 하루 = 아침 6시~다음 날 6시. 문서 하나: game2048_boss/{날짜}
//   { day, m 몬스터 id, hp, max, d { uid: 때린 양 }, c { uid: 도전 횟수 }, h 방금 때린 사람, b 큰 기술을 막은 차례, kt 잠든 시각(ms, 0 = 아직) }
// - 배틀은 arena.js 의 레이드 배틀(B.raid)에 B.boss 를 얹은 거예요. 여기는 대장 문서·구간(보호막/큰 기술/분노)·대장 공격·입구 카드·결과·보상
//   arena.js 가 window.AppBoss(X) 로 필요한 것만 넘겨 줘요
// - 구간은 남은 체력으로 정해져서 언제 들어와도 지금 구간을 겪어요. 큰 기술은 시계로 맞춰서(40초마다) 같이 있는 친구에게 동시에 와요
// - 보상 받은 표시: owned 'mnz:<날짜 8자리>' (이 날짜까지 정산함)
window.AppBoss = (X) => {
  'use strict';
  const COL = 'game2048_boss';
  // 숫자는 모두 여기 (규칙의 한 번 최대 피해·도전 횟수·체력 범위와 같이 바꿀 것)
  const N = {
    hp0: 45000, min: 20000, maxHp: 900000,         // 첫날 체력, 가장 낮은·높은 체력
    tries: 3, ms: 180000, cap: 4000,               // 하루 도전, 한 번 시간, 한 번에 깎는 최대
    z: [0.7, 0.4, 0.15],                           // 보호막 · 큰 기술 · 분노가 시작되는 체력
    good: 2, bad: 0.5, rage: 1.3, pal: 1.5, palMs: 5000,   // 보호막에 유리한 타입 / 나머지, 분노 때 내 공격, 합동 공격
    iv: 5000, atk: 0.12, rageAtk: 1.5,             // 대장 공격: 간격, 맞는 몬스터 최대 체력의 비율 (4마리 기준), 분노 때
    chEvery: 40000, ch: 8000, chHit: 0.45,         // 큰 기술: 40초마다 마지막 8초 동안 힘을 모아요. 못 막으면 최대 체력의 45%
    hitXp: 10, winXp: 50000, loseXp: 20000, mvp: 100, scale: 2
  };
  const Z = [
    { k: 'open', ic: '⚔️', n: '싸우는 중' },
    { k: 'dome', ic: '🛡️', n: '보호막' },
    { k: 'charge', ic: '☄️', n: '큰 기술' },
    { k: 'rage', ic: '💢', n: '분노' }
  ];
  const zoneOf = (hp, max) => { const r = hp / Math.max(1, max); return r > N.z[0] ? 0 : r > N.z[1] ? 1 : r > N.z[2] ? 2 : 3; };
  const { el, nf, $, M, G, toast, sfx } = X, FX = window.AppBossFx;
  const uid = X.uid, today = () => X.dayOf(Date.now());
  const col = () => firebase.firestore().collection(COL);
  const sum = (o) => Object.values(o || {}).reduce((a, n) => a + (+n || 0), 0);
  const rankOf = (d) => Object.keys(d.d || {}).map((u) => ({ u, n: +d.d[u] || 0 })).filter((r) => r.n > 0).sort((a, b) => b.n - a.n || (a.u < b.u ? -1 : 1));
  const triesOf = (d) => Math.max(0, N.tries - ((d.c || {})[uid()] || 0));

  // ───────── 오늘의 대장 고르기 ─────────
  // 영웅·전설 3단 가운데 하나를 날짜로 (유리한 타입이 있어야 해서 코스믹은 빼요). 어제와 같은 몬스터는 안 나와요
  function pick(day) {
    const L = M().MONS.filter((m) => (m.g === 'h' || m.g === 'l') && X.typeOf(m.id) !== 'cosmic').map((m) => m.id).sort((a, b) => X.hashOf('boss' + a) - X.hashOf('boss' + b));
    return L[Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5) % L.length];
  }
  // 다음 대장 체력: 잡으면 조금 세지고 못 잡으면 약해져요. 단, 가장 많이 때린 한 사람이 혼자서는 못 잡게
  function nextMax(p) {
    if (!p) return N.hp0;
    const c = sum(p.c), dmg = p.max - Math.max(0, p.hp), top = (rankOf(p)[0] || { n: 0 }).n;
    const f = p.hp <= 0 ? (c <= 4 ? 1.2 : c <= 8 ? 1.08 : 1.03) : dmg > 0 ? Math.max(0.6, Math.min(0.8, dmg / p.max)) : 1;
    return Math.min(N.maxHp, Math.max(N.min, Math.round(Math.max(p.max * f, top * 1.5) / 500) * 500));
  }

  // ───────── 문서 ─────────
  let D = null, unsub = null, day = '', err = null, old = [], oldAt = 0, making = false, palAt = 0, busy = false, retry = 0;
  function listen() {
    if (!X.cloudOn()) return;
    if (unsub && day === today()) return;
    stopListen(); day = today(); D = null; err = null;
    const d0 = day;
    unsub = col().doc(day).onSnapshot((x) => {
      if (day !== d0) return;
      if (!x.exists) { create(d0); return; }
      const p = D; D = x.data(); onDoc(p, D);
    }, (e) => { console.warn('대장 불러오기 실패', e); err = e; unsub = null; draw(); });
    loadOld();
  }
  function stopListen() { if (unsub) { try { unsub(); } catch (e) { /* 무시 */ } } unsub = null; }
  async function create(d0) {
    if (making) return; making = true;
    try {
      const q = await col().orderBy('day', 'desc').limit(1).get();
      const p = q.docs.length ? q.docs[0].data() : null, max = nextMax(p);
      await firebase.firestore().runTransaction(async (t) => {
        const r = col().doc(d0), x = await t.get(r); if (x.exists) return;
        t.set(r, { day: d0, m: pick(d0), hp: max, max, d: {}, c: {}, h: '', b: 0, kt: 0 });
      });
    } catch (e) { console.warn('대장 만들기 실패', e); err = e; draw(); }
    making = false;
  }
  function onDoc(p, d) {
    if (p && d.h && d.h !== uid() && d.hp < p.hp) { palAt = Date.now(); const B = X.B(); if (B && B.boss && !B.over) X.palHit(d.h, p.hp - d.hp); }
    const B = X.B();
    if (B && B.boss && !B.over && B.boss.day === d.day) {
      B.foe.hp = Math.max(0, d.hp); B.foe.max = d.max; X.drawBars();
      if (d.hp <= 0) end('kill');
    } else draw();
  }

  // ───────── 도전 ─────────
  async function go() {
    if (busy || !D) return;
    if (day !== today()) { listen(); return; }
    if (!X.ready()) { toast('함께하는 몬스터가 있어야 해요'); return; }
    busy = true; draw();
    let ok = false;
    try {
      await firebase.firestore().runTransaction(async (t) => {
        ok = false;
        const r = col().doc(day), x = await t.get(r); if (!x.exists) return;
        const d = x.data(), c = (d.c || {})[uid()] || 0; if (d.hp <= 0 || c >= N.tries) return;
        t.update(r, { ['c.' + uid()]: c + 1 }); ok = true;
      });
    } catch (e) { console.warn('대장 도전 실패', e); toast('지금은 도전할 수 없어요. 인터넷 연결을 확인해 주세요.'); }
    busy = false;
    if (!ok) { draw(); return; }
    const m = M().monOf(D.m), t = X.typeOf(D.m);
    // 대장은 특성·기술 없이 정해진 공격만 해요
    X.start({ bot: { raid: true, tile: '1024', name: name(D.m), say: { hi: '크오오오오!!', low: '', win: '', lose: '' }, iv: N.iv }, idx: -1, m, stage: 3, name: name(D.m), type: t, pow: 100, skill: null, tr: 'none' },
      { hp: D.hp, max: D.max }, { day, zone: zoneOf(D.hp, D.max), dealt: 0, k: -1, blk: -1, n: 0 });
  }
  const name = (id) => '대장 ' + M().nameOf(M().monOf(id), 3);

  let hitQ = Promise.resolve();
  function hit(dmg) {
    const B = X.B(); if (!B || !B.boss) return hitQ;
    const my = B, by = my.me && { id: my.me.m.id, name: my.me.name }, bs = my.boss, blk = bs.blk;
    dmg = Math.max(1, Math.min(N.cap, Math.round(dmg)));
    X.gainStart(my, by);
    let got = 0;
    hitQ = hitQ.then(() => firebase.firestore().runTransaction(async (t) => {
      got = 0;
      const r = col().doc(bs.day), x = await t.get(r); if (!x.exists) return;
      const d = x.data(); if (d.hp <= 0) return;
      got = Math.min(dmg, d.hp); const hp = d.hp - got;
      const up = { hp, ['d.' + uid()]: ((d.d || {})[uid()] || 0) + got, h: uid() };
      if (blk > (d.b || 0)) up.b = blk;
      if (hp <= 0) up.kt = Date.now();
      t.update(r, up);
    })).then(() => { if (!got) return; bs.dealt += got; X.gain(my, by && by.id, got * N.hitXp); })
      .catch((e) => { console.warn('대장 때리기 실패', e); toast('공격이 전해지지 않았어요. 인터넷 연결을 확인해 주세요.'); });
    return hitQ;
  }
  // 기본 공격·기술에 구간과 합동 공격을 곱해요. mu = 상성 (이미 곱해져 있어서 보호막에서는 그만큼 빼고 다시)
  function mul(dmg, mu, basic) {
    const B = X.B(), z = zoneOf(B.foe.hp, B.foe.max);
    if (z === 1) { dmg = dmg / mu * (mu > 1 ? N.good : N.bad); if (mu <= 1 && basic) X.floatTxt('foe', '보호막에 막혔다', '#9fd8ff'); }
    if (z === 3) dmg *= N.rage;
    if (basic && Date.now() - palAt < N.palMs) { dmg *= N.pal; X.floatTxt('foe', '🤝 합동 공격!', '#ffe08a', true); sfx('hype'); }
    return Math.min(N.cap, dmg);
  }
  // 퍼즐을 풀었어요 → 힘을 모으는 중이면 막기
  function solved() {
    const bs = X.B().boss; if (bs.k < 0 || bs.blk === bs.k) return;
    bs.blk = bs.k; banner(); sfx('record');
  }

  // 0.1초마다 (arena.js loop)
  function tick(now) {
    const B = X.B(), bs = B.boss, z = zoneOf(B.foe.hp, B.foe.max);
    if (z !== bs.zone) {
      bs.zone = z; look();
      X.say(['', '보호막을 펼쳤다!', '힘을 모으기 시작했다!', '분노했다! 더 아프게 때려요'][z]); sfx('hype'); X.shake();
    }
    // 큰 기술: 모두의 시계로 40초마다. 막 시작할 때부터 본 것만 맞아요
    const k = Math.floor(now / N.chEvery), ph = now - k * N.chEvery, from = N.chEvery - N.ch;
    if (bs.k >= 0 && (z !== 2 || k !== bs.k)) {
      const kk = bs.k, blocked = z !== 2 || bs.blk === kk || (D && (D.b || 0) >= kk);
      bs.k = -1; banner();
      if (z !== 2) { if (bs.fx) bs.fx.clear(); } else {
        if (bs.fx) bs.fx.impact(blocked);
        setTimeout(() => {   // 땅에 닿는 순간
          if (X.B() !== B || B.over) return; X.shake();
          if (blocked) { X.floatTxt('me', bs.blk === kk ? '막았다!' : '친구가 막아 줬다!', '#9be08b', true); sfx('record'); } else { X.hitMe(); X.pure(Math.round(B.me.max * N.chHit)); }
        }, FX.LAND);
        B.foe.nextAt = Math.max(B.foe.nextAt, now + 2500);
      }
    }
    if (z === 2 && bs.k < 0 && ph >= from && ph < from + 700) { bs.k = k; bs.kEnd = (k + 1) * N.chEvery; if (bs.fx) bs.fx.charge(now, bs.kEnd); banner(); sfx('gauge'); }
    if (bs.k >= 0) { const g = $('bossBar'); if (g) g.style.width = Math.max(0, (bs.kEnd - now) / N.ch * 100) + '%'; }
    else if (now >= B.foe.nextAt) {
      const n = Math.max(1, B.meTeam.length), f = B.foe, hp = f.hp;
      f.atk = B.me.max * N.atk * Math.max(0.35, n / 4) * (z === 3 ? N.rageAtk : 1);   // 파티가 적어도 버틸 수 있게
      f.nextAt = now + N.iv + Math.random() * 1600 - 800;
      X.attack(f); if (X.B() !== B || B.over) return;
      if (f.hp < hp) { const r = hp - f.hp; f.hp = hp; hit(r); }   // 가시처럼 되돌려준 피해도 대장 문서에서 깎아요
      X.hitMe();
    }
    if (now >= B.end) { end('time'); return; }
    const t = $('bossT'), s = Math.max(0, Math.ceil((B.end - now) / 1000)), x = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (t && t.textContent !== x) { t.textContent = x; t.classList.toggle('lo', s <= 10); }
  }
  // 무대 모습 (구간이 바뀔 때)
  function look() { const st = $('arbStage'), B = X.B(); if (st) st.dataset.boss = Z[B.boss.zone].k; banner(); info(); }
  // 등장 장면 (js/boss-fx.js): 경고 → 쿵 → 이름 → FIGHT!
  const introMs = () => (X.reduce() ? 1500 : FX.INTRO) + 400;
  function intro() {
    const B = X.B(), box = $('arBattle'), foe = $('arbFoe'), rm = X.reduce(); if (!B || !box || !foe) return;
    foe.classList.add('bs-wait');
    FX.intro(box, { rm, grade: M().gradeOf(B.foe.m.g).name, type: X.TYPES[B.foe.type].name, name: B.foe.name,
      land() { if (X.B() !== B) return; foe.classList.remove('bs-wait', 'enter'); if (!rm) { foe.classList.add('bs-drop'); setTimeout(() => foe.classList.remove('bs-drop'), 700); } setTimeout(() => { if (X.B() === B) { X.shake(); sfx('pound', 5); } }, rm ? 0 : 230); },
      end() { if (X.B() === B) X.fight(400); }, skip() {} });
  }
  function banner() {
    const st = $('arbStage'), B = X.B(); if (!st || !B || !B.boss) return;
    const bs = B.boss, ch = bs.k >= 0, done = ch && (bs.blk === bs.k || (D && (D.b || 0) >= bs.k)), sg = X.TYPES[X.strongVs(B.foe.type)];
    let b = $('bossBan');
    const txt = ch ? (done ? '막을 준비 완료!' : FX.SK[B.foe.type] + '! 퍼즐을 풀어 막아요') : bs.zone === 1 ? `${sg.name} 타입으로 때리면 2배!` : '';
    st.classList.toggle('bs-charge', ch);
    if (!txt) { if (b) b.remove(); return; }
    if (!b) { b = el('div', 'bossban'); b.id = 'bossBan'; st.appendChild(b); }
    b.className = 'bossban' + (ch ? ' bossban--ch' : '') + (done ? ' bossban--ok' : ''); b.textContent = ''; b.appendChild(el('span', '', txt));
    if (ch) { const e = el('em'), i = el('i'); i.id = 'bossBar'; e.appendChild(i); b.appendChild(e); }
  }
  // 배틀 화면을 막 만든 뒤 (arena.js buildBattle)
  function build(st) {
    const crk = FX.cracks(), old = st.querySelector('.rdx--back'); if (old) old.after(crk); else st.prepend(crk);
    X.B().boss.fx = FX.attach(st, X.B().foe.type, X.reduce());
    const t = el('div', 'bosst', '⏱ 3:00'); t.id = 'bossT'; st.appendChild(t);
    const hp = document.querySelector('#arBattle .arbar--foe .arbar__hp');
    if (hp) N.z.forEach((z) => { const i = el('u', 'bosstk'); i.style.right = z * 100 + '%'; hp.appendChild(i); });
    look();
  }
  function info() {   // 상대 체력 카드 아래 줄
    const B = X.B(), bar = document.querySelector('#arBattle .arbar--foe'); if (!bar || !B || !B.boss) return;
    const z = Z[B.boss.zone], n = X.present(true).length + 1, k = z.k + n; let w = bar.querySelector('.rdinfo');
    if (w && w.dataset.k === k) return;
    if (!w) { w = el('div', 'rdinfo'); bar.appendChild(w); }
    w.dataset.k = k; w.textContent = ''; w.appendChild(el('b', 'rdmood bossz bossz--' + z.k, z.ic + ' ' + z.n)); w.appendChild(el('span', '', n > 1 ? `👥 ${n}명이 같이` : '혼자 도전 중'));
  }

  // ───────── 끝 ─────────
  function end(why) {
    const B = X.B(); if (!B || !B.boss || B.over) return;
    X.stop(why); if (B.boss.fx) B.boss.fx.clear(); banner();
    const q = hitQ;
    const wait = new Promise((r) => setTimeout(r, why === 'quit' ? 0 : X.reduce() ? 600 : 1500));
    Promise.all([q, wait]).then(() => { X.flush(true); if (X.B() === B) result(B, why); });
  }
  function result(B, why) {
    const box = $('arBattle'); if (!box) return;
    const d = D || {}, rm = X.reduce(), kill = why === 'kill' || d.hp <= 0, L = rankOf(d), me = L.findIndex((r) => r.u === uid()), left = triesOf(d);
    const r = el('div', 'arres ' + (kill ? 'arres--win' : 'arres--lose')), card = el('div', 'arres__card'), rib = el('div', 'arres__rib');
    rib.appendChild(el('small', '', '대장 레이드')); rib.appendChild(el('b', '', kill ? '대장을 재웠다!' : why === 'ko' ? '모두 쓰러졌어요' : why === 'time' ? '시간 끝!' : '여기까지!')); card.appendChild(rib);
    const ped = el('div', 'arres__ped'), h = el('div', 'arres__hero'), l = el('div', 'arres__loser' + (kill ? '' : ' arres__loser--up'));
    h.appendChild(M().sprite(B.me.m, B.me.stage, 1.2, 'happy')); l.appendChild(M().sprite(B.foe.m, 3, 0.8, kill ? 'sleep' : 'idle')); ped.appendChild(h); ped.appendChild(l); card.appendChild(ped);
    const chips = el('div', 'arres__chips');
    [['이번에', nf(B.boss.dealt)], ['오늘 합계', nf(me >= 0 ? L[me].n : 0)], ['순위', me >= 0 ? `${me + 1}등` : '-'], ['남은 도전', left + '번']].forEach(([k, v]) => { const c = el('div', 'arres__chip'); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); chips.appendChild(c); });
    card.appendChild(chips);
    if (d.max) card.appendChild(hpBar(d));
    const rows = X.gainRows(B); if (rows.length) card.appendChild(X.xpBoard(rows.slice(0, 1), rm, '⭐ 때린 만큼 경험치', true));
    card.appendChild(el('p', 'arres__tip', kill ? '참여한 모두가 보상을 받아요!' : left ? '💡 친구가 5초 안에 같이 풀면 합동 공격이 나가요' : '오늘 도전은 다 했어요. 친구들이 잡으면 보상을 받아요'));
    const bt = el('div', 'arres__btns');
    if (!kill && left) { const a = el('button', 'btn', '다시 도전'); a.type = 'button'; a.addEventListener('click', () => { X.close(); go(); }); bt.appendChild(a); }
    if (kill && me >= 0) { const a = el('button', 'btn', '🎁 보상 받기'); a.type = 'button'; a.addEventListener('click', () => { X.close(); claim(); }); bt.appendChild(a); }
    const o = el('button', 'btn btn--sub', '나가기'); o.type = 'button'; o.addEventListener('click', X.close); bt.appendChild(o);
    card.appendChild(bt); r.appendChild(card); box.appendChild(r); sfx(kill ? 'record' : 'bell');
  }

  // ───────── 보상 ─────────
  const MARK = /^mnz:(\d{8})$/, dkey = (d) => d.replace(/-/g, '');
  const doneOf = (owned) => (owned || []).reduce((a, x) => { const r = MARK.exec(String(x)); return r && r[1] > a ? r[1] : a; }, '');
  async function loadOld() {   // 지난 대장 (못 받은 보상 찾기, 1주일)
    if (Date.now() - oldAt < 60e3) return; oldAt = Date.now();
    try { const q = await col().orderBy('day', 'desc').limit(8).get(); old = q.docs.map((x) => x.data()); draw(); } catch (e) { oldAt = 0; }
  }
  // 받을 수 있는 날들: 내가 때렸고, 잡았거나 하루가 끝난 대장. 오래된 것부터
  function dues(owned) {
    const last = doneOf(owned), by = new Map(old.map((d) => [d.day, d])); if (D) by.set(D.day, D);
    return [...by.values()].filter((d) => dkey(d.day) > last && (d.d || {})[uid()] > 0 && (d.hp <= 0 || d.day < today())).sort((a, b) => (a.day < b.day ? -1 : 1));
  }
  const prize = (L) => L.reduce((a, d) => { const w = d.hp <= 0, top = rankOf(d)[0]; a.xp.push(w ? N.winXp : N.loseXp); if (w) a.egg++; if (w && top && top.u === uid()) a.gold += N.mvp; return a; }, { xp: [], egg: 0, gold: 0 });
  async function claim() {
    if (busy) return; busy = true; draw();
    let p = null;
    try {
      await G().monTx((cur) => {
        p = null; const L = dues(cur.owned); if (!L.length) return cur;
        p = prize(L);
        if (p.egg) cur.owned = G().withEggTk(cur.owned, 'e', p.egg);
        cur.gold = (cur.gold || 0) + p.gold;
        cur.owned = [...cur.owned.filter((x) => !MARK.test(String(x))), 'mnz:' + dkey(L[L.length - 1].day)];
        return cur;
      });
    } catch (e) { console.warn('대장 보상 실패', e); toast('보상을 받지 못했어요. 인터넷 연결을 확인해 주세요.'); p = null; }
    busy = false;
    if (p) {
      p.xp.forEach((n) => X.partyXp(n));
      toast(`🎁 경험치 +${nf(sum(p.xp))}${p.egg ? ` · 🎟️ 알 뽑기권 ${p.egg}장` : ''}${p.gold ? ` · 👑 MVP ${p.gold}골드` : ''}`); sfx('record');
    }
    draw();
  }

  // ───────── 입구 카드 ─────────
  function hpBar(d) {
    const w = el('div', 'arraid__hp bosshp'), i = el('i'); i.style.width = Math.max(0, d.hp / d.max * 100) + '%'; w.appendChild(i);
    N.z.forEach((z) => { const u = el('u', 'bosstk'); u.style.left = z * 100 + '%'; w.appendChild(u); });
    w.appendChild(el('em', '', `${nf(Math.max(0, d.hp))} / ${nf(d.max)}`)); return w;
  }
  let howOpen = false;
  function draw() {
    const box = $('arBoss'), card = $('arBossCard'); if (!box || !card) return;
    const show = X.tab() === 'raid' && !err && X.cloudOn(); card.hidden = !show; if (!show) return;   // 규칙을 게시하기 전이면 카드를 숨겨요
    const B = X.B(); if (B && B.raid && !B.over) { box.textContent = ''; return; }
    box.textContent = '';
    const d = D; if (!d) { box.appendChild(el('p', 'foot', '대장을 불러오는 중이에요...')); return; }
    const m = M().monOf(d.m); if (!m) { box.appendChild(el('p', 'foot', '앱을 완전히 닫았다가 다시 열면 새 대장이 보여요.')); return; }
    const t = X.typeOf(m.id), dead = d.hp <= 0, z = Z[zoneOf(d.hp, d.max)], pals = X.present(true).slice(0, 4), left = triesOf(d), L = rankOf(d), me = L.findIndex((r) => r.u === uid());
    const due = dues(G() ? G().ownedList() : []);
    if (due.length) {
      const p = prize(due), b = el('button', 'btn btn--wide bossgift', `🎁 보상 받기 · 경험치 ${nf(sum(p.xp))}${p.egg ? ` · 알 뽑기권 ${p.egg}장` : ''}${p.gold ? ` · ${p.gold}골드` : ''}`);
      b.type = 'button'; b.disabled = busy; b.addEventListener('click', claim); box.appendChild(b);
    }
    const sc = el('div', 'arraid__scene bossscene'); sc.dataset.boss = dead ? 'dead' : z.k; if (!dead) sc.appendChild(FX.cracks());
    const mon = el('div', 'arraid__mon'); mon.appendChild(M().sizeTo(M().sprite(m, 3, 1.75, dead ? 'sleep' : 'idle'), m, 3, 'raw')); sc.appendChild(mon);
    sc.appendChild(el('b', 'arraid__no', '👑 오늘의 대장'));
    const g = el('div', 'arraid__g'); g.appendChild(el('i', 'arbar__gr mg-' + m.g, M().gradeOf(m.g).name)); g.appendChild(X.typeTag(t, true)); sc.appendChild(g);
    box.appendChild(sc);
    const nm = el('div', 'arraid__name'); nm.appendChild(el('b', '', name(m.id))); nm.appendChild(el('span', 'rdmood bossz bossz--' + (dead ? 'dead' : z.k), dead ? '💤 잠들었어요' : z.ic + ' ' + z.n)); box.appendChild(nm);
    box.appendChild(hpBar(d));
    box.appendChild(el('p', 'arraid__now' + (pals.length && !dead ? ' on' : ''), dead ? '다음 대장은 아침 6시에 와요' : '⏰ 다음 아침 6시까지' + (pals.length ? ` · 친구 ${pals.length}명 싸우는 중` : '')));
    if (!dead) {
      const go1 = el('button', 'btn arraid__go', left ? `⚔️ 도전 (${left}번 남음)` : '오늘 도전 끝'); go1.type = 'button'; go1.disabled = busy || !left || !X.ready(); go1.addEventListener('click', go);
      const bs = el('div', 'arraid__btns'); bs.appendChild(go1); if (window.AppRaidCall) bs.appendChild(window.AppRaidCall.button('btn btn--sub', true)); box.appendChild(bs);
    }
    const inf = el('div', 'arraid__inf');
    [['유리한 타입', X.TYPES[X.strongVs(t)].name, '보호막에 2배'], ['내가 때린 양', nf(me >= 0 ? L[me].n : 0), `${N.tries - left}번 도전`], ['잡으면 모두', '🎟️ 알 1장', `경험치 ${X.xman(N.winXp)}`]].forEach(([a, b, c]) => { const x = el('div'); x.appendChild(el('small', '', a)); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', c)); inf.appendChild(x); });
    box.appendChild(inf);
    if (L.length) {
      box.appendChild(el('p', 'bossh', '오늘 같이 싸운 친구'));
      L.slice(0, 8).forEach((r, i) => { const w = el('div', 'bossrow' + (r.u === uid() ? ' bossrow--me' : '')); w.appendChild(el('i', '', ['👑', '🥈', '🥉'][i] || i + 1)); w.appendChild(el('b', '', r.u === uid() ? '나' : X.nameOf(r.u))); w.appendChild(el('span', '', nf(r.n))); box.appendChild(w); });
    }
    const how = el('details', 'arraid__how'); how.open = howOpen; how.addEventListener('toggle', () => { if (how.isConnected) howOpen = how.open; }); how.appendChild(el('summary', '', '어떻게 하나요?'));
    const ul = el('ul');
    [`하루에 한 마리예요. 다 같이 체력 하나를 깎아요. 한 사람이 ${N.tries}번, 한 번에 3분씩 도전해요.`, '대장도 공격해요. 몬스터가 쓰러지면 다음 몬스터가 나오고, 모두 쓰러지면 그 도전은 끝나요.',
      '체력 70% 아래: 보호막. 유리한 타입은 2배, 나머지는 절반만 들어가요.', '체력 40% 아래: 큰 기술. 8초 안에 한 명이라도 퍼즐을 풀면 모두 막아요.', '체력 15% 아래: 분노. 대장도 우리도 더 세게 때려요.',
      '친구와 5초 안에 같이 풀면 합동 공격 1.5배!', `잡으면 때린 모두가 경험치 ${nf(N.winXp)}과 알 뽑기권 1장, 못 잡아도 경험치 ${nf(N.loseXp)}을 받아요. 가장 많이 때린 MVP는 ${N.mvp}골드 더!`,
      '잡으면 다음 대장이 조금 세지고, 못 잡으면 약해져요.'].forEach((x) => ul.appendChild(el('li', '', x)));
    how.appendChild(ul); box.appendChild(how);
  }
  // 하루가 바뀌면 새 대장으로 (화면을 켜 둔 채 아침 6시를 지날 때)
  setInterval(() => { if (document.hidden || X.tab() !== 'raid') return; const B = X.B(); if (unsub && day !== today() && !(B && B.boss)) { oldAt = 0; listen(); draw(); } else if (err && X.onScreen() && Date.now() > retry) { retry = Date.now() + 60e3; listen(); } }, 15e3);

  return { N, listen, stop: stopListen, draw, hit, mul, solved, tick, build, intro, introMs, info, end, go, claim,
    get doc() { return D; }, info2: () => (M() ? { i: 900000, name: name((D && D.m) || pick(today())).slice(0, 24), m: (D && D.m) || pick(today()) } : null),
    _debug: { nextMax, pick, zoneOf, dues, set(d) { D = d; } } };
};
