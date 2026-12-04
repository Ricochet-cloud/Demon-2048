// 관리자 화면 + 점검 모드
// - 관리자: 아래 ADMINS 의 uid 로 로그인한 사람만. Firestore 규칙의 isAdmin() 과 같은 uid 여야 해요 (규칙이 진짜 문지기, 여기는 버튼을 보여줄지만 정해요)
// - 설정 문서: game2048_config/{이름}. 누구나 읽고 관리자만 써요. 지금은 maint(점검) 하나, 다음 단계(공지·기능 스위치)도 같은 컬렉션에 문서를 하나씩 더해요
// - maint: { on: 지금 점검 중, msg: 안내 글, start: 예약 시작 시각(ms, 0 = 없음), end: 끝날 예정 시각(ms, 0 = 안 정함), by, at }
//   점검 중 = (on 이거나 start 가 지났고) 그리고 end 가 아직 안 지났을 때. 규칙의 maintActive() 와 같은 계산이에요
//   예약 시작 10분 전부터 화면 맨 위에 '곧 점검' 띠가 뜨고, end 가 지나면 문서를 안 고쳐도 저절로 풀려요
// - 점검 중이면 게임 중이어도 바로 '정기 점검 중' 화면으로 덮어요. 관리자는 맨 위 작은 띠만 보고 그대로 들어가요 (직접 시험해 보려고)
// - 동작 줄이기(AppMotion.reduce)면 간판이 흔들리지 않고 조용히 나타나요
// - 2단계: notice(홈 공지 띠 한 줄, 기간 지정)와 flags(기능 스위치: 연말 꾸미기·커피바·듀얼·토너먼트, 없으면 켜짐)
//   notice: { on, text(120자), start·end('YYYY-MM-DD', 아침 6시 기준 하루, 빈칸 = 제한 없음), by, at } → notice.js 가 events/notices.json 공지 앞에 붙여요
//   flags: { xmas, cafe, duel, tourney: bool, by, at } → 끄면 모두의 화면에서 메뉴·입구가 숨어요 (app.js · xmas.js 가 AppAdmin.flag() 로 봐요)
(() => {
  'use strict';

  const ADMINS = ['DCRHAeMPIXUYoZBuJHuGqUUTn0b2'];
  const COL = 'game2048_config';
  const SOON_MS = 10 * 60e3;          // 예약 점검 안내 띠를 띄우는 시간 (시작 10분 전부터)
  const MSG_MAX = 100;                // 안내 글 글자 수 (규칙과 같아요)
  const CACHE = 'game2048.maint.v1';  // 마지막으로 받은 점검 문서 (앱을 열자마자 바로 보여주려고)
  const NOTICE_MAX = 120;            // 홈 공지 띠 글자 수 (notice.js 와 같아요)
  const CACHE_NOTICE = 'game2048.cfgNotice.v1', CACHE_FLAGS = 'game2048.cfgFlags.v1';
  const DEF_MSG = '더 재미있는 게임을 위해 잠깐 점검하고 있어요. 조금만 기다려 주세요!';

  const A = window.AppAuth;
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const isAdmin = () => !!(A && A.enabled && A.user && ADMINS.includes(A.user.uid));
  const calm = () => !!(window.AppMotion && window.AppMotion.reduce());

  let maint = readCache(), got = false, preview = false, sig = '';

  function readCache() { try { return JSON.parse(localStorage.getItem(CACHE) || '{}') || {}; } catch (e) { return {}; } }
  function writeCache(m) { try { localStorage.setItem(CACHE, JSON.stringify(m)); } catch (e) { /* 저장 못 해도 괜찮아요 */ } }
  const num = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0);
  function clean(d) {
    d = d || {};
    return { on: d.on === true, msg: typeof d.msg === 'string' ? d.msg.slice(0, MSG_MAX) : '', start: num(d.start), end: num(d.end) };
  }

  // 지금 점검 단계: off(없음) · planned(예약만 됨) · soon(10분 안에 시작) · on(점검 중)
  function phase(m, now) {
    now = now == null ? Date.now() : now;
    if (m.end && now >= m.end) return 'off';
    if (m.on || (m.start && now >= m.start)) return 'on';
    if (m.start && now >= m.start - SOON_MS) return 'soon';
    return m.start ? 'planned' : 'off';
  }

  // ───────── 시간 글자 ─────────
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const p2 = (n) => String(n).padStart(2, '0');
  function clock(t) {
    const d = new Date(t), h = d.getHours();
    return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${p2(d.getMinutes())}`;
  }
  function when(t) {
    const d = new Date(t), now = new Date();
    const day = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
    const tmr = new Date(now.getTime() + 864e5);
    const head = day(d) === day(now) ? '오늘' : day(d) === day(tmr) ? '내일' : `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
    return `${head} ${clock(t)}`;
  }
  function left(ms) {
    ms = Math.max(0, ms);
    const m = Math.ceil(ms / 60e3);
    if (ms < 60e3) return `${Math.ceil(ms / 1e3)}초`;
    if (m < 60) return `${m}분`;
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h}시간 ${r}분` : `${h}시간`;
  }
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1e3)); return `${Math.floor(s / 60)}:${p2(s % 60)}`; };

  // ───────── 점검 화면 · 안내 띠 ─────────
  const scr = document.createElement('div');
  scr.className = 'mt';
  scr.id = 'maintScreen';
  scr.hidden = true;
  scr.setAttribute('role', 'alertdialog');
  scr.setAttribute('aria-modal', 'true');
  scr.setAttribute('aria-labelledby', 'mtTitle');
  scr.innerHTML = `
    <div class="mt__box">
      <div class="mt__sign" aria-hidden="true"><i class="mt__nail"></i><i class="mt__str"></i><div class="mt__board"><b>CLOSED</b><span>잠시 준비 중</span></div></div>
      <h2 class="mt__title" id="mtTitle">정기 점검 중</h2>
      <p class="mt__msg" id="mtMsg"></p>
      <div class="mt__time" id="mtTime"><span>끝나는 시간</span><b id="mtEnd"></b><small id="mtLeft"></small></div>
      <p class="mt__foot" id="mtFoot">점검이 끝나면 이 화면이 저절로 사라져요. 앱을 닫지 않아도 돼요.</p>
      <button class="btn btn--sub mt__close" id="mtClose" type="button" hidden>미리보기 닫기</button>
    </div>`;
  const bar = document.createElement('button');
  bar.className = 'mtbar';
  bar.type = 'button';
  bar.hidden = true;
  bar.innerHTML = '<i class="mtbar__ic" aria-hidden="true"></i><span id="mtBarText"></span>';
  document.body.appendChild(bar);
  document.body.appendChild(scr);

  // 점검 화면이 떠 있는 동안에는 뒤 화면을 누르거나 키보드로 타일을 밀 수 없어요
  let locked = false;
  function setLock(on) {
    if (on === locked) return;
    locked = on;
    root.classList.toggle('mt-lock', on);
    document.querySelectorAll('body > .screen').forEach((el) => { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
    if (on && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  window.addEventListener('keydown', (e) => { if (locked) { e.stopImmediatePropagation(); if (e.key && e.key.startsWith('Arrow')) e.preventDefault(); } }, true);

  function apply() {
    const now = Date.now(), ph = phase(maint, now), admin = isAdmin();
    const showScr = preview || (ph === 'on' && !admin);
    const barMode = !preview && ph === 'on' && admin ? 'pass' : !preview && ph === 'soon' ? 'soon' : '';

    // 점검 화면
    if (showScr) {
      $('mtMsg').textContent = maint.msg || DEF_MSG;
      $('mtTime').hidden = !maint.end;
      if (maint.end) { $('mtEnd').textContent = when(maint.end); $('mtLeft').textContent = `${left(maint.end - now)} 남았어요`; }
      $('mtClose').hidden = !preview;
      $('mtFoot').hidden = preview;
    }
    if (showScr !== !scr.hidden) {
      scr.hidden = !showScr;
      scr.classList.toggle('mt--calm', calm());
      if (showScr) { scr.classList.remove('mt--in'); void scr.offsetWidth; scr.classList.add('mt--in'); }
    }
    setLock(showScr && !preview);

    // 맨 위 띠: 곧 점검(모두) · 점검 중이지만 관리자라 통과(관리자만)
    let text = '';
    if (barMode === 'soon') text = `${clock(maint.start)}부터 점검해요 · ${mmss(maint.start - now)} 남음`;
    if (barMode === 'pass') text = `점검 중 · 관리자라 들어와 있어요${maint.end ? ` (${clock(maint.end)}까지)` : ''}`;
    bar.hidden = !barMode;
    bar.className = 'mtbar' + (barMode ? ' mtbar--' + barMode : '');
    if (barMode) $('mtBarText').textContent = text;
    if (barMode === 'pass') bar.dataset.go = 'admin'; else delete bar.dataset.go;   // 관리자는 띠를 누르면 관리자 화면으로 (app.js 의 data-go)
    root.classList.toggle('has-mtbar', !!barMode);

    // 단계가 바뀌면 관리자 화면도 다시 그려요
    const s = ph + '|' + admin + '|' + JSON.stringify(maint);
    if (s !== sig) { sig = s; drawAdmin(); window.dispatchEvent(new CustomEvent('maint:change', { detail: ph })); }
    else if (adminOpen()) drawStatusTime(now);
  }
  $('mtClose').addEventListener('click', () => { preview = false; apply(); });

  // ───────── 설정 문서 실시간 감시 ─────────
  let db = null, unsub = null;
  function store() {
    if (!db) {
      db = firebase.firestore();
      try { db.settings({ experimentalAutoDetectLongPolling: true }); } catch (e) { /* 이미 설정됨 */ }
    }
    return db;
  }
  const doc = (id) => store().collection(COL).doc(id);
  // 공지 띠(notice)와 기능 스위치(flags)도 같은 방식으로 실시간으로 봐요 (2단계)
  const FLAGS = ['xmas', 'cafe', 'duel', 'tourney'];   // 기능 스위치 이름. 문서에 없으면 켜짐
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  function cleanNotice(d) {
    d = d || {};
    return { on: d.on === true, text: typeof d.text === 'string' ? d.text.replace(/\s+/g, ' ').trim().slice(0, NOTICE_MAX) : '',
      start: DAY_RE.test(d.start || '') ? d.start : '', end: DAY_RE.test(d.end || '') ? d.end : '' };
  }
  function cleanFlags(d) { d = d || {}; const o = {}; FLAGS.forEach((k) => { o[k] = d[k] !== false; }); return o; }
  const readJson = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } };
  let notice = cleanNotice(readJson(CACHE_NOTICE)), flags = cleanFlags(readJson(CACHE_FLAGS));

  const unsubs = {};
  function watchDoc(id, onData) {
    if (unsubs[id] || !A || !A.enabled || !window.firebase || !firebase.firestore) return;
    try {
      unsubs[id] = doc(id).onSnapshot((snap) => onData(snap.exists ? snap.data() : {}),
        (err) => { console.warn(`설정(${id}) 읽기 실패`, err); unsubs[id] = null; setTimeout(watch, 30e3); });
    } catch (e) { console.warn(`설정(${id}) 감시 실패`, e); }
  }
  function watch() {
    watchDoc('maint', (d) => { maint = clean(d); got = true; writeCache(maint); apply(); });
    watchDoc('notice', (d) => {
      notice = cleanNotice(d); writeJson(CACHE_NOTICE, notice);
      window.dispatchEvent(new CustomEvent('config:change', { detail: 'notice' }));
      drawNotice();
    });
    watchDoc('flags', (d) => {
      const nf = cleanFlags(d), changed = JSON.stringify(nf) !== JSON.stringify(flags);
      flags = nf; writeJson(CACHE_FLAGS, flags);
      if (changed) { if (window.AppXmas) window.AppXmas.apply(true); window.dispatchEvent(new CustomEvent('config:change', { detail: 'flags' })); }
      drawFlags();
    });
  }
  maint = clean(maint);
  watch();
  if (A) A.onChange(() => { watch(); apply(); });
  setInterval(apply, 1000);   // 예약 시작·끝 시각이 지나는 순간을 잡고, 남은 시간을 1초마다 고쳐요
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(); });

  // ───────── 관리자 화면 (#admin) ─────────
  const adminOpen = () => location.hash === '#admin' && isAdmin();
  let startMode = 'now', endMode = '60';   // 시작: now | at,  끝: 30 · 60 · 120 (분) · at(직접) · none(안 정함)

  // datetime-local 입력값 <-> 시각(ms)
  const toLocal = (t) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const fromLocal = (v) => { const t = v ? new Date(v).getTime() : NaN; return isFinite(t) ? t : 0; };

  function drawStatusTime(now) {
    const el = $('admLeft');
    if (!el) return;
    const ph = phase(maint, now);
    el.textContent = ph === 'on' && maint.end ? `끝까지 ${left(maint.end - now)}`
      : (ph === 'soon' || ph === 'planned') ? `시작까지 ${left(maint.start - now)}` : '';
  }

  function drawAdmin() {
    const card = $('adminCard');
    if (card) card.hidden = !isAdmin();
    if (!$('admStatus')) return;
    const now = Date.now(), ph = phase(maint, now);
    const LABEL = { off: '정상 운영 중', planned: '점검 예약됨', soon: '곧 점검 시작', on: '점검 중' };
    const st = $('admStatus');
    st.textContent = LABEL[ph];
    st.className = 'admpill admpill--' + ph;
    const rows = [];
    if (ph !== 'off') {
      rows.push(['시작', maint.on ? '바로 시작함' : when(maint.start)]);
      rows.push(['끝', maint.end ? when(maint.end) : '정하지 않음 (직접 끝내기)']);
      rows.push(['안내 글', maint.msg || DEF_MSG]);
    } else rows.push(['', got || !A.enabled ? '친구들 모두 평소처럼 게임할 수 있어요.' : '설정을 불러오는 중이에요.']);
    const box = $('admRows');
    box.textContent = '';
    rows.forEach(([k, v]) => {
      const r = document.createElement('div'); r.className = 'admrow';
      if (k) { const b = document.createElement('span'); b.textContent = k; r.appendChild(b); }
      const t = document.createElement('b'); t.textContent = v; r.appendChild(t);
      box.appendChild(r);
    });
    $('admStop').hidden = ph !== 'on';
    $('admCancel').hidden = !(ph === 'planned' || ph === 'soon');
    $('admGo').textContent = startMode === 'now' ? (ph === 'on' ? '점검 내용 고치기' : '지금 점검 켜기') : (ph === 'planned' || ph === 'soon' ? '예약 바꾸기' : '점검 예약하기');
    drawStatusTime(now);
    if ($('admUid')) $('admUid').textContent = A && A.user ? A.user.uid : '';
  }

  function drawForm() {
    document.querySelectorAll('#admStartChips [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === startMode));
    document.querySelectorAll('#admEndChips [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === endMode));
    $('admStartAt').hidden = startMode !== 'at';
    $('admEndAt').hidden = endMode !== 'at';
    $('admMsgLen').textContent = `${$('admMsg').value.length}/${MSG_MAX}`;
    drawAdmin();
  }

  // 관리자 화면을 열 때마다: 지금 설정을 입력칸에 채워요
  function openAdmin() {
    if (!isAdmin()) return;
    const ph = phase(maint);
    $('admMsg').value = maint.msg && ph !== 'off' ? maint.msg : DEF_MSG;
    startMode = ph === 'planned' || ph === 'soon' ? 'at' : 'now';
    const soon = Math.ceil((Date.now() + 30 * 60e3) / (10 * 60e3)) * 10 * 60e3;   // 기본 예약 시각: 30분 뒤 10분 단위
    $('admStartAt').value = toLocal(startMode === 'at' ? maint.start : soon);
    endMode = ph !== 'off' && maint.end ? 'at' : ph !== 'off' ? 'none' : '60';
    $('admEndAt').value = toLocal(maint.end && ph !== 'off' ? maint.end : (startMode === 'at' ? maint.start || soon : Date.now()) + 60 * 60e3);
    $('admErr').textContent = '';
    drawForm();
    fillNotice();
    drawFlags();
    $('admFlagErr').textContent = '';
  }

  // 설정 문서 하나를 통째로 저장해요 (바꾼 사람·시각을 같이 남겨요). err: 결과를 보여줄 글자 칸
  async function saveDoc(id, data, err, okMsg) {
    err.className = 'form-err'; err.textContent = '';
    document.querySelectorAll('#adminScreen .btn, #adminScreen .switch').forEach((b) => { b.disabled = true; });
    try {
      await doc(id).set(Object.assign({}, data, { by: A.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() }));
      err.className = 'form-err form-ok'; err.textContent = okMsg;
      return true;
    } catch (e) {
      console.warn(`설정(${id}) 저장 실패`, e);
      err.textContent = /permission|insufficient/i.test(String(e && e.message)) ? '저장하지 못했어요. Firestore 규칙(관리자 uid)을 확인해 주세요.' : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.';
      return false;
    } finally {
      document.querySelectorAll('#adminScreen .btn, #adminScreen .switch').forEach((b) => { b.disabled = false; });
    }
  }
  const save = (data, okMsg) => saveDoc('maint', Object.assign({ on: false, msg: '', start: 0, end: 0 }, data), $('admErr'), okMsg);

  // ───────── 홈 공지 띠 (2단계) ─────────
  // 하루는 아침 6시에 바뀌어요 (notice.js · gold.js 와 같아요)
  const dayKey = () => { const x = new Date(Date.now() - 6 * 3600e3); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; };
  const noticeLive = (n) => { const d = dayKey(); return !!(n.on && n.text && (!n.start || d >= n.start) && (!n.end || d <= n.end)); };
  const dayTxt = (k) => { const [y, m, d] = k.split('-').map(Number); return `${m}월 ${d}일 (${WD[new Date(y, m - 1, d).getDay()]})`; };
  function drawNotice() {
    if (!$('admNtState')) return;
    const n = notice, d = dayKey();
    const st = !n.on || !n.text ? ['off', '꺼짐'] : noticeLive(n) ? ['on', '보이는 중'] : n.start && d < n.start ? ['planned', '기간 전'] : ['off', '기간 끝남'];
    const el = $('admNtState'); el.textContent = st[1]; el.className = 'admpill admpill--sm admpill--' + (st[0] === 'on' ? 'live' : st[0]);
    const span = n.start || n.end ? `${n.start ? dayTxt(n.start) : '지금'}부터 ${n.end ? dayTxt(n.end) + '까지' : '계속'}` : '기간 없이 계속';
    $('admNtNow').textContent = n.text ? `“${n.text}” · ${span}` : '올린 공지가 없어요.';
  }
  function fillNotice() {
    $('admNtText').value = notice.text;
    $('admNtStart').value = notice.start;
    $('admNtEnd').value = notice.end;
    $('admNtOn').checked = notice.text ? notice.on : true;
    $('admNtErr').textContent = '';
    $('admNtLen').textContent = `${notice.text.length}/${NOTICE_MAX}`;
    drawNotice();
  }

  // ───────── 기능 스위치 (2단계) ─────────
  const FLAG_INFO = {
    xmas: ['연말 꾸미기', '눈·전구·트리. 12월에만 보이고, 끄면 모두에게서 사라져요'],
    cafe: ['커피바', '끄면 홈의 커피바 버튼이 숨고 들어갈 수 없어요'],
    duel: ['듀얼', '끄면 게임 모드와 홈에서 듀얼이 숨어요. 이미 끝난 기록은 그대로예요'],
    tourney: ['토너먼트', '끄면 게임 모드에서 토너먼트가 숨어요']
  };
  function drawFlags() {
    const box = $('admFlags');
    if (!box) return;
    if (!box.childElementCount) {
      FLAGS.forEach((k) => {
        const row = document.createElement('label'); row.className = 'opt admflag';
        const t = document.createElement('span');
        const b = document.createElement('b'); b.textContent = FLAG_INFO[k][0];
        const sm = document.createElement('small'); sm.textContent = FLAG_INFO[k][1];
        t.appendChild(b); t.appendChild(sm);
        const sw = document.createElement('input'); sw.type = 'checkbox'; sw.className = 'switch'; sw.dataset.flag = k;
        row.appendChild(t); row.appendChild(sw); box.appendChild(row);
      });
    }
    box.querySelectorAll('[data-flag]').forEach((sw) => { sw.checked = flags[sw.dataset.flag] !== false; });
  }

  function bindAdmin() {
    if (!$('adminScreen')) return;
    $('admStartChips').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { startMode = b.dataset.v; drawForm(); } });
    $('admEndChips').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { endMode = b.dataset.v; drawForm(); } });
    $('admMsg').addEventListener('input', drawForm);
    $('admGo').addEventListener('click', () => {
      const now = Date.now(), err = $('admErr');
      err.className = 'form-err';
      const msg = $('admMsg').value.replace(/\s+/g, ' ').trim().slice(0, MSG_MAX);
      const start = startMode === 'at' ? fromLocal($('admStartAt').value) : 0;
      if (startMode === 'at' && start <= now + 60e3) { err.textContent = '예약 시작 시간은 지금보다 뒤로 정해 주세요.'; return; }
      const base = start || now;
      const end = endMode === 'none' ? 0 : endMode === 'at' ? fromLocal($('admEndAt').value) : base + Number(endMode) * 60e3;
      if (endMode !== 'none' && end <= base + 60e3) { err.textContent = '끝나는 시간은 시작보다 뒤로 정해 주세요.'; return; }
      const span = end ? ` ${when(end)}까지` : ' 끝 시간 없이';
      if (startMode === 'now') {
        if (!window.confirm(`지금 바로 점검을 켤까요?${span}\n게임 중인 친구도 곧바로 점검 화면으로 바뀌어요.`)) return;
        save({ on: true, msg, end }, '점검을 켰어요. 친구들 화면이 점검 화면으로 바뀌었어요.');
      } else {
        if (!window.confirm(`${when(start)}부터${span} 점검을 예약할까요?\n시작 10분 전부터 모두에게 안내 띠가 떠요.`)) return;
        save({ on: false, msg, start, end }, `${when(start)} 점검을 예약했어요.`);
      }
    });
    $('admStop').addEventListener('click', () => {
      if (!window.confirm('점검을 끝낼까요?\n친구들 화면이 바로 원래대로 돌아가요.')) return;
      save({}, '점검을 끝냈어요. 모두 다시 게임할 수 있어요.');
    });
    $('admCancel').addEventListener('click', () => {
      if (!window.confirm('예약한 점검을 취소할까요?')) return;
      save({}, '점검 예약을 취소했어요.');
    });
    $('admPreview').addEventListener('click', () => { preview = true; apply(); });

    // 공지 띠 저장
    $('admNtText').addEventListener('input', () => { $('admNtLen').textContent = `${$('admNtText').value.length}/${NOTICE_MAX}`; });
    $('admNtSave').addEventListener('click', () => {
      const err = $('admNtErr');
      const text = $('admNtText').value.replace(/\s+/g, ' ').trim().slice(0, NOTICE_MAX);
      const start = $('admNtStart').value, end = $('admNtEnd').value;
      err.className = 'form-err';
      if ($('admNtOn').checked && !text) { err.textContent = '공지 글을 써 주세요.'; return; }
      if (start && end && end < start) { err.textContent = '마지막 날은 첫날보다 뒤로 정해 주세요.'; return; }
      saveDoc('notice', { on: $('admNtOn').checked, text, start: DAY_RE.test(start) ? start : '', end: DAY_RE.test(end) ? end : '' }, err,
        $('admNtOn').checked ? '공지를 올렸어요. 홈 맨 위에 바로 흘러가요.' : '공지를 내렸어요.');
    });
    $('admNtClear').addEventListener('click', () => {
      if (!window.confirm('공지를 내릴까요?')) return;
      saveDoc('notice', Object.assign({}, notice, { on: false }), $('admNtErr'), '공지를 내렸어요.').then(fillNotice);
    });

    // 기능 스위치: 누르면 바로 저장해요 (끌 때만 한 번 물어봐요)
    $('admFlags').addEventListener('change', async (e) => {
      const sw = e.target.closest('[data-flag]');
      if (!sw) return;
      const k = sw.dataset.flag, on = sw.checked;
      if (!on && !window.confirm(`'${FLAG_INFO[k][0]}'을(를) 모두에게서 끌까요?`)) { sw.checked = true; return; }
      const next = Object.assign({}, flags, { [k]: on });
      const ok = await saveDoc('flags', next, $('admFlagErr'), `${FLAG_INFO[k][0]}: ${on ? '켰어요' : '껐어요'}`);
      if (!ok) sw.checked = !on;
    });
  }
  bindAdmin();

  window.AppAdmin = {
    isAdmin,
    phase: () => phase(maint),
    get maint() { return Object.assign({}, maint); },
    open: openAdmin,        // 관리자 화면을 그릴 때 app.js 가 불러요
    refresh: drawAdmin,
    _phase: phase,          // 테스트용
    flag: (k) => flags[k] !== false,                   // 기능 스위치 (없으면 켜짐)
    get notice() { return Object.assign({}, notice); }  // 홈 공지 띠 (notice.js 가 events/notices.json 공지와 이어 붙여요)
  };
  apply();
  if (!flags.xmas && window.AppXmas) window.AppXmas.apply(true);   // 저장해 둔 스위치로 바로 꺼요 (xmas.js 가 먼저 읽혀서)
})();
