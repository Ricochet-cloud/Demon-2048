// 알림 켜기·앱 설치 권하기 — 홈 맨 위 카드 한 장(#homeInstallNag) + 듀얼 신청 직후 묻는 창(#askPush)
// - 카드는 늘 한 장이에요. 이 폰에서 아직 안 한 것만 순서대로 보여줘요
//   앱 설치 전(폰)  → ① 앱 설치 ② 알림 켜기. 아이폰은 설치한 앱에서만 알림이 켜져서 ②가 잠겨 있고, 안드로이드는 둘 다 바로 할 수 있어요
//   앱 설치함·PC    → 알림 켜기만. 예전에 거절해서 막혔으면 이 기기에서 푸는 법을 펼쳐 보여줘요
//   이미 켰는데 선물을 안 받음 → 선물 받기만
// - 알림 선물: 계정마다 한 번 100골드. 받은 표시는 owned 의 'gf:push-first' (gold.js claimGift, 규칙 변경 없음)
//   설정 화면에서 켜도 받고, 예전에 이미 켠 사람은 홈 카드의 버튼으로 받아요
// - 허용 창은 버튼을 누른 순간에만 떠요. 한 번 거절하면 앱이 다시 물을 수 없어서, 앱을 열자마자 묻지 않아요
// - ✕ 는 3일 쉬고, '다시 안 보기'는 이 기기에서 계속 숨겨요
//   localStorage game2048.installNag(설치) · game2048.pushNag(알림) = 숨긴 시각 | 'never',  game2048.duelNag = 듀얼 창에서 '나중에' 누른 시각
//   설정에서 알림을 직접 끄면 pushNag 를 'never' 로 해서 다시 조르지 않아요
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const P = window.AppPush, I = window.AppInstall, G = window.AppGold, C = window.AppCloud;
  if (!P || !I || !G || !C) return;

  const GIFT_ID = 'push-first', GIFT_GOLD = 100;
  const REST_DAYS = 3;
  const KEY = { install: 'game2048.installNag', push: 'game2048.pushNag', duel: 'game2048.duelNag' };

  const get = (k) => { try { return localStorage.getItem(KEY[k]); } catch (e) { return null; } };
  const set = (k, v) => { try { if (v) localStorage.setItem(KEY[k], v); else localStorage.removeItem(KEY[k]); } catch (e) { /* 이번 화면에서만 닫혀요 */ } };
  const never = (k) => get(k) === 'never';
  const resting = (k) => { const v = get(k); return v === 'never' || (!!v && Date.now() - +v < REST_DAYS * 864e5); };
  const toast = (msg) => { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200); };

  // ───────── 선물 ─────────
  const giftReady = () => C.enabled && C.loaded;                       // 계정 기록을 다 받은 뒤에만 '아직 안 받음' 을 믿어요
  const giftLeft = () => giftReady() && !G.owns('gf:' + GIFT_ID);
  async function claim() {
    if (!giftLeft()) return 0;
    try { return await G.claimGift(GIFT_ID, GIFT_GOLD); }
    catch (e) { if (G.owns('gf:' + GIFT_ID) || /이미 받았어요/.test((e && e.message) || '')) return 0; throw e; }
  }
  // 알림 켜기 + 선물 (홈 카드·듀얼 창·설정 버튼이 같이 써요). 보여줄 글을 돌려줘요. 반드시 버튼을 누른 순간에 불러요
  async function turnOn() {
    await P.enable();
    set('push', ''); set('duel', '');
    let got = 0;
    try { got = await claim(); } catch (e) { return '알림을 켰어요! 선물은 홈 카드에서 받아 주세요.'; }
    return got ? `알림을 켰어요! 선물로 ${got}골드를 받았어요 🎁` : '알림을 켰어요!';
  }

  // ───────── 막힌 알림 푸는 법 ─────────
  function unblockHow() {
    if (I.isIos()) return ['아이폰 <b>설정</b> 앱을 열어요', '<b>알림</b> → 목록에서 <b>2048</b>', '<b>알림 허용</b>을 켜고 이 앱을 다시 열어요'];
    if (I.guess() === 'samsung') return ['삼성 인터넷 <b>≡</b> → <b>설정</b>', '<b>사이트 및 다운로드</b> → <b>알림</b>', '<b>ricochet-cloud.github.io</b>를 켜고 다시 열어요'];
    if (I.isAndroid()) return ['크롬에서 이 주소를 열고 주소창 <b>왼쪽 아이콘</b>을 눌러요', '<b>권한</b> → <b>알림</b>', '<b>허용</b>으로 바꾸고 다시 열어요'];
    return ['주소창 <b>왼쪽 아이콘</b>을 눌러요', '<b>알림</b>을 <b>허용</b>으로 바꿔요', '이 화면을 새로고침해요'];
  }
  const howHtml = () => `<ol class="nag-how">${unblockHow().map((x) => `<li>${x}</li>`).join('')}</ol>`;

  // ───────── 홈 카드 ─────────
  let howOpen = false, busy = false;
  const btn = (act, label, sub) => `<button class="btn${sub ? ' btn--sub' : ''} homealert__btn" type="button" data-nag="${act}"${busy ? ' disabled' : ''}>${label}</button>`;
  const goInstall = '<button class="btn btn--sub homealert__btn" type="button" data-go="install">설치 방법 보기</button>';
  const goldTag = () => (giftLeft() ? `<em class="nag-gold">+${GIFT_GOLD}골드</em>` : '');

  // 지금 이 기기에 보여줄 것: { install, push: ''|'locked'|'off'|'denied'|'gift' }
  function need() {
    const st = P.state();
    const phone = I.isIos() || I.isAndroid();
    const install = phone && !I.done() && !resting('install');
    let push = '';
    if (st === 'on') push = giftLeft() ? 'gift' : '';                  // 선물 받기는 쉬는 중이어도 보여요 (조르는 게 아니라서)
    else if (resting('push')) push = '';
    else if (st === 'off' || st === 'denied') push = st;
    else if (st === 'ios-install' && install) push = 'locked';
    if (I.inApp() && push !== 'locked') push = '';                      // 카톡 같은 앱 안에서는 켜도 소용없어서 브라우저로 여는 것만 권해요
    if (push === 'off' && !giftReady()) push = '';                     // 기록을 다 받은 뒤에 그려서 '+100골드' 가 늦게 바뀌지 않게
    return { install, push };
  }
  const pushButtons = (push) => (push === 'gift' ? btn('claim', `🎁 ${GIFT_GOLD}골드 받기`)
    : push === 'denied' ? btn('how', howOpen ? '접기' : '푸는 법 보기', true) + (howOpen ? howHtml() : '')
      : btn('on', giftLeft() ? `🔔 알림 켜고 ${GIFT_GOLD}골드 받기` : '🔔 알림 켜기'));

  function html(n) {
    const app = I.inApp(), ios = I.isIos();
    const head = (tag, x) => `<div class="homealert__head"><span class="homealert__tag">${tag}</span>${x ? `<button class="homealert__x" type="button" data-nag="x" aria-label="${REST_DAYS}일 동안 닫기">✕</button>` : ''}</div>`;
    const off = '<button class="nag-never" type="button" data-nag="never">다시 안 보기</button>';
    if (!n.install) {
      const t = n.push === 'gift' ? ['알림 켜 줘서 고마워요!', '첫 알림 선물이에요. 한 번만 받을 수 있어요.']
        : n.push === 'denied' ? ['알림이 막혀 있어요', '예전에 허용 안 함을 눌러서 폰 설정에서 풀어야 해요. 풀고 나서 알림을 켜면 돼요.']
          : ['듀얼 신청, 놓치지 마세요', '신청이 오거나 내 차례가 되면 알려 드려요. 종류마다 설정에서 따로 끌 수 있어요.'];
      return `<div class="card homealert homealert--install">${head('알림', n.push !== 'gift')}
        <h2>${t[0]} ${n.push === 'denied' ? goldTag() : ''}</h2><p>${t[1]}</p>${pushButtons(n.push)}${n.push === 'gift' ? '' : off}</div>`;
    }
    const step = (no, title, text, body, cls) => `<li class="nag-step${cls ? ' ' + cls : ''}"><i class="nag-step__no">${no}</i><div class="nag-step__in"><h3>${title}</h3><p>${text}</p>${body}</div></li>`;
    const insText = app ? `지금은 ${app} 안이에요. ${ios ? '사파리' : '브라우저'}로 열면 설치할 수 있어요.` : '홈 화면에 추가하면 아이콘으로 바로 들어와요.';
    const insBtns = `<div class="nag-btns">${app ? btn('out', ios ? '사파리로 열기' : '브라우저로 열기') : I.canPrompt() ? btn('now', '바로 설치하기') : ''}${goInstall}</div>`;
    if (!n.push) {
      return `<div class="card homealert homealert--install">${head('앱 설치', true)}<h2>홈 화면에 2048을 추가해 주세요</h2><p>${insText}</p>${insBtns}${off}</div>`;
    }
    const pTitle = n.push === 'gift' ? '알림 선물 받기' : '알림 켜기 ' + goldTag();
    const pText = n.push === 'locked' ? '설치한 앱에서 로그인하면 켤 수 있어요. 아이폰은 앱에서만 알림이 와요.'
      : n.push === 'gift' ? '알림을 켜 줘서 고마워요!' : n.push === 'denied' ? '예전에 막아 둬서 폰 설정에서 풀어야 해요.' : '듀얼 신청이 오거나 내 차례가 되면 알려 드려요.';
    return `<div class="card homealert homealert--install">${head('앱 설치 · 알림', true)}<h2>두 가지만 하면 준비 끝!</h2>
      <ol class="nag-steps">${step(1, '앱 설치', insText, insBtns)}${step(2, pTitle, pText, n.push === 'locked' ? '' : pushButtons(n.push), n.push === 'locked' ? 'nag-step--lock' : '')}</ol>${off}</div>`;
  }

  let last = '';
  function draw() {
    const box = $('homeInstallNag'); if (!box) return;
    const n = need(), show = n.install || !!n.push, h = show ? html(n) : '';
    box.hidden = !show;
    if (h !== last) { box.innerHTML = h; last = h; }
  }

  async function run(fn) {
    if (busy) return;
    busy = true;
    const p = fn();      // 허용 창은 누른 바로 그 순간에 떠야 해서 다시 그리기 전에 먼저 불러요
    draw();
    try { const msg = await p; if (msg) toast(msg); }
    catch (e) { toast(e && e.message ? e.message : '하지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
    busy = false; draw();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('#homeInstallNag [data-nag]'); if (!b) return;
    const k = b.dataset.nag, n = need();
    if (k === 'x' || k === 'never') {
      const v = k === 'x' ? String(Date.now()) : 'never';
      if (n.install) set('install', v);
      if (n.push && n.push !== 'gift') set('push', v);
      draw();
      toast(k === 'x' ? `${REST_DAYS}일 뒤에 다시 알려 드릴게요.` : '이제 안 띄울게요. 앱 설치는 홈 메뉴, 알림은 설정에 있어요.');
    } else if (k === 'out') I.openOutside();
    else if (k === 'now') run(() => I.promptNow());
    else if (k === 'how') { howOpen = !howOpen; draw(); }
    else if (k === 'on') run(turnOn);
    else if (k === 'claim') run(async () => { const g = await claim(); return g ? `선물! ${g}골드를 받았어요 🎁` : ''; });
  });

  // ───────── 듀얼 신청 직후 묻기 ─────────
  // 이미 켰거나, 막혔거나, 지원 안 하는 곳이면 묻지 않아요. '나중에'를 누르면 3일 쉬어요
  function askAfterDuel(name) {
    const st = P.state(), ios = st === 'ios-install';
    if ((st !== 'off' && !ios) || resting('duel') || never('push')) return false;
    $('askPushTitle').textContent = ios ? '답이 오면 알려 드릴까요?' : `${name || '친구'}님이 받으면 알려 드릴까요?`;
    $('askPushText').textContent = ios ? '아이폰은 홈 화면에 추가한 앱에서만 알림이 와요. 1분이면 설치할 수 있어요.' : '수락하거나 결과가 나오면 바로 알려 드려요.';
    $('askPushGift').hidden = !giftLeft();
    $('askPushGift').textContent = `🎁 처음 켜면 ${GIFT_GOLD}골드`;
    $('askPushOk').textContent = ios ? '설치 방법 보기' : '🔔 알림 켜기';
    $('askPushOk').disabled = false;
    $('askPush').classList.add('show');
    return true;
  }
  const closeAsk = () => $('askPush').classList.remove('show');
  $('askPushNo').addEventListener('click', () => { set('duel', String(Date.now())); closeAsk(); });
  $('askPushOk').addEventListener('click', () => {
    if (P.state() === 'ios-install') { closeAsk(); location.hash = '#install'; return; }
    $('askPushOk').disabled = true;
    run(async () => { try { return await turnOn(); } finally { closeAsk(); } });
  });

  // 설정에서 직접 껐으면 홈에서 다시 조르지 않아요
  const turnedOff = () => { set('push', 'never'); draw(); };

  window.addEventListener('screenchange', (e) => { if (e.detail === 'home') { howOpen = false; draw(); } else closeAsk(); });
  ['cloud:ready', 'gold:change', 'install:change'].forEach((ev) => window.addEventListener(ev, draw));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });   // 폰 설정에서 풀고 돌아왔을 때
  if (window.AppAuth) window.AppAuth.onChange(draw);
  draw();

  window.AppNag = { turnOn, turnedOff, askAfterDuel, giftLeft, howHtml, GIFT_GOLD };
})();
