// 관리자 화면 4단계: 유저 관리 (관리자 화면 #admin 의 '친구 관리' 카드)
// - 친구 목록(이름·골드·판 수)과 한 명 자세히 보기: 골드, 기록, 장착한 꾸미기, 가진 칭호·꾸미기·테두리
// - 골드 주기·빼기, 칭호·프레임·배경·이름 효과·테두리·사진 선물과 회수(쓰고 있던 거면 벗겨요), 닉네임 바꾸기, 잠시 이용 제한
// - 몬스터 뽑기권 주기·빼기 (12/23): 그 친구 owned 의 'mne:<종류>:<장수>' (gold.js EGG_TK)
// - 바꾸는 건 그 친구 문서(game2048_users/{uid})를 트랜잭션으로 고쳐요 (규칙: 관리자는 남의 문서도 userOk 를 지키면 고칠 수 있어요)
// - 바꿀 때마다 그 친구의 관리 문서(game2048_mod/{uid})에 알림(note)을 남겨요. 친구 앱이 이걸 보고 기록을 다시 받고 화면 아래에 알려줘요 (admin.js)
// - 상점 물건 목록은 shopdata.js(window.SHOP)와 edges.js(AppEdges.LIST)를 읽기만 해요
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const AD = window.AppAdmin, A = window.AppAuth;
  if (!AD || !$('admUsers')) return;
  const C = () => window.AppCloud;
  const store = () => AD._store();
  const G = () => window.AppGold;
  const NICK_MAX = 5, GOLD_MAX = 1000000, OWNED_MAX = 1000, EGG_MAX = 50;   // OWNED_MAX = 규칙의 owned 한도
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');

  // 선물·회수할 수 있는 물건 종류: owned 에 들어가는 표시(key)와 쓰고 있는 칸(field)
  const SHOP = window.SHOP || {};
  const KINDS = [
    { k: 'title', label: '칭호', key: 'title:', field: 'title', list: () => SHOP.titles || [] },
    { k: 'frame', label: '프레임', key: 'frame:', field: 'frame', list: () => SHOP.frames || [] },
    { k: 'bg', label: '카드 배경', key: 'bg:', field: 'bg', list: () => SHOP.bgs || [] },
    { k: 'name', label: '이름 효과', key: 'name:', field: 'nameFx', list: () => SHOP.nameFx || [] },
    { k: 'edge', label: '테두리', key: 'ed:', field: '', list: () => (window.AppEdges ? window.AppEdges.LIST : []) },
    { k: 'winfx', label: '승리 모션', key: 'wf:', field: '', list: () => (window.WinFx ? window.WinFx.LIST : []) },
    { k: 'avatar', label: '사진', key: 'avatar:', field: 'avatar', list: () => SHOP.avatars || [] }
  ];
  const kindOf = (k) => KINDS.find((x) => x.k === k);
  const itemName = (kind, id) => { const it = kind.list().find((x) => x.id === id); return it ? it.name : id; };

  let users = [], sel = null, giftKind = 'title', eggKind = 'e', banDur = 24;

  // ───────── 목록 ─────────
  async function loadUsers(force) {
    const box = $('admUserList');
    if (!C() || !C().enabled) { box.textContent = '로그인해야 볼 수 있어요.'; return; }
    try {
      const [list, mods] = await Promise.all([C().loadAll(force), loadMods()]);
      users = list.map((u) => Object.assign(u, { mod: mods[u.uid] || {} }))
        .sort((a, b) => (b.updatedAt && b.updatedAt.toMillis ? b.updatedAt.toMillis() : 0) - (a.updatedAt && a.updatedAt.toMillis ? a.updatedAt.toMillis() : 0));
      drawList();
      if (sel) { const u = users.find((x) => x.uid === sel.uid); if (u) { sel = u; drawUser(); } }
    } catch (e) { console.warn('친구 목록 읽기 실패', e); box.textContent = '친구 목록을 불러오지 못했어요.'; }
  }
  async function loadMods() {
    const out = {};
    try { const qs = await store().collection('game2048_mod').get(); qs.forEach((d) => { out[d.id] = d.data(); }); } catch (e) { /* 규칙을 아직 안 바꿨으면 빈 채로 */ }
    return out;
  }
  const banned = (u) => (u.mod && u.mod.ban) > Date.now();

  function drawList() {
    const box = $('admUserList'), q = $('admUserQ').value.trim().toLowerCase();
    box.textContent = '';
    const list = users.filter((u) => !q || String(u.nickname || '').toLowerCase().includes(q) || u.uid.toLowerCase().startsWith(q));
    $('admUserCount').textContent = `${list.length}명`;
    list.forEach((u) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'admpn admuser' + (sel && sel.uid === u.uid ? ' on' : '');
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.textContent = u.nickname || '(이름 없음)';
      const sm = document.createElement('small'); sm.textContent = `골드 ${nf(u.gold)} · ${nf(u.plays)}판 · 최고 ${nf(u.best)}`;
      t.appendChild(h); t.appendChild(sm); b.appendChild(t);
      if (banned(u)) { const p = document.createElement('span'); p.className = 'admpill admpill--sm admpill--on'; p.textContent = '제한 중'; b.appendChild(p); }
      if (u.uid === (A.user && A.user.uid)) { const p = document.createElement('span'); p.className = 'admpill admpill--sm admpill--planned'; p.textContent = '나'; b.appendChild(p); }
      b.addEventListener('click', () => { sel = u; $('admUser').hidden = false; drawList(); drawUser(); $('admUser').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      box.appendChild(b);
    });
    if (!list.length) box.textContent = q ? '찾는 친구가 없어요.' : '아직 친구가 없어요.';
  }

  // ───────── 한 명 자세히 ─────────
  function row(box, k, v) {
    const r = document.createElement('div'); r.className = 'admrow';
    const a = document.createElement('span'); a.textContent = k;
    const b = document.createElement('b'); b.textContent = v;
    r.appendChild(a); r.appendChild(b); box.appendChild(r);
  }
  function drawUser() {
    if (!sel) { $('admUser').hidden = true; return; }
    const u = sel, owned = Array.isArray(u.owned) ? u.owned : [];
    $('admUName').textContent = u.nickname || '(이름 없음)';
    $('admUUid').textContent = u.uid;
    const info = $('admUInfo'); info.textContent = '';
    row(info, '골드', nf(u.gold));
    row(info, '기록', `최고 ${nf(u.best)} · 최고 타일 ${nf(u.bestTile)} · ${nf(u.plays)}판`);
    const eqEdge = (owned.find((x) => /^eq:/.test(String(x))) || '').slice(3);
    row(info, '쓰는 중', [u.title && `칭호 ${itemName(kindOf('title'), u.title)}`, u.frame && `프레임 ${itemName(kindOf('frame'), u.frame)}`,
      u.bg && `배경 ${/^my[1-3]$/.test(u.bg) ? '직접 만듦' : itemName(kindOf('bg'), u.bg)}`, u.nameFx && `이름 ${itemName(kindOf('name'), u.nameFx)}`, eqEdge && `테두리 ${itemName(kindOf('edge'), eqEdge)}`].filter(Boolean).join(' · ') || '없음');
    if (u.mod && u.mod.note) row(info, '마지막 알림', u.mod.note);

    // 가진 것 (회수 버튼)
    const have = $('admUHave'); have.textContent = '';
    let n = 0;
    KINDS.forEach((kind) => {
      const ids = owned.filter((x) => String(x).startsWith(kind.key)).map((x) => String(x).slice(kind.key.length));
      if (!ids.length) return;
      const h = document.createElement('p'); h.className = 'admlbl'; h.textContent = `${kind.label} ${ids.length}`; have.appendChild(h);
      const wrap = document.createElement('div'); wrap.className = 'admtags';
      ids.forEach((id) => {
        n++;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'admtag';
        b.textContent = itemName(kind, id) + ' ✕';
        b.title = '회수하기';
        b.addEventListener('click', () => takeItem(kind, id));
        wrap.appendChild(b);
      });
      have.appendChild(wrap);
    });
    if (!n) { const p = document.createElement('p'); p.textContent = '선물하거나 산 꾸미기가 없어요.'; have.appendChild(p); }

    // 배팅 이벤트 전적 (ew:이벤트 = 승, el:이벤트 = 패). 누르면 승↔패를 바꿔요 (집계가 잘못 남았을 때 고치기용, 골드는 그대로)
    const evRec = owned.filter((x) => /^e[wl]:/.test(String(x)));
    if (evRec.length) {
      const h = document.createElement('p'); h.className = 'admlbl'; h.textContent = `이벤트 전적 ${evRec.length} (누르면 승↔패)`; have.appendChild(h);
      const wrap = document.createElement('div'); wrap.className = 'admtags';
      evRec.forEach((k) => {
        const id = String(k).slice(3), w = String(k)[1] === 'w';
        const b = document.createElement('button'); b.type = 'button'; b.className = 'admtag';
        b.textContent = `${evName(id)} ${w ? '승' : '패'} ⇄`;
        b.title = w ? '패로 바꾸기' : '승으로 바꾸기';
        b.addEventListener('click', () => flipEvent(id, !w));
        wrap.appendChild(b);
      });
      have.appendChild(wrap);
    }

    drawGift();
    drawEgg();
    $('admUNick').value = u.nickname || '';
    // 이용 제한
    const on = banned(u);
    $('admUBanState').textContent = on ? `${AD._when(u.mod.ban)}까지 제한 중 (${AD._left(u.mod.ban - Date.now())} 남음)${u.mod.why ? ` · 사유: ${u.mod.why}` : ''}` : '제한 없음';
    $('admUBanOff').hidden = !on;
    document.querySelectorAll('#admUBanChips [data-v]').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === banDur));
    $('admUBanGo').hidden = u.uid === (A.user && A.user.uid);   // 나 자신은 제한하지 않아요
  }
  function drawGift() {
    if (!sel) return;
    document.querySelectorAll('#admUKinds [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === giftKind));
    const kind = kindOf(giftKind), owned = sel.owned || [], pick = $('admUItem');
    pick.textContent = '';
    kind.list().forEach((it) => {
      if (owned.includes(kind.key + it.id)) return;
      const o = document.createElement('option'); o.value = it.id;
      o.textContent = it.name + (it.price ? ` (${nf(it.price)})` : '') + (it.sponsor ? ' · 후원자' : '') + (it.champ ? ' · 챔피언' : '') + (it.gift ? ' · 관리자 지급' : '');
      pick.appendChild(o);
    });
    $('admUGift').disabled = !pick.options.length;
    if (!pick.options.length) { const o = document.createElement('option'); o.textContent = '줄 수 있는 게 없어요 (모두 가지고 있어요)'; pick.appendChild(o); }
  }

  // 몬스터 뽑기권: 종류 칩마다 지금 가진 장수
  function drawEgg() {
    if (!sel) return;
    const have = G().eggTkOf(sel.owned), box = $('admUEggKinds'); box.textContent = '';
    Object.entries(G().EGG_TK).forEach(([k, nm]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip admegg' + (eggKind === k ? ' on' : ''); b.dataset.v = k;
      const t = document.createElement('span'); t.textContent = k === 'e' ? '알 뽑기권' : nm.replace(' 뽑기권', '');
      const s = document.createElement('small'); s.textContent = `${have[k]}장`;
      b.appendChild(t); b.appendChild(s); box.appendChild(b);
    });
    $('admUEggSub').disabled = !have[eggKind];
  }

  // ───────── 바꾸기 ─────────
  function msg(text, ok) { const m = $('admUErr'); m.className = 'form-err' + (ok ? ' form-ok' : ''); m.textContent = text; }
  // 그 친구 문서를 트랜잭션으로 고치고(mutate 가 바꿀 칸을 돌려줘요), 관리 문서에 알림을 남겨요
  async function change(mutate, note, okText) {
    if (!sel) return false;
    const uid = sel.uid, db = store(), ref = db.collection('game2048_users').doc(uid);
    document.querySelectorAll('#admUser .btn, #admUser .admtag').forEach((b) => { b.disabled = true; });
    msg('');
    try {
      await db.runTransaction(async (t) => {
        const snap = await t.get(ref);
        if (!snap.exists) throw Object.assign(new Error('그 친구 기록이 없어요.'), { user: true });
        const patch = mutate(snap.data());
        if (patch) t.set(ref, patch, { merge: true });
      });
      if (note) await sendNote(uid, typeof note === 'function' ? note() : note);
      msg(okText, true);
      await loadUsers(true);
      return true;
    } catch (e) {
      console.warn('친구 기록 바꾸기 실패', e);
      msg(e && e.user ? e.message : /permission|insufficient/i.test(String(e && e.message)) ? '바꾸지 못했어요. Firestore 규칙을 확인해 주세요.' : '바꾸지 못했어요. 인터넷 연결을 확인해 주세요.');
      return false;
    } finally {
      document.querySelectorAll('#admUser .btn, #admUser .admtag').forEach((b) => { b.disabled = false; });
    }
  }
  // 관리 문서에 알림 한 줄 (ban 은 그대로 두고)
  function sendNote(uid, note, extra) {
    const prev = (users.find((x) => x.uid === uid) || {}).mod || {};
    return store().collection('game2048_mod').doc(uid).set(Object.assign({
      ban: Number(prev.ban) || 0, why: typeof prev.why === 'string' ? prev.why : '',
      note: String(note).slice(0, 80), nt: Date.now(), by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp()
    }, extra || {}));
  }

  function goldGo(sign) {
    const amt = Math.floor(Number($('admUGold').value));
    const why = $('admUWhy').value.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!(amt > 0) || amt > 100000) { msg('골드는 1 ~ 100,000 사이로 적어 주세요.'); return; }
    const name = sel.nickname || '이 친구';
    if (!window.confirm(sign > 0 ? `${name}에게 골드 ${nf(amt)}을(를) 줄까요?` : `${name}에게서 골드 ${nf(amt)}을(를) 뺄까요?`)) return;
    let real = amt;
    change((d) => {
      const g = typeof d.gold === 'number' ? d.gold : 0;
      const next = Math.max(0, Math.min(GOLD_MAX, g + sign * amt));
      real = Math.abs(next - g);
      return { gold: next };
    }, () => `관리자가 골드 ${nf(real)}을(를) ${sign > 0 ? '보냈어요' : '가져갔어요'}${why ? ` (${why})` : ''}`, `골드를 ${sign > 0 ? '줬어요' : '뺐어요'}.`)
      .then((ok) => { if (ok) { $('admUGold').value = ''; $('admUWhy').value = ''; } });
  }

  function eggGo(sign) {
    const n = Math.floor(Number($('admUEggN').value)), kind = eggKind, nm = G().EGG_TK[kind];
    const why = $('admUEggWhy').value.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!(n >= 1 && n <= EGG_MAX)) { msg(`뽑기권 수량은 1 ~ ${EGG_MAX}장 사이로 적어 주세요.`); return; }
    const name = sel.nickname || '이 친구';
    if (!window.confirm(sign > 0 ? `${name}에게 ${nm} ${n}장을 줄까요?` : `${name}에게서 ${nm} ${n}장을 뺄까요?`)) return;
    let real = n;
    change((d) => {
      const owned = Array.isArray(d.owned) ? d.owned : [], before = G().eggTkOf(owned)[kind];
      const next = G().withEggTk(owned, kind, sign * n);
      if (next.length > owned.length && next.length > OWNED_MAX) throw Object.assign(new Error('가진 물건이 너무 많아서 더 줄 수 없어요.'), { user: true });
      real = Math.abs(G().eggTkOf(next)[kind] - before);
      if (!real) throw Object.assign(new Error(sign > 0 ? `한 종류는 ${G().EGG_TK_MAX}장까지만 가질 수 있어요.` : '이미 다 써서 뺄 뽑기권이 없어요.'), { user: true });
      return { owned: next };
    }, () => `관리자가 ${nm} ${real}장을 ${sign > 0 ? '보냈어요. 몬스터 화면에서 써요' : '가져갔어요'}${why ? ` (${why})` : ''}`, `${nm}을 ${sign > 0 ? '줬어요' : '뺐어요'}.`)
      .then((ok) => { if (ok) { $('admUEggN').value = '1'; $('admUEggWhy').value = ''; } });
  }

  function giftItem() {
    const kind = kindOf(giftKind), id = $('admUItem').value;
    if (!id || !kind.list().some((x) => x.id === id)) return;
    const nm = itemName(kind, id);
    if (!window.confirm(`${sel.nickname || '이 친구'}에게 ${kind.label} '${nm}'을(를) 선물할까요?`)) return;
    change((d) => {
      const owned = Array.isArray(d.owned) ? d.owned : [];
      if (owned.includes(kind.key + id)) return null;
      if (owned.length >= OWNED_MAX) throw Object.assign(new Error('가진 물건이 너무 많아서 더 줄 수 없어요.'), { user: true });
      return { owned: [...owned, kind.key + id] };
    }, `관리자가 ${kind.label} '${nm}'을(를) 선물했어요`, `${kind.label} '${nm}'을(를) 선물했어요.`);
  }

  function takeItem(kind, id) {
    const nm = itemName(kind, id);
    if (!window.confirm(`${sel.nickname || '이 친구'}에게서 ${kind.label} '${nm}'을(를) 회수할까요?\n쓰고 있었다면 벗겨져요.`)) return;
    change((d) => {
      const owned = (Array.isArray(d.owned) ? d.owned : []).filter((x) => x !== kind.key + id && !(kind.k === 'edge' && x === 'eq:' + id) && !(kind.k === 'winfx' && x === 'wq:' + id));
      const patch = { owned };
      if (kind.field && d[kind.field] === id) patch[kind.field] = '';   // 쓰고 있던 거면 벗겨요
      return patch;
    }, `관리자가 ${kind.label} '${nm}'을(를) 회수했어요`, `${kind.label} '${nm}'을(를) 회수했어요.`);
  }

  const evName = (id) => { const e = window.AppBetting && window.AppBetting.list.find((x) => x.id === id); return e ? e.title : id; };
  function flipEvent(id, win) {
    const nm = evName(id);
    if (!window.confirm(`${sel.nickname || '이 친구'}의 이벤트 '${nm}' 기록을 ${win ? '승' : '패'}(으)로 바꿀까요?\n골드는 그대로예요.`)) return;
    change((d) => {
      const owned = (Array.isArray(d.owned) ? d.owned : []).filter((x) => x !== 'ew:' + id && x !== 'el:' + id);
      return { owned: [...owned, (win ? 'ew:' : 'el:') + id] };
    }, `관리자가 이벤트 '${nm}' 기록을 ${win ? '승' : '패'}(으)로 고쳤어요`, `이벤트 '${nm}' 기록을 ${win ? '승' : '패'}(으)로 바꿨어요.`);
  }

  function rename() {
    const n = $('admUNick').value.trim();
    if (!n) { msg('새 닉네임을 써 주세요.'); return; }
    if ([...n].length > NICK_MAX) { msg(`닉네임은 ${NICK_MAX}글자까지예요.`); return; }
    if (n === sel.nickname) { msg('지금 닉네임과 같아요.'); return; }
    if (users.some((u) => u.uid !== sel.uid && u.nickname === n) && !window.confirm(`'${n}' 닉네임을 쓰는 친구가 이미 있어요. 그래도 바꿀까요?`)) return;
    if (!window.confirm(`닉네임을 '${sel.nickname || ''}'에서 '${n}'(으)로 바꿀까요?`)) return;
    change(() => ({ nickname: n }), `관리자가 닉네임을 '${n}'(으)로 바꿨어요`, '닉네임을 바꿨어요.');
  }

  async function ban(on) {
    if (!sel) return;
    const uid = sel.uid, name = sel.nickname || '이 친구';
    const why = $('admUBanWhy').value.replace(/\s+/g, ' ').trim().slice(0, 60);
    const until = on ? Date.now() + banDur * 3600e3 : 0;
    if (on && !window.confirm(`${name}의 이용을 ${AD._when(until)}까지 제한할까요?\n그동안 게임 화면 대신 '이용 제한 중' 화면이 보이고, 기록을 남길 수 없어요.`)) return;
    if (!on && !window.confirm(`${name}의 이용 제한을 풀까요?`)) return;
    msg('');
    try {
      await sendNote(uid, on ? `관리자가 ${AD._when(until)}까지 이용을 제한했어요` : '관리자가 이용 제한을 풀었어요', { ban: until, why: on ? why : '' });
      msg(on ? '이용을 제한했어요. 그 친구 화면이 바로 바뀌어요.' : '이용 제한을 풀었어요.', true);
      $('admUBanWhy').value = '';
      await loadUsers(true);
    } catch (e) {
      console.warn('이용 제한 저장 실패', e);
      msg(/permission|insufficient/i.test(String(e && e.message)) ? '저장하지 못했어요. Firestore 규칙을 확인해 주세요.' : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
    }
  }

  // ───────── 연결 ─────────
  $('admUserQ').addEventListener('input', drawList);
  $('admUserReload').addEventListener('click', () => loadUsers(true));
  $('admUClose').addEventListener('click', () => { sel = null; $('admUser').hidden = true; drawList(); });
  $('admUKinds').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { giftKind = b.dataset.v; drawGift(); } });
  $('admUGift').addEventListener('click', giftItem);
  $('admUGoldAdd').addEventListener('click', () => goldGo(1));
  $('admUGoldSub').addEventListener('click', () => goldGo(-1));
  $('admUEggKinds').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { eggKind = b.dataset.v; drawEgg(); } });
  $('admUEggAdd').addEventListener('click', () => eggGo(1));
  $('admUEggSub').addEventListener('click', () => eggGo(-1));
  $('admUNickGo').addEventListener('click', rename);
  $('admUBanChips').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { banDur = Number(b.dataset.v); drawUser(); } });
  $('admUBanGo').addEventListener('click', () => ban(true));
  $('admUBanOff').addEventListener('click', () => ban(false));

  // 관리자 화면을 열 때마다 목록을 새로 받아요
  window.addEventListener('screenchange', (e) => { if (e.detail === 'admin' && AD.isAdmin()) loadUsers(true); });
  window.AppAdminUsers = { reload: () => loadUsers(true) };
})();
