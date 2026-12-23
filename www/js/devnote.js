// 개발자의 한마디: 설정 화면 맨 아래에 숨겨 둔 편지
// - 흐릿한 작은 얼굴(#devNoteSpot)을 누르면 편지(#devNote)가 펼쳐져요. 일부러 숨긴 거라 새 글 표시나 안내는 없어요
// - 글은 game2048_config/devnote { text(1000자), by, at }. 관리자 화면 > 소식·알림 탭에서 고쳐요
//   문서가 없으면 아래 DEF_TEXT, 빈 글로 저장했으면 얼굴도 안 보여요
// - 설정·관리자 화면에 들어올 때만 읽어요
(() => {
  'use strict';

  const MAX = 1000, CACHE = 'game2048.devnote.v1';
  const DEF_TEXT = [
    '안녕하세요, 개발자예요.',
    '이 게임은 카드 뽑기 게임 속 작은 2048 미니게임에서 시작됐어요. 그러다 “2048만 전문적으로 다뤄 보자!”라는 아이디어가 떠올라서 지금의 게임이 되었어요.',
    '다양한 캐릭터 타일을 골라 쓸 수 있게 만들었고, 많은 관심 덕분에 여러 가지 모드도 생기면서 정말 풍부한 게임이 되었어요. 정말 감사합니다.',
    '앞으로도 업데이트 열심히 할게요!'
  ].join('\n\n');

  const $ = (id) => document.getElementById(id);
  const AD = window.AppAdmin, A = window.AppAuth;
  const spot = $('devNoteSpot'), box = $('devNote');
  if (!spot || !box) return;

  const clean = (v) => String(v).replace(/\r\n?/g, '\n').trim().slice(0, MAX);
  let text = DEF_TEXT, loaded = false, dirty = false;   // dirty: 관리자가 입력칸을 고치는 중
  try { const c = localStorage.getItem(CACHE); if (c !== null) text = clean(c); } catch (e) { /* 기본 글을 써요 */ }

  function draw() {
    spot.hidden = !text;
    if (!dirty && $('admDvText')) { $('admDvText').value = text; drawLen(); }
  }
  const drawLen = () => { $('admDvLen').textContent = `${$('admDvText').value.length}/${MAX}`; };

  async function load() {
    if (!A || !A.enabled || !AD || !window.firebase || !firebase.firestore) return;
    try {
      const snap = await AD._store().collection('game2048_config').doc('devnote').get();
      const d = snap.exists ? snap.data() : null;
      text = d && typeof d.text === 'string' ? clean(d.text) : DEF_TEXT;
      loaded = true;
      try { if (d) localStorage.setItem(CACHE, text); else localStorage.removeItem(CACHE); } catch (e) { /* 무시 */ }
      draw();
    } catch (e) { console.warn('개발자의 한마디 읽기 실패', e); }
  }

  // ───────── 편지 ─────────
  function open(t) {
    $('devNoteText').textContent = t;
    box.classList.add('show');
    box.querySelector('.dvn__scroll').scrollTop = 0;
    $('devNoteOk').focus({ preventScroll: true });
  }
  const close = () => box.classList.remove('show');
  spot.addEventListener('click', () => open(text));
  $('devNoteOk').addEventListener('click', close);
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // ───────── 관리자 화면 ─────────
  if ($('admDvText')) {
    $('admDvText').addEventListener('input', () => { dirty = true; drawLen(); });
    $('admDvPreview').addEventListener('click', () => { const t = clean($('admDvText').value); if (t) open(t); });
    $('admDvSave').addEventListener('click', async () => {
      const t = clean($('admDvText').value), err = $('admDvErr');
      // 지금 글을 못 읽은 채로 저장하면 올려 둔 글을 모르고 덮어쓸 수 있어요
      if (!loaded) { err.className = 'form-err'; err.textContent = '지금 올라간 글을 아직 못 읽었어요. 잠시 뒤에 다시 눌러 주세요.'; load(); return; }
      if (!t && !window.confirm('글을 비우고 저장할까요?\n설정 맨 아래 얼굴도 같이 사라져요.')) return;
      if (!await AD._saveDoc('devnote', { text: t }, err, t ? '저장했어요. 설정 맨 아래 얼굴을 누르면 보여요.' : '비웠어요. 이제 얼굴이 안 보여요.')) return;
      text = t; dirty = false;
      try { localStorage.setItem(CACHE, t); } catch (e) { /* 무시 */ }
      draw();
    });
  }

  window.addEventListener('screenchange', (e) => {
    close();
    if (e.detail === 'admin') { dirty = false; $('admDvErr').textContent = ''; draw(); }
    if (e.detail === 'settings' || e.detail === 'admin') load();
  });
  draw();
  if (['#settings', '#admin'].includes(location.hash)) load();
})();
