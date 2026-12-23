// 앱 아이콘 고르기 — 설정 > 앱 아이콘 (css/appicon.css). 모두 무료예요
// - 웹 앱은 홈 화면에 추가하는 순간의 아이콘이 그대로 굳어요. 그래서 아이콘마다 추가 전용 페이지(icon/번호.html)를 두고, 거기서 홈 화면에 추가해요
// - 페이지마다 앱 정보(icon/번호.json)의 id 가 달라서, 예전 아이콘을 안 지워도 새로 추가할 수 있고 나중에 기본 아이콘으로 되돌아가지 않아요
// - 새 아이콘으로 열면 주소에 ?ic=번호 가 붙어 와요. 기억해 두고(game2048.icon) 주소에서는 지워요
// - 아이콘을 더할 때: www/icon/번호-512.png 를 넣고 LIST 에 한 줄 더한 뒤  node tools/app-icon/build.js
// - 안드로이드 앱(APK)은 이 방법으로 못 바꿔서 카드를 숨겨요
(() => {
  'use strict';
  const LIST = [
    { id: 1, name: '카페에서 한 판' },
    { id: 2, name: '카페 고양이' },
    { id: 3, name: '비 오는 창가 커피' },
    { id: 4, name: '숫자 타일 네 칸' },
    { id: 5, name: '한자 이천사십팔' },
    { id: 6, name: '듀얼 교차 검' },
    { id: 7, name: '토너먼트 마법진' },
    { id: 8, name: '피라미드 붕대 친구' },
    { id: 9, name: '탐험가 모카' },
    { id: 10, name: '달밤 구름 위' },
    { id: 11, name: '결투장 백룡' },
    { id: 12, name: '눈 오는 연말 고양이' }
  ];
  window.AppIcon = { LIST };
  if (typeof document === 'undefined') return;   // tools/app-icon/build.js 가 목록만 읽을 때

  const KEY = 'game2048.icon';
  const $ = (id) => document.getElementById(id);
  const find = (id) => LIST.find((x) => x.id === Number(id));

  // 새 아이콘으로 처음 열렸을 때
  try {
    const q = new URLSearchParams(location.search), ic = find(q.get('ic'));
    if (q.has('ic')) {
      if (ic) localStorage.setItem(KEY, String(ic.id));
      q.delete('ic');
      const rest = q.toString();
      history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
  } catch (e) { /* 무시 */ }

  const card = $('iconCard'), grid = $('iconGrid'), I = window.AppInstall;
  if (!card || !grid || !I) return;
  if (I.native()) { card.hidden = true; return; }

  const now = () => { let v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* 무시 */ } return find(v) || LIST[0]; };
  let pick = null;
  const url = (id) => new URL(`./icon/${id}.html`, location.href).href;

  function draw() {
    const cur = now(), app = I.standalone(), p = pick || cur;
    grid.innerHTML = LIST.map((x) => `<button class="aic__b${x.id === p.id ? ' on' : ''}" type="button" data-ic="${x.id}" aria-pressed="${x.id === p.id}" aria-label="${x.name}">
        <img src="./icon/${x.id}.webp" alt="" width="96" height="96" loading="lazy" decoding="async">${app && x.id === cur.id ? '<i>지금</i>' : ''}</button>`).join('');
    $('iconName').textContent = p.name;
    $('iconGo').disabled = !pick;
    $('iconGo').textContent = pick ? '이 아이콘으로 추가하기' : '아이콘을 골라 주세요';
    $('iconCopy').hidden = !pick || !app;
    $('iconHelp').hidden = !pick || !app;
  }

  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ic]'); if (!b) return;
    pick = find(b.dataset.ic); draw();
    const again = grid.querySelector(`[data-ic="${pick.id}"]`); if (again) again.focus({ preventScroll: true });
  });
  // 홈 화면 앱 안에서는 추가를 못 해서 사파리·브라우저로 열어요
  $('iconGo').addEventListener('click', () => {
    if (!pick) return;
    if (I.standalone()) I.openBrowser(url(pick.id)); else location.href = url(pick.id);
  });
  $('iconCopy').addEventListener('click', () => { if (pick) I.copyUrl(url(pick.id)); });
  window.addEventListener('screenchange', (e) => { if (e.detail === 'settings') { pick = null; draw(); } });
  draw();
})();
