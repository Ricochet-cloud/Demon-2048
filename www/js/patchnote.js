// 업데이트 소식 팝업 — 알리고 싶을 때만 events/patchnote.json 을 고쳐서 push 하면, 다음에 홈에 들어온 사람에게 딱 한 번 떠요
// - "on": true 이고 "id" 가 지난번과 다르면 떠요. 보고 나서 확인을 누르면 그 id 는 이 기기에서 다시 안 떠요
// - "on": false 이거나 파일이 없으면 아무것도 안 떠요 (평소에는 이 상태)
// - 이벤트·공지처럼 웹(GitHub Pages)의 최신 파일을 먼저 읽어서, 앱을 다시 깔지 않아도 바로 보여요
// - 3단계: 관리자 화면(admin.js)에서 쓴 소식은 Firestore game2048_notes 에 저장돼요. 게시(on: true)된 것 중 가장 최근 것이 있으면 파일보다 먼저 보여줘요
//   문서 { title, items[], on, at(ms), rev, by } · 팝업 id = 문서 id (다시 띄우기를 하면 rev 가 올라서 '문서id~rev')
//   실시간으로 보고 있어서 게시하면 홈에 있는 사람에게 바로 떠요
(() => {
  'use strict';

  const REMOTE = 'https://ricochet-cloud.github.io/Demon-2048/events/';
  const LOCAL = './events/';
  const SEEN = 'game2048.noteSeen', LAST = 'game2048.noteLast', CACHE = 'game2048.patchnote.v1';
  const $ = (id) => document.getElementById(id);

  let note = null, loadedAt = 0, loading = null, open = false;
  let live = null, liveGot = false, watching = false;   // Firestore 에서 받은 가장 최근 게시 소식 (없으면 null)

  const norm = (j) => {
    if (!j || j.on !== true || typeof j.id !== 'string' || !j.id.trim() || !Array.isArray(j.items)) return null;
    const items = j.items.map((x) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, 140)).filter(Boolean).slice(0, 10);
    if (!items.length) return null;
    return { id: j.id.trim().slice(0, 40), title: String(j.title || '업데이트 소식').trim().slice(0, 30), items };
  };
  const get = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 무시 */ } };

  async function fetchFrom(base) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), 6000);
    try {
      const r = await fetch(base + 'patchnote.json?t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }

  async function load() {
    if (loading) return loading;
    if (loadedAt && Date.now() - loadedAt < 5 * 60e3) return pick();   // 5분 안에는 다시 읽지 않아요
    loading = (async () => {
      let got = null;
      try { got = await fetchFrom(REMOTE); } catch (e) { /* 웹 파일을 못 읽으면 앱 안 파일을 써요 */ }
      if (!got) { try { got = await fetchFrom(LOCAL); } catch (e) { /* 저장해 둔 것을 써요 */ } }
      if (got) put(CACHE, JSON.stringify(got));
      else { try { got = JSON.parse(get(CACHE) || 'null'); } catch (e) { got = null; } }
      note = norm(got);
      loadedAt = Date.now();
      return pick();
    })();
    try { return await loading; } finally { loading = null; }
  }

  const pick = () => live || note;   // 관리자 화면에서 게시한 소식이 있으면 그게 먼저예요

  // 관리자 화면에서 게시한 소식을 실시간으로 봐요 (게시된 것만 읽을 수 있어요 · 규칙)
  const fromDoc = (id, d) => norm({ on: true, id: id + (d.rev ? '~' + d.rev : ''), title: d.title, items: d.items });
  function watch() {
    const A = window.AppAuth;
    if (!A || !A.enabled || !window.firebase || !firebase.firestore) return;
    let db;
    try { db = firebase.firestore(); try { db.settings({ experimentalAutoDetectLongPolling: true }); } catch (e) { /* 이미 설정됨 */ } }
    catch (e) { return; }
    watching = true;
    setTimeout(() => { if (!liveGot) { liveGot = true; check(); } }, 6000);   // 6초 안에 못 받으면 파일 소식으로
    db.collection('game2048_notes').where('on', '==', true).onSnapshot((qs) => {
      let top = null;
      qs.forEach((d) => { const x = d.data(); if (!top || (x.at || 0) > (top.x.at || 0)) top = { id: d.id, x }; });
      const n = top ? fromDoc(top.id, top.x) : null;
      const changed = !liveGot || (n && n.id) !== (live && live.id);
      live = n; liveGot = true;
      if (changed) setTimeout(check, 300);
    }, (e) => { console.warn('업데이트 소식 읽기 실패', e); if (!liveGot) { liveGot = true; check(); } });
  }

  function show(n, remember) {
    const box = $('noteModal'); if (!box) return;
    $('noteTitle').textContent = n.title;
    const ul = $('noteList'); ul.textContent = '';
    n.items.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    box.classList.add('show'); open = true;
    if (remember) put(LAST, JSON.stringify(n));
    box.dataset.id = remember ? n.id : '';
  }
  function close() {
    const box = $('noteModal'); if (!box || !open) return;
    box.classList.remove('show'); open = false;
    if (box.dataset.id) put(SEEN, box.dataset.id);   // 확인을 눌러야 "봤다"고 기억해요
  }

  const onHome = () => { const h = location.hash.slice(1); return h === '' || h === 'home'; };
  async function check() {
    if (open || !onHome()) return;
    if (watching && !liveGot) return;   // 관리자 소식을 받은 다음에 정해요 (파일 소식이 먼저 떴다가 또 뜨지 않게)
    const n = await load();
    if (!n || get(SEEN) === n.id || open || !onHome()) return;
    show(n, true);
  }

  // 설정에서 지난 소식 다시 보기
  function again() {
    let n = null; try { n = JSON.parse(get(LAST) || 'null'); } catch (e) { n = null; }
    show(n && n.items ? n : { title: '업데이트 소식', items: ['아직 지난 소식이 없어요.'] }, false);
  }

  if ($('noteOk')) {
    $('noteOk').addEventListener('click', close);
    $('noteModal').addEventListener('click', (e) => { if (e.target === $('noteModal')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }
  if ($('noteAgain')) $('noteAgain').addEventListener('click', again);
  window.addEventListener('screenchange', (e) => { if (e.detail === 'home') setTimeout(check, 700); });
  setTimeout(check, 1500);

  watch();
  window.AppPatchNote = { load, check, show, close, norm, get live() { return live; }, get file() { return note; }, get liveGot() { return liveGot; } };
})();
