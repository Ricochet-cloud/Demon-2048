// 관리자 화면 5단계: 게임 시스템 (관리자 화면 #admin 의 '전체 선물' · '듀얼' · '커피바 칠판' 카드)
// - 전체 선물: game2048_gifts/{id} 에 골드(와 칭호) 선물을 만들어요. 기간 안에 로그인한 모두의 홈에 '선물' 카드로 떠요 (gift.js)
//   받은 표시는 받은 사람 owned 의 'gf:<id>' 라서, 친구 목록에서 몇 명이 받았는지 셀 수 있어요
// - 듀얼: 최근 98시간 안의 신청 중·진행 중 대결을 보고 취소해요 (st 'c'). 끝난 대결은 기기마다 저장돼서 여기서 바꾸지 않아요
// - 커피바 칠판: 최근 글을 보고 지워요 (칠판은 실시간이라 모두의 화면에서 바로 사라져요)
// - 지난 시즌 1위: 자동 계산(남은 대결까지) · 시즌 끝 시각 기준 순위를 보여주고, 1위로 보일 사람을 정해요 (game2048_config/duelPrev, 규칙 변경 없음)
// - 라이벌: 라이벌 사이·신청(game2048_rivals) 을 보고 한 쌍씩 또는 전부 지워요 (초기화). 라이벌전 기록(owned rvw 등)은 그대로
// - 배팅 이벤트는 지금처럼 관리 프로그램(events.json)으로 해요
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const AD = window.AppAdmin, A = window.AppAuth;
  if (!AD || !$('admGifts')) return;
  const store = () => AD._store();
  const C = () => window.AppCloud;
  const G = () => window.AppGold;
  const EGG_MAX = 50;   // 뽑기권 선물 한 번에 줄 수 있는 장수
  const p2 = (n) => String(n).padStart(2, '0');
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const dayTxt = (k) => { if (!k) return ''; const [, m, d] = k.split('-').map(Number); return `${m}월 ${d}일`; };
  const ago = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const fail = (el, e, what) => { console.warn(what, e); el.className = 'form-err'; el.textContent = /permission|insufficient/i.test(String(e && e.message)) ? `${what} 못 했어요. Firestore 규칙을 확인해 주세요.` : `${what} 못 했어요. 인터넷 연결을 확인해 주세요.`; };
  const ok = (el, t) => { el.className = 'form-err form-ok'; el.textContent = t; };

  let users = [];
  const nameOf = (uid) => { const u = users.find((x) => x.uid === uid); return (u && u.nickname) || '친구'; };
  async function loadUsers() { try { if (C() && C().enabled) users = await C().loadAll(true); } catch (e) { users = []; } }

  // ───────── 전체 선물 ─────────
  let gifts = [];
  async function loadGifts() {
    try {
      const qs = await store().collection('game2048_gifts').get();
      gifts = []; qs.forEach((d) => gifts.push(Object.assign({ id: d.id }, d.data())));
      gifts.sort((a, b) => (b.at && b.at.toMillis ? b.at.toMillis() : 0) - (a.at && a.at.toMillis ? a.at.toMillis() : 0));
    } catch (e) { gifts = []; }
    drawGifts();
  }
  // 선물 물건 이름 (칭호 · 전설 선택권 · 뽑기권)
  function itemTxt(item) {
    if (!item) return '';
    if (item === 'mon:l') return '전설 몬스터 선택권';
    const egg = G().eggItem(item); if (egg) return egg.name;
    const t = ((window.SHOP && window.SHOP.titles) || []).find((x) => 'title:' + x.id === item);
    return `칭호${t ? ` '${t.name}'` : ''}`;
  }
  function drawGifts() {
    const box = $('admGiftList'); box.textContent = '';
    gifts.slice(0, 30).forEach((g) => {
      const row = document.createElement('div'); row.className = 'admpn admgift' + (g.on ? ' on' : '');
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.textContent = g.title;
      const got = users.filter((u) => (u.owned || []).includes('gf:' + g.id)).length;
      const sm = document.createElement('small');
      const span = g.start || g.end ? `${g.start ? dayTxt(g.start) : '지금'}~${g.end ? dayTxt(g.end) : ''}` : '기간 없음';
      sm.textContent = `${g.gold ? `골드 ${nf(g.gold)}` : ''}${g.item ? `${g.gold ? ' + ' : ''}${itemTxt(g.item)}` : ''} · ${span} · ${got}명 받음`;
      t.appendChild(h); t.appendChild(sm); row.appendChild(t);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'admtag';
      b.textContent = g.on ? '끄기' : '켜기';
      b.addEventListener('click', () => toggleGift(g));
      row.appendChild(b);
      box.appendChild(row);
    });
    AD._more(box, 3);
  }
  async function toggleGift(g) {
    const err = $('admGiftErr');
    if (g.on && !window.confirm(`'${g.title}' 선물을 끌까요?\n아직 안 받은 친구는 더 받을 수 없어요.`)) return;
    try { await store().collection('game2048_gifts').doc(g.id).update({ on: !g.on, by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() }); ok(err, g.on ? '선물을 껐어요.' : '선물을 다시 켰어요.'); loadGifts(); }
    catch (e) { fail(err, e, '바꾸지'); }
  }
  function fillTitles() {
    const sel = $('admGiftItem'); sel.textContent = '';
    const none = document.createElement('option'); none.value = ''; none.textContent = '물건 없이 골드만'; sel.appendChild(none);
    const mon = document.createElement('option'); mon.value = 'mon:l'; mon.textContent = '🐉 전설 몬스터 선택권 (받은 사람이 전설 1마리 고르기)'; sel.appendChild(mon);
    Object.entries(G().EGG_TK).forEach(([k, nm]) => { const o = document.createElement('option'); o.value = 'egg:' + k; o.textContent = `🎟️ ${nm}${k === 'e' ? ' (확률 그대로 1번)' : ' (이 등급에서 무작위 1마리)'}`; sel.appendChild(o); });
    ((window.SHOP && window.SHOP.titles) || []).forEach((t) => { const o = document.createElement('option'); o.value = 'title:' + t.id; o.textContent = t.name + (t.sponsor ? ' · 후원자' : ''); sel.appendChild(o); });
  }
  const isEgg = () => /^egg:/.test($('admGiftItem').value);
  const drawEggN = () => { $('admGiftNRow').hidden = !isEgg(); };
  async function makeGift() {
    const err = $('admGiftErr'); err.className = 'form-err'; err.textContent = '';
    const title = $('admGiftTitle').value.replace(/\s+/g, ' ').trim().slice(0, 24);
    const text = $('admGiftText').value.replace(/\s+/g, ' ').trim().slice(0, 100);
    const gold = Math.floor(Number($('admGiftGold').value || 0)), eggN = Math.floor(Number($('admGiftN').value));
    const item = $('admGiftItem').value + (isEgg() ? ':' + eggN : '');
    const start = $('admGiftStart').value, end = $('admGiftEnd').value;
    if (!title) { err.textContent = '선물 제목을 써 주세요.'; return; }
    if (!(gold >= (item ? 0 : 1)) || gold > 100000) { err.textContent = item ? '골드는 0 ~ 100,000 사이로 적어 주세요.' : '골드는 1 ~ 100,000 사이로 적어 주세요.'; return; }
    if (isEgg() && !(eggN >= 1 && eggN <= EGG_MAX)) { err.textContent = `뽑기권 수량은 1 ~ ${EGG_MAX}장 사이로 적어 주세요.`; return; }
    if (start && end && end < start) { err.textContent = '마지막 날은 첫날보다 뒤로 정해 주세요.'; return; }
    const what = [itemTxt(item), gold ? `골드 ${nf(gold)}` : ''].filter(Boolean).join(' + ');
    if (!window.confirm(`모두에게 한 사람당 ${what} 선물을 보낼까요?\n${start ? dayTxt(start) : '지금'}부터 ${end ? dayTxt(end) + '까지' : '계속'} 홈에 선물 카드가 떠요.`)) return;
    const d = new Date(), id = `a${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    try {
      await store().collection('game2048_gifts').doc(id).set({ title, text, gold, item, start: DAY_RE.test(start) ? start : '', end: DAY_RE.test(end) ? end : '', on: true, by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() });
      ok(err, '선물을 보냈어요. 친구들 홈에 바로 떠요.');
      ['admGiftTitle', 'admGiftText', 'admGiftGold', 'admGiftStart', 'admGiftEnd'].forEach((k) => { $(k).value = ''; });
      $('admGiftItem').value = ''; $('admGiftN').value = '1'; drawEggN();
      loadGifts();
    } catch (e) { fail(err, e, '보내지'); }
  }

  // ───────── 듀얼: 신청 중·진행 중 대결 취소 ─────────
  const HOLD_MS = 98 * 3600e3, OPEN_MS = 48 * 3600e3;
  const MODES = { ta: '타임어택', ml: '수 제한', nm: '일반' };
  let duels = [];
  function liveState(d, now) {
    if (d.st === 'p') return now <= d.at + OPEN_MS ? '신청 중' : '';
    if (d.st === 'a' && !(d.fa && d.fb) && now <= d.dl) return '진행 중';
    return '';
  }
  async function loadDuels() {
    const err = $('admDuelErr');
    try {
      const qs = await store().collection('game2048_duels').where('at', '>=', Date.now() - HOLD_MS).get();
      const now = Date.now();
      duels = []; qs.forEach((d) => { const x = Object.assign({ id: d.id }, d.data()); x.live = liveState(x, now); if (x.live) duels.push(x); });
      duels.sort((a, b) => b.at - a.at);
    } catch (e) { duels = []; fail(err, e, '대결을 불러오지'); }
    drawDuels();
  }
  function drawDuels() {
    const box = $('admDuelList'); box.textContent = '';
    if (!duels.length) { box.textContent = '지금 신청 중이거나 진행 중인 대결이 없어요.'; return; }
    duels.forEach((d) => {
      const row = document.createElement('div'); row.className = 'admpn';
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.textContent = `${nameOf(d.a)} vs ${nameOf(d.b)}`;
      const sm = document.createElement('small');
      const sc = (s, f) => (f ? nf(s) : s === 0 ? '도전 중' : '아직');
      sm.textContent = `${MODES[d.m] || ''} · ${d.live}${d.st === 'a' ? ` · ${sc(d.sa, d.fa)} : ${sc(d.sb, d.fb)} · 마감 ${ago(d.dl)}` : ` · ${ago(d.at)} 신청`}`;
      t.appendChild(h); t.appendChild(sm); row.appendChild(t);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'admtag'; b.textContent = '취소';
      b.addEventListener('click', () => cancelDuel(d));
      row.appendChild(b);
      box.appendChild(row);
    });
  }
  async function cancelDuel(d) {
    const err = $('admDuelErr');
    if (!window.confirm(`${nameOf(d.a)} vs ${nameOf(d.b)} 대결을 취소할까요?\n없던 대결이 되고 레이팅·포인트에 들어가지 않아요.`)) return;
    try { await store().collection('game2048_duels').doc(d.id).update({ st: 'c' }); ok(err, '대결을 취소했어요.'); loadDuels(); }
    catch (e) { fail(err, e, '취소하지'); }
  }

  // ───────── 커피바 칠판 ─────────
  let board = [];
  async function loadBoard() {
    const err = $('admBoardErr');
    try {
      const qs = await store().collection('game2048_cafe_board').orderBy('at', 'desc').limit(30).get();
      board = qs.docs.map((d) => { const v = d.data(); return { id: d.id, uid: v.uid, text: v.text, at: v.at && v.at.toMillis ? v.at.toMillis() : 0 }; });
    } catch (e) { board = []; fail(err, e, '칠판을 불러오지'); }
    drawBoard();
  }
  function drawBoard() {
    const box = $('admBoardList'); box.textContent = '';
    if (!board.length) { box.textContent = '칠판에 글이 없어요.'; return; }
    board.forEach((b) => {
      const row = document.createElement('div'); row.className = 'admpn';
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.className = 'admwrap'; h.textContent = b.text;
      const sm = document.createElement('small'); sm.textContent = `${nameOf(b.uid)} · ${b.at ? ago(b.at) : ''}`;
      t.appendChild(h); t.appendChild(sm); row.appendChild(t);
      const x = document.createElement('button'); x.type = 'button'; x.className = 'admtag'; x.textContent = '지우기';
      x.addEventListener('click', () => delBoard(b));
      row.appendChild(x);
      box.appendChild(row);
    });
    AD._more(box, 5);
  }
  async function delBoard(b) {
    const err = $('admBoardErr');
    if (!window.confirm(`칠판 글을 지울까요?\n“${b.text}”`)) return;
    try { await store().collection('game2048_cafe_board').doc(b.id).delete(); ok(err, '지웠어요. 모두의 칠판에서 바로 사라져요.'); loadBoard(); }
    catch (e) { fail(err, e, '지우지'); }
  }

  // ───────── 라이벌 초기화 ─────────
  let rivals = [];
  async function loadRivals() {
    const err = $('admRivalErr'); err.textContent = '';
    try {
      const qs = await store().collection('game2048_rivals').get();
      rivals = []; qs.forEach((d) => rivals.push({ uid: d.id, r: String((d.data() || {}).r || '') }));
    } catch (e) { rivals = []; fail(err, e, '불러오지'); }
    drawRivals();
  }
  function drawRivals() {
    const box = $('admRivalList'); box.textContent = '';
    const by = {}; rivals.forEach((x) => { by[x.uid] = x.r; });
    const done = new Set(), rows = [];
    rivals.forEach((x) => {
      if (done.has(x.uid)) return;
      const pair = by[x.r] === x.uid;
      done.add(x.uid); if (pair) done.add(x.r);
      rows.push({ ids: pair ? [x.uid, x.r] : [x.uid], text: pair ? `🔥 ${nameOf(x.uid)} ⚔ ${nameOf(x.r)}` : `📨 ${nameOf(x.uid)} → ${nameOf(x.r)}`, sub: pair ? '라이벌' : '신청 중' });
    });
    rows.sort((a, b) => b.ids.length - a.ids.length);
    if (!rows.length) box.textContent = '라이벌도 신청도 없어요.';
    rows.forEach((x) => {
      const row = document.createElement('div'); row.className = 'admpn';
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.textContent = x.text;
      const sm = document.createElement('small'); sm.textContent = x.sub;
      t.appendChild(h); t.appendChild(sm); row.appendChild(t);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'admtag'; b.textContent = x.ids.length > 1 ? '해제' : '지우기';
      b.addEventListener('click', () => delRivals(x.ids, `${x.text}\n${x.ids.length > 1 ? '이 라이벌을 해제할까요?' : '이 신청을 지울까요?'}`));
      row.appendChild(b); box.appendChild(row);
    });
    $('admRivalAll').disabled = !rows.length;
    AD._more(box, 6);
  }
  async function delRivals(ids, ask) {
    const err = $('admRivalErr');
    if (!window.confirm(ask)) return;
    try {
      const b = store().batch();
      ids.forEach((id) => b.delete(store().collection('game2048_rivals').doc(id)));
      await b.commit();
      ok(err, ids.length > 2 ? `라이벌을 모두 초기화했어요 (${ids.length}명).` : '지웠어요. 친구들 화면에도 바로 반영돼요.');
      loadRivals();
    } catch (e) { fail(err, e, '지우지'); }
  }

  // ───────── 지난 시즌 1위 ─────────
  let prevB = null;
  async function loadPrevBoard() {
    const err = $('admPrevErr');
    try { prevB = window.AppDuel ? await window.AppDuel.prevBoards() : null; } catch (e) { prevB = null; fail(err, e, '지난 시즌 기록을 불러오지'); }
    drawPrevBoard();
  }
  function drawPrevBoard() {
    const box = $('admPrevList'), sel = $('admPrevPick'); box.textContent = ''; sel.textContent = '';
    $('admPrevSave').disabled = !prevB;
    if (!prevB) { box.textContent = '지난 시즌 기록이 없어요.'; return; }
    const mon = Number(prevB.k.split('-')[1]);
    const line = (title, arr) => {
      const row = document.createElement('div'); row.className = 'admpn';
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.textContent = title;
      const sm = document.createElement('small');
      sm.textContent = arr.length ? arr.slice(0, 3).map((p, i) => `${i + 1}. ${nameOf(p.uid)} ${p.r}점 (${p.w}승 ${p.l}패 ${p.d}무)`).join(' · ') : '3판 이상 한 사람이 없어요';
      t.appendChild(h); t.appendChild(sm); row.appendChild(t); box.appendChild(row);
    };
    line(`${mon}월 자동 계산 (남은 대결까지)`, prevB.fin);
    line(`${mon}월 시즌 끝 시각 기준 (1일 오전 6시)`, prevB.cut);
    const opt = (v, txt) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; sel.appendChild(o); };
    opt('', `자동 계산대로${prevB.fin[0] ? ` (${nameOf(prevB.fin[0].uid)})` : ''}`);
    const seen = new Set();
    prevB.cut.concat(prevB.fin).forEach((p) => { if (seen.has(p.uid)) return; seen.add(p.uid); opt(p.uid, nameOf(p.uid)); });
    users.forEach((u) => { if (!seen.has(u.uid) && u.uid) { seen.add(u.uid); opt(u.uid, `${u.nickname || '친구'} (3판 미만)`); } });
    sel.value = prevB.fix ? prevB.fix.uid : '';
  }
  async function savePrev() {
    const err = $('admPrevErr'); err.className = 'form-err'; err.textContent = '';
    if (!prevB) return;
    const uid = $('admPrevPick').value, mon = Number(prevB.k.split('-')[1]);
    const p = prevB.cut.find((x) => x.uid === uid) || prevB.fin.find((x) => x.uid === uid);
    if (!window.confirm(uid ? `지난 ${mon}월 시즌 1위를 '${nameOf(uid)}'(으)로 정할까요?` : `지난 ${mon}월 시즌 1위를 자동 계산대로 되돌릴까요?`)) return;
    try {
      await store().collection('game2048_config').doc('duelPrev').set({ k: prevB.k, uid, r: p ? p.r : 0, by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() });
      if (window.AppDuel) window.AppDuel.forgetPrev();
      ok(err, uid ? `저장했어요. 듀얼 화면에 '${nameOf(uid)}'(으)로 보여요.` : '자동 계산으로 되돌렸어요.');
      loadPrevBoard();
    } catch (e) { fail(err, e, '저장하지'); }
  }

  // ───────── 지난 결투 시즌 1~3등 (몬스터 결투장, 12/19) ─────────
  // 자동 순위는 arena.js(prevAuto)와 같아요. 저장 = game2048_config/arenaPrev { k, top: [1등, 2등, 3등] ('' = 자동), old: 그 전 시즌에 정한 { k, top }, by, at } (규칙 변경 없음)
  let arPv = null;
  async function loadArPrev() {
    const err = $('admArPrevErr'); err.className = 'form-err'; err.textContent = '';
    try { arPv = window.AppArena && window.AppArena.loadPrize ? await window.AppArena.loadPrize(true) : null; } catch (e) { arPv = null; fail(err, e, '지난 결투 시즌을 불러오지'); }
    drawArPrev();
  }
  function drawArPrev() {
    const box = $('admArPrevList'); box.textContent = '';
    $('admArPrevSave').disabled = !arPv;
    if (!arPv) { box.textContent = '지난 결투 시즌 기록을 불러오지 못했어요.'; return; }
    const AR = window.AppArena, name = AR.seasonName(arPv.k), min = AR.minOf(arPv.k);
    [1, 2, 3].forEach((i) => { $('admArPrevL' + i).textContent = `${['🥇', '🥈', '🥉'][i - 1]} ${i}등 (${AR.prizeText(i)})`; });
    const row = document.createElement('div'); row.className = 'admpn';
    const t = document.createElement('span'); t.className = 'admpn__t';
    const h = document.createElement('b'); h.textContent = `${name} 자동 순위 (${min}판 이상)`;
    const sm = document.createElement('small');
    sm.textContent = arPv.auto.length ? arPv.auto.slice(0, 5).map((p, i) => `${i + 1}. ${nameOf(p.uid)} ${p.r}점 (${p.w}승 ${p.l}패 · ${p.n}판)`).join(' · ') : `${min}판 이상 결투한 사람이 없어요`;
    t.appendChild(h); t.appendChild(sm); row.appendChild(t); box.appendChild(row);
    const now = document.createElement('small'); now.className = 'admhint';
    now.textContent = `참가 ${arPv.join.length}명 (${AR.prizeText(0)}씩) · 순위 보상: ` + (arPv.top.length ? arPv.top.map((u, i) => `${i + 1}등 ${nameOf(u)}`).join(' · ') : '없음') + (arPv.fix ? ' (관리자가 정함)' : '');
    box.appendChild(now);
    [1, 2, 3].forEach((i) => {
      const sel = $('admArPrev' + i); sel.textContent = '';
      const opt = (v, txt) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; sel.appendChild(o); };
      opt('', '자동');
      const seen = new Set();
      arPv.auto.forEach((p) => { seen.add(p.uid); opt(p.uid, `${nameOf(p.uid)} (${p.r}점)`); });
      users.forEach((u) => { if (u.uid && !seen.has(u.uid)) { seen.add(u.uid); opt(u.uid, `${u.nickname || '친구'} (${min}판 미만)`); } });
      sel.value = (arPv.fix && arPv.fix[i - 1]) || '';
    });
  }
  async function saveArPrev() {
    const err = $('admArPrevErr'); err.className = 'form-err'; err.textContent = '';
    if (!arPv) return;
    const top = [1, 2, 3].map((i) => $('admArPrev' + i).value);
    if (top.filter(Boolean).length !== new Set(top.filter(Boolean)).size) { err.textContent = '같은 사람을 두 칸에 넣을 수 없어요.'; return; }
    const show = window.AppArena.prevTop(arPv.auto, top), name = window.AppArena.seasonName(arPv.k);
    if (!window.confirm(`${name} 결투 시즌 보상을 이렇게 할까요?\n` + (show.length ? show.map((u, i) => `${i + 1}등 ${nameOf(u)}`).join('\n') : '없음'))) return;
    try {
      const ref = store().collection('game2048_config').doc('arenaPrev'), s = await ref.get(), d = s.exists ? s.data() : null;
      const old = d && d.k !== arPv.k ? { k: String(d.k || ''), top: d.top || [] } : (d && d.old) || null;   // 그 전 시즌도 아직 받을 수 있어서 정한 것을 남겨 둬요
      await ref.set({ k: arPv.k, top, old, by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() });
      ok(err, top.some(Boolean) ? '저장했어요. 친구 앱은 다음에 열 때 바뀌어요.' : '자동 순위로 되돌렸어요.');
      loadArPrev();
    } catch (e) { fail(err, e, '저장하지'); }
  }

  // ───────── 연결 ─────────
  fillTitles();
  $('admGiftGo').addEventListener('click', makeGift);
  $('admGiftOpen').addEventListener('click', () => { $('admGiftForm').hidden = false; $('admGiftOpen').hidden = true; });
  $('admGiftItem').addEventListener('change', drawEggN);
  $('admGiftClose').addEventListener('click', () => { $('admGiftForm').hidden = true; $('admGiftOpen').hidden = false; $('admGiftErr').textContent = ''; });
  $('admDuelReload').addEventListener('click', () => loadDuels());
  $('admPrevReload').addEventListener('click', () => loadPrevBoard());
  $('admPrevSave').addEventListener('click', savePrev);
  $('admArPrevReload').addEventListener('click', () => loadArPrev());
  $('admArPrevSave').addEventListener('click', saveArPrev);
  $('admBoardReload').addEventListener('click', () => loadBoard());
  $('admRivalReload').addEventListener('click', () => loadRivals());
  $('admRivalAll').addEventListener('click', () => delRivals(rivals.map((x) => x.uid), `라이벌 ${rivals.length}건(사이·신청)을 전부 초기화할까요?\n라이벌전 승수·칭호·조커는 그대로예요.`));
  window.addEventListener('screenchange', async (e) => {
    if (e.detail !== 'admin' || !AD.isAdmin()) return;
    await loadUsers();
    loadGifts(); loadDuels(); loadPrevBoard(); loadBoard(); loadRivals(); loadArPrev();
  });
})();
