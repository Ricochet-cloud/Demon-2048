// 업데이트 소식 팝업 — 알리고 싶을 때만 events/patchnote.json 을 고쳐서 push 하면, 다음에 홈에 들어온 사람에게 딱 한 번 떠요
// - "on": true 이고 "id" 가 지난번과 다르면 떠요. 보고 나서 확인을 누르면 그 id 는 이 기기에서 다시 안 떠요
// - "on": false 이거나 파일이 없으면 아무것도 안 떠요 (평소에는 이 상태)
// - 이벤트·공지처럼 웹(GitHub Pages)의 최신 파일을 먼저 읽어서, 앱을 다시 깔지 않아도 바로 보여요
(() => {
  'use strict';

  const REMOTE = 'https://ricochet-cloud.github.io/Demon-2048/events/';
  const LOCAL = './events/';
  const SEEN = 'game2048.noteSeen', LAST = 'game2048.noteLast', CACHE = 'game2048.patchnote.v1';
  const $ = (id) => document.getElementById(id);

  let note = null, loadedAt = 0, loading = null, open = false;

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
    if (loadedAt && Date.now() - loadedAt < 5 * 60e3) return note;   // 5분 안에는 다시 읽지 않아요
    loading = (async () => {
      let got = null;
      try { got = await fetchFrom(REMOTE); } catch (e) { /* 웹 파일을 못 읽으면 앱 안 파일을 써요 */ }
      if (!got) { try { got = await fetchFrom(LOCAL); } catch (e) { /* 저장해 둔 것을 써요 */ } }
      if (got) put(CACHE, JSON.stringify(got));
      else { try { got = JSON.parse(get(CACHE) || 'null'); } catch (e) { got = null; } }
      note = norm(got);
      loadedAt = Date.now();
      return note;
    })();
    try { return await loading; } finally { loading = null; }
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

  window.AppPatchNote = { load, check, show, close };
})();
