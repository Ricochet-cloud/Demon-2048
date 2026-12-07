// 관리자 화면: 알림 보내기 (관리자 화면 #admin 의 '알림 보내기' 카드 + 업데이트 소식 '게시할 때 알림도 보내기')
// - game2048_sends/{id} 에 { title(40자), body(120자), go('#화면'), to(['*'] 또는 uid 목록), test, src('admin'|'note'), by, at } 를 만들면
//   서버 함수 g2048AdminPush 가 알림 켠 친구에게 푸시를 보내고, 결과 { st, n, ok, fail, got, err } 를 같은 문서에 적어요
// - 친구가 설정에서 '소식·공지 알림'(game2048_push 의 an)을 끄면 안 가요. '나에게 시험'은 스위치와 상관없이 가요
// - 🔔 표시: game2048_push 를 관리자가 읽어서 지금 알림을 받을 수 있는 친구를 보여줘요
// - 보낸 알림 기록은 줄마다 '지우기', 머리의 '정리'로 7일 지난 기록을 한꺼번에 지워요 (규칙: 관리자만 delete). 이미 간 알림은 그대로예요
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const AD = window.AppAdmin, A = window.AppAuth;
  if (!AD || !$('admSend')) return;
  const store = () => AD._store();
  const C = () => window.AppCloud;
  const COL = 'game2048_sends', TITLE = 40, BODY = 120, PICK_MAX = 100;
  const OLD_DAYS = 7;                  // '정리'로 지우는 기준 (며칠 지난 기록)
  const p2 = (n) => String(n).padStart(2, '0');
  const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const ago = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : 0);
  const GO_NAME = () => { const o = {}; Array.from($('admSdGo').options).forEach((x) => { o[x.value] = x.textContent; }); return o; };

  let users = [], push = {}, mode = 'all', picked = new Set(), sends = [], unsub = null, wantId = '';
  const nameOf = (uid) => { const u = users.find((x) => x.uid === uid); return (u && u.nickname) || (A.user && uid === A.user.uid ? '나' : '친구'); };
  // 알림을 받을 수 있는지: 기기 주소가 있고 소식 알림을 안 껐어요
  const canGet = (uid) => { const d = push[uid]; return !!(d && Array.isArray(d.tk) && d.tk.length && d.an !== false); };

  async function loadUsers() {
    try { if (C() && C().enabled) users = await C().loadAll(true); } catch (e) { users = []; }
    try {
      const qs = await store().collection('game2048_push').get();
      push = {}; qs.forEach((d) => { push[d.id] = d.data(); });
    } catch (e) { push = {}; }   // 규칙을 아직 안 바꿨으면 🔔 표시만 없어요
    drawPick(); drawReach(); drawList();
  }

  function drawReach() {
    const n = users.filter((u) => canGet(u.uid)).length;
    $('admSdReach').textContent = Object.keys(push).length ? `🔔 받을 수 있는 친구 ${n}명 / ${users.length}명` : '';
  }

  function drawPick() {
    const box = $('admSdPick');
    box.hidden = mode !== 'pick';
    document.querySelectorAll('#admSdTo [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === mode));
    if (mode !== 'pick') return;
    box.textContent = '';
    const known = Object.keys(push).length > 0;
    const list = users.slice().sort((a, b) => (canGet(b.uid) - canGet(a.uid)) || String(a.nickname || '').localeCompare(String(b.nickname || ''), 'ko'));
    list.forEach((u) => {
      const b = document.createElement('button'); b.type = 'button';
      const ok = canGet(u.uid);
      b.className = (picked.has(u.uid) ? 'on' : '') + (known && !ok ? ' off' : '');
      b.textContent = (known && ok ? '🔔 ' : '') + (u.nickname || '친구');
      b.title = known && !ok ? '알림을 안 켰거나 소식 알림을 껐어요' : '';
      b.addEventListener('click', () => {
        if (picked.has(u.uid)) picked.delete(u.uid); else if (picked.size < PICK_MAX) picked.add(u.uid);
        drawPick(); drawForm();
      });
      box.appendChild(b);
    });
    const sm = document.createElement('small');
    sm.textContent = !users.length ? '친구 목록을 불러오는 중이에요.' : `${picked.size}명 골랐어요` + (known ? ' · 흐린 이름은 지금 알림을 못 받아요' : '');
    box.appendChild(sm);
  }

  function drawForm() {
    const t = $('admSdTitle').value, b = $('admSdBody').value;
    $('admSdTitleLen').textContent = `${t.length}/${TITLE}`;
    $('admSdBodyLen').textContent = `${b.length}/${BODY}`;
    $('admSdPvT').textContent = clean(t, TITLE) || '제목';
    $('admSdPvB').textContent = clean(b, BODY);
    $('admSdSend').textContent = mode === 'me' ? '나에게 시험 보내기' : mode === 'pick' ? `고른 ${picked.size}명에게 보내기` : '모두에게 보내기';
  }

  // 알림 요청 문서를 만들어요. 성공하면 문서 id, 실패하면 오류를 던져요
  async function send({ title, body, go, to, test, src }) {
    const d = new Date();
    const id = `s${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}${Math.random().toString(36).slice(2, 5)}`;
    await store().collection(COL).doc(id).set({
      title: clean(title, TITLE), body: clean(body, BODY), go: /^#[a-z]{2,12}$/.test(go || '') ? go : '',
      to, test: !!test, src: src === 'note' ? 'note' : 'admin', by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp()
    });
    wantId = id;
    watch();
    return id;
  }
  const failMsg = (e) => /permission|insufficient/i.test(String(e && e.message)) ? '보내지 못했어요. Firestore 규칙(알림 보내기 블록)을 확인해 주세요.' : '보내지 못했어요. 인터넷 연결을 확인해 주세요.';

  async function sendForm() {
    const err = $('admSdErr'); err.className = 'form-err'; err.textContent = '';
    const title = clean($('admSdTitle').value, TITLE), body = clean($('admSdBody').value, BODY), go = $('admSdGo').value;
    if (!title) { err.textContent = '제목을 써 주세요.'; return; }
    let to, who;
    if (mode === 'me') { to = [A.user.uid]; who = '나에게만 시험으로'; }
    else if (mode === 'pick') {
      if (!picked.size) { err.textContent = '받을 친구를 골라 주세요.'; return; }
      to = Array.from(picked); who = `${to.slice(0, 3).map(nameOf).join(', ')}${to.length > 3 ? ` 외 ${to.length - 3}명` : ''}에게`;
    } else { to = ['*']; who = '알림 켠 모두에게'; }
    if (mode !== 'me' && !window.confirm(`${who} 알림을 보낼까요?\n\n${title}\n${body}\n\n보낸 알림은 되돌릴 수 없어요.`)) return;
    $('admSdSend').disabled = true;
    try {
      await send({ title, body, go, to, test: mode === 'me', src: 'admin' });
      err.className = 'form-err form-ok';
      err.textContent = mode === 'me' ? '시험 알림을 보냈어요. 이 폰에 곧 떠요 (앱을 보고 있으면 아래 안내로 떠요).' : '보냈어요. 아래 \'보낸 알림\'에 받은 사람이 곧 나와요.';
      if (mode !== 'me') { $('admSdTitle').value = ''; $('admSdBody').value = ''; picked.clear(); drawPick(); drawForm(); }
    } catch (e) { console.warn('알림 보내기 실패', e); err.textContent = failMsg(e); }
    finally { $('admSdSend').disabled = false; }
  }

  // 보낸 알림 목록: 최근 20개(앞의 3개만 펼쳐 둠)를 실시간으로 봐요 (서버 함수가 결과를 적으면 바로 바뀌어요)
  function watch() {
    if (unsub || !AD.isAdmin()) return;
    try {
      unsub = store().collection(COL).orderBy('at', 'desc').limit(20).onSnapshot((qs) => {
        sends = qs.docs.map((d) => Object.assign({ id: d.id }, d.data()));
        drawList();
      }, (e) => { console.warn('보낸 알림 읽기 실패', e); unsub = null; });
    } catch (e) { console.warn(e); }
  }
  function drawList() {
    const box = $('admSdList'); box.textContent = '';
    const goName = GO_NAME();
    sends.forEach((s) => {
      const row = document.createElement('div'); row.className = 'admpn admsdres' + (s.id === wantId ? ' on' : '');
      const t = document.createElement('span'); t.className = 'admpn__t';
      const h = document.createElement('b'); h.textContent = s.title || '(제목 없음)';
      const to = Array.isArray(s.to) ? s.to : [];
      const target = s.test ? '나에게 시험' : to.includes('*') ? '전원' : to.length <= 2 ? to.map(nameOf).join(', ') : `${nameOf(to[0])} 외 ${to.length - 1}명`;
      const parts = [ms(s.at) ? ago(ms(s.at)) : '보내는 중', target, s.src === 'note' ? '소식 게시' : '', s.go ? `→ ${goName[s.go] || s.go}` : ''].filter(Boolean);
      let res = '';
      if (s.st === 'ok') {
        const got = Array.isArray(s.got) ? s.got : [];
        res = `${s.n || 0}명 받음${got.length && got.length <= 6 ? ` (${got.map(nameOf).join(', ')})` : ''}${s.fail ? ` · 실패 기기 ${s.fail}` : ''}`;
        if (!s.test && !to.includes('*')) { const miss = to.filter((u) => !got.includes(u)); if (miss.length) res += ` · 못 받음: ${miss.map(nameOf).join(', ')}`; }
      } else if (s.st === 'x') res = `안 보냄: ${s.err || ''}`;
      else res = ms(s.at) && Date.now() - ms(s.at) > 3 * 60e3 ? '결과가 없어요 (서버 함수 배포를 확인해 주세요)' : '보내는 중…';
      const sm = document.createElement('small'); sm.textContent = parts.join(' · ');
      const r = document.createElement('small'); r.textContent = res;
      t.appendChild(h); t.appendChild(sm); t.appendChild(r);
      const st = document.createElement('span');
      st.className = 'admpill admpill--sm admpill--' + (s.st === 'ok' ? 'live' : s.st === 'x' ? 'off' : 'planned');
      st.textContent = s.st === 'ok' ? '보냄' : s.st === 'x' ? '안 보냄' : '보내는 중';
      const side = document.createElement('span'); side.className = 'admsdside';
      side.appendChild(st);
      // 서버 함수가 아직 결과를 안 적은 기록은 못 지워요 (지우면 함수가 결과를 적다가 꼬여요)
      if (s.st || !ms(s.at) || Date.now() - ms(s.at) > 3 * 60e3) {
        const x = document.createElement('button'); x.type = 'button'; x.className = 'admtag'; x.textContent = '지우기';
        x.addEventListener('click', () => delOne(s, x));
        side.appendChild(x);
      }
      row.appendChild(t); row.appendChild(side);
      box.appendChild(row);
    });
    AD._more(box, 3);
  }

  // ───────── 기록 지우기 ─────────
  // 기록만 지워요. 이미 친구 폰에 간 알림은 그대로예요
  const listMsg = (txt, good) => { const e = $('admSdListErr'); e.className = 'form-err' + (good ? ' form-ok' : ''); e.textContent = txt; };
  const delFail = (e) => /permission|insufficient/i.test(String(e && e.message)) ? '지우지 못했어요. Firestore 규칙(알림 보내기 블록의 delete)을 확인해 주세요.' : '지우지 못했어요. 인터넷 연결을 확인해 주세요.';
  async function delOne(s, btn) {
    if (!window.confirm(`이 알림 기록을 지울까요?\n“${s.title || '(제목 없음)'}”\n\n기록만 지워요. 이미 간 알림은 그대로예요.`)) return;
    btn.disabled = true;
    try { await store().collection(COL).doc(s.id).delete(); listMsg('기록을 지웠어요.', true); }
    catch (e) { console.warn('알림 기록 지우기 실패', e); listMsg(delFail(e)); btn.disabled = false; }
  }
  async function delOld() {
    const btn = $('admSdClean'); btn.disabled = true; listMsg('');
    try {
      const cut = firebase.firestore.Timestamp.fromMillis(Date.now() - OLD_DAYS * 864e5);
      const qs = await store().collection(COL).where('at', '<', cut).get();
      if (!qs.size) { listMsg(`${OLD_DAYS}일 지난 기록이 없어요.`, true); return; }
      if (!window.confirm(`${OLD_DAYS}일 지난 알림 기록 ${qs.size}개를 지울까요?\n\n기록만 지워요. 이미 간 알림은 그대로예요.`)) return;
      const docs = qs.docs;
      for (let i = 0; i < docs.length; i += 400) {   // 한 번에 500개까지라 나눠서 지워요
        const b = store().batch();
        docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
        await b.commit();
      }
      listMsg(`${docs.length}개를 지웠어요.`, true);
    } catch (e) { console.warn('오래된 알림 기록 정리 실패', e); listMsg(delFail(e)); }
    finally { btn.disabled = false; }
  }

  // 업데이트 소식 게시 → 알림도 (admin.js 가 게시에 성공하면 불러요)
  async function noteAlert(note) {
    if (!$('admPnPush') || !$('admPnPush').checked) return '';
    const body = (note.items || []).join(' · ');
    try {
      await send({ title: `📢 ${note.title}`, body: body.length > BODY ? body.slice(0, BODY - 1) + '…' : body, go: '#home', to: ['*'], test: false, src: 'note' });
      return ' 알림도 보냈어요.';
    } catch (e) { console.warn('소식 알림 실패', e); return ' (알림은 보내지 못했어요)'; }
  }

  // ───────── 연결 ─────────
  $('admSdTo').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; mode = b.dataset.v; drawPick(); drawForm(); });
  $('admSdTitle').addEventListener('input', drawForm);
  $('admSdBody').addEventListener('input', drawForm);
  $('admSdSend').addEventListener('click', sendForm);
  $('admSdClean').addEventListener('click', delOld);
  $('admSdOpen').addEventListener('click', () => { $('admSdForm').hidden = false; $('admSdOpen').hidden = true; $('admSdTitle').focus(); });
  $('admSdClose').addEventListener('click', () => { $('admSdForm').hidden = true; $('admSdOpen').hidden = false; $('admSdErr').textContent = ''; });
  window.addEventListener('screenchange', (e) => {
    if (e.detail !== 'admin' || !AD.isAdmin()) return;
    watch(); loadUsers(); drawPick(); drawForm();
  });
  drawPick(); drawForm();

  window.AppAdminPush = { send, noteAlert };
})();
