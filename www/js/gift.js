// 선물 — 관리자가 보낸 선물이 홈에 카드로 떠요. "받기"를 누르면 골드(와 칭호)가 들어오고, 선물마다 한 번만 받아요
// - item 이 있으면 그 물건도 줘요: 'title:<칭호id>'(후원자 칭호처럼 골드로 못 사는 칭호) 또는 'mon:l'(전설 몬스터 선택권, 12/21 생일 선물). 물건 선물은 골드가 0 이어도 돼요
//   또는 'egg:<종류>:<장수>'(몬스터 뽑기권, 12/23. 종류·저장은 gold.js EGG_TK)
//   또는 'mon:<몬스터 id>'(한정 몬스터 1마리, 1/2. 바로 1단으로 들어와요, monster.js giftMon)
//   선택권은 owned 에 'mnv:l:<선물id>' 로 남고, 몬스터 화면 맨 위 카드에서 전설 몬스터 1마리를 골라 쓰면 지워져요 (monster.js ticketTx)
// - 내용은 events/gifts.json (관리 도구의 "선물" 탭이 만들어 줘요). 웹의 최신 파일을 먼저 읽어서 새 APK 없이 바뀌어요
// - to 가 없으면 로그인한 모든 사람, 있으면 그 uid 의 사람만 볼 수 있어요
// - 받은 표시는 사용자 문서의 owned 목록에 'gf:선물id' 로 남아요 (gold.js 의 claimGift)
// - 관리자 화면(5단계)에서 만든 전체 선물은 Firestore game2048_gifts 에 있어요 (켜진 것만 실시간으로 받아서 파일 선물과 같이 보여줘요)
//   { title, text, gold, item('' 또는 'title:<id>'), start·end('YYYY-MM-DD' 또는 ''), on, by, at } · 문서 id 가 선물 id
(() => {
  'use strict';

  const REMOTE = 'https://ricochet-cloud.github.io/Demon-2048/events/';
  const LOCAL = './events/';
  const CACHE = 'game2048.gifts.v1';
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/, ID_RE = /^[a-z0-9_-]{1,20}$/;
  const DAY_START_HOUR = 6;
  const SHOW_MAX = 3;
  // 앱 안에 적어 둔 선물 (파일·관리자 선물과 따로라서 관리 도구로 선물을 저장해도 안 지워져요). pop = 앱을 열면 받기 창이 떠요
  const FIXED = [
    { id: 'redsheep-2027', title: '2027 붉은 양의 해', text: '붉은 양을 모든 친구에게 한 마리씩 드려요. 2월 9일까지만 받을 수 있어요.', gold: 0, item: 'mon:redsheep', start: '2027-01-01', end: '2027-02-09', pop: true }
  ];
  let list = [], loadedAt = 0, loading = null;
  let live = [], liveUid = '', liveStop = null;   // 관리자 화면에서 만든 선물 (Firestore)

  const dayKey = () => { const x = new Date(Date.now() - DAY_START_HOUR * 3600e3), p = (n) => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
  const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
  const norm = (g) => {
    if (!g || !ID_RE.test(String(g.id)) || g.on === false) return null;
    const gold = Number(g.gold || 0), title = clean(g.title, 24);
    const item = itemOf(g.item);
    if (g.item && !item) return null;   // 이 앱이 모르는 물건이면 안 보여줘요 (받기만 하고 물건을 놓치지 않게)
    if (!Number.isInteger(gold) || gold < (item ? 0 : 1) || gold > 100000 || !title) return null;
    const to = Array.isArray(g.to) ? g.to.map((u) => clean(u, 60)).filter(Boolean).slice(0, 50) : [];
    return { id: String(g.id), gold, item: item ? item.key : '', itemName: item ? item.name : '', itemMon: !!(item && item.mon), itemIc: (item && item.ic) || '🐉', title, text: clean(g.text, 100), to, pop: g.pop === true && !!(item && item.only), only: (item && item.only) || null,
      start: DAY_RE.test(g.start || '') ? g.start : '', end: DAY_RE.test(g.end || '') ? g.end : '' };
  };
  // 'title:<id>' → { key, name } (shopdata.js 에 있는 칭호만) · 'mon:l' → 전설 몬스터 선택권
  const MON_ITEMS = { 'mon:l': '전설 몬스터 선택권' };
  const itemOf = (v) => {
    if (MON_ITEMS[String(v || '')] && window.AppMonster) return { key: String(v), name: MON_ITEMS[String(v)], mon: true };
    const om = window.AppMonster && /^mon:[a-z0-9]{2,12}$/.test(String(v || '')) ? window.AppMonster.monOf(String(v).slice(4)) : null;
    if (om && om.only) return { key: String(v), name: om.names[0], mon: true, ic: '🐑', only: om };
    const egg = window.AppMonster && window.AppGold ? window.AppGold.eggItem(v) : null;
    if (egg) return { key: String(v), name: egg.name, mon: true, ic: '🎟️' };
    const m = /^title:([A-Za-z0-9_-]{1,40})$/.exec(String(v || ''));
    const t = m && window.SHOP && Array.isArray(window.SHOP.titles) ? window.SHOP.titles.find((x) => x.id === m[1]) : null;
    return t ? { key: 'title:' + t.id, name: t.name } : null;
  };
  const active = (g, day) => (!g.start || day >= g.start) && (!g.end || day <= g.end);

  async function fetchFrom(base) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), 6000);
    try {
      const r = await fetch(base + 'gifts.json?t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  async function load(force) {
    if (loading) return loading;
    if (!force && loadedAt && Date.now() - loadedAt < 60e3) return list;
    loading = (async () => {
      let got = null;
      try { got = await fetchFrom(REMOTE); } catch (e) { /* 웹 파일을 못 읽으면 앱 안 파일을 써요 */ }
      if (!got) { try { got = await fetchFrom(LOCAL); } catch (e) { /* 아래에서 저장해 둔 것을 써요 */ } }
      if (got) { try { localStorage.setItem(CACHE, JSON.stringify(got)); } catch (e) { /* 무시 */ } }
      else { try { got = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { got = null; } }
      list = got && Array.isArray(got.gifts) ? got.gifts.map(norm).filter(Boolean) : [];
      loadedAt = Date.now();
      return list;
    })();
    try { return await loading; } finally { loading = null; }
  }

  // uid 사람이 지금 받을 수 있는 선물 (기간 안, 대상이 맞고, 아직 안 받은 것)
  const fixed = () => FIXED.map(norm).filter(Boolean);
  const all = () => { const f = fixed().concat(list); return f.concat(live.filter((g) => !f.some((x) => x.id === g.id))); };
  const pending = (uid, owns) => { const d = dayKey(); return all().filter((g) => active(g, d) && (!g.to.length || g.to.includes(uid)) && !owns('gf:' + g.id)).slice(0, SHOW_MAX); };

  // box 안에 선물 카드를 그려요. env = { uid, owns(key), claim(id, gold, item), done(gold, item) }
  function render(box, env) {
    const items = env && env.uid ? pending(env.uid, env.owns) : [];
    box.textContent = '';
    box.hidden = !items.length;
    items.forEach((g) => {
      const card = document.createElement('div'); card.className = 'card homealert homegift';
      const head = document.createElement('div'); head.className = 'homealert__head';
      const tag = document.createElement('span'); tag.className = 'homealert__tag'; tag.textContent = '선물';
      head.appendChild(tag);
      const h = document.createElement('h2'); h.textContent = g.title;
      card.appendChild(head); card.appendChild(h);
      if (g.text) { const p = document.createElement('p'); p.textContent = g.text; card.appendChild(p); }
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--sub homealert__btn';
      b.textContent = (g.item ? (g.itemMon ? `${g.itemIc} ${g.itemName}` : `'${g.itemName}' 칭호`) + (g.gold ? ` + 골드 ${g.gold.toLocaleString('ko-KR')}` : '') : `골드 ${g.gold.toLocaleString('ko-KR')}`) + ' 받기';
      const err = document.createElement('p'); err.className = 'homegift__err'; err.hidden = true;
      b.addEventListener('click', async () => {
        if (g.pop) { openPop(g, box, env); return; }
        b.disabled = true; err.hidden = true;
        try { await env.claim(g.id, g.gold, g.item); env.done(g.gold, g.item); render(box, env); }
        catch (e) { b.disabled = false; err.textContent = e && e.message ? e.message : '지금은 받을 수 없어요. 잠시 뒤에 다시 눌러 주세요.'; err.hidden = false; }
      });
      card.appendChild(b); card.appendChild(err);
      box.appendChild(card);
    });
    const p = items.find((g) => g.pop); if (p) autoPop(p, box, env);
  }

  // ───────── 받기 창 (1/2, 한정 몬스터) ─────────
  // 홈에서 저절로 하루 한 번 떠요. '나중에'를 눌러도 홈 카드가 남아 있어서 기간 안에 언제든 받아요
  const POP = 'game2048.giftpop';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let popEl = null, popT = 0;
  const seen = () => { try { return localStorage.getItem(POP); } catch (e) { return ''; } };
  const busyView = () => !document.querySelector('.screen--home.active') || document.hidden || [...document.querySelectorAll('.modal.show, .nypop, [aria-modal="true"]')].some((e) => { const c = getComputedStyle(e); return e.getClientRects().length && c.visibility !== 'hidden' && c.opacity !== '0' && c.pointerEvents !== 'none'; });
  function autoPop(g, box, env) {
    if (popT || popEl || seen() === g.id + ':' + dayKey()) return;
    let n = 0;
    const go = () => { popT = 0; if (popEl || env.owns('gf:' + g.id)) return; if (busyView()) { if (n++ < 60) popT = setTimeout(go, 2000); return; } openPop(g, box, env); };   // 다른 창(업데이트 소식 등)이 떠 있으면 닫힌 뒤에
    popT = setTimeout(go, 1500);
  }
  function openPop(g, box, env) {
    if (popEl) return;
    try { localStorage.setItem(POP, g.id + ':' + dayKey()); } catch (e) { /* 무시 */ }
    const A = window.AppMonster, m = g.only, pop = popEl = el('div', 'giftpop'), c = el('div', 'giftpop__c');
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-label', g.title);
    const close = () => { pop.remove(); popEl = null; document.removeEventListener('keydown', key); };
    const key = (e) => { if (e.key === 'Escape' && !busy) close(); };
    let busy = false;
    const btn = (cls, t, fn) => { const b = el('button', cls, t); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const draw = (got, err) => {
      c.textContent = '';
      c.append(el('small', 'giftpop__k', g.title), el('h3', '', got ? `${m.names[0]}이 왔어요` : '붉은 양이 찾아왔어요'));
      const sc = el('div', 'giftpop__s'); sc.appendChild(A.sprite(m, 1, 2.5, got ? 'happy' : 'idle')); c.appendChild(sc);
      const t = el('div', 'giftpop__g'); t.append(A.gradeTag(A.gradeOf(m.g)), A.typeChip(m)); c.append(el('b', 'giftpop__n', m.names[0]), t);
      if (got) {
        c.append(el('p', '', '경험치를 모으면 두 번 진화해요.'));
        c.append(btn('btn', '키우러 가기', () => { close(); env.done(g.gold, g.item, true); }), btn('btn btn--sub', '확인', () => { close(); env.done(g.gold, g.item); }));
      } else {
        c.append(el('p', '', '모든 친구에게 한 마리씩 드려요. 알에서는 나오지 않는 한정 몬스터예요.'));
        if (err) c.append(el('p', 'giftpop__e', err));
        const b = btn('btn', busy ? '받는 중…' : '받기', claim), no = btn('btn btn--sub', '나중에', close); b.disabled = no.disabled = busy;
        c.append(b, no, el('p', 'giftpop__d', `${+g.end.slice(5, 7)}월 ${+g.end.slice(8)}일까지 홈에서 받을 수 있어요`));
      }
    };
    async function claim() {
      if (busy) return;
      busy = true; draw();
      try { await env.claim(g.id, g.gold, g.item); busy = false; draw(true); if (window.AppSound) window.AppSound.play('record'); render(box, env); }
      catch (e) { busy = false; draw(false, e && e.user ? e.message : '지금은 받을 수 없어요. 잠시 뒤에 다시 눌러 주세요.'); }
    }
    draw(); pop.appendChild(c); document.body.appendChild(pop); document.addEventListener('keydown', key);
    const f = c.querySelector('.btn'); if (f) f.focus({ preventScroll: true });
  }

  // 로그인하면 켜진 관리자 선물을 실시간으로 받아요 (바뀌면 홈을 다시 그리게 알려줘요)
  function watch() {
    const A = window.AppAuth, uid = A && A.enabled && A.user ? A.user.uid : '';
    if (uid === liveUid) return;
    if (liveStop) { try { liveStop(); } catch (e) { /* 무시 */ } liveStop = null; }
    liveUid = uid; live = [];
    if (!uid || !window.firebase || !firebase.firestore) return;
    try {
      liveStop = firebase.firestore().collection('game2048_gifts').where('on', '==', true).onSnapshot((qs) => {
        const out = []; qs.forEach((d) => { const g = norm(Object.assign({}, d.data(), { id: d.id, to: [] })); if (g) out.push(g); });
        live = out;
        window.dispatchEvent(new CustomEvent('config:change', { detail: 'gifts' }));
      }, (e) => console.warn('선물 읽기 실패', e));
    } catch (e) { console.warn('선물 감시 실패', e); }
  }
  if (window.AppAuth) { window.AppAuth.onChange(watch); if (window.AppAuth.ready) watch(); }

  window.AppGift = { load, pending, render, norm, MON_ITEMS };
})();
