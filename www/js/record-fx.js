// 신기록 폭죽 — 일반 모드에서 내 최고 점수를 넘는 순간 (판당 한 번, game.js 가 'game2048:newbest' 를 보내요)
// - 점수판(.hud) 주변에서만 작게 1~2초 터져요. 폭죽 층은 점수판 아래 끝에서 잘려서 보드를 가리지 않고, 누르는 것도 막지 않아요 (pointer-events: none)
// - 최고 점수 칸은 금색으로 빛나며 점수를 따라 올라가요 (.hud__box--rec, game.js updateHud)
// - 연말 꾸미기가 켜져 있으면(AppXmas.on()) 금빛 종이 조각 대신 눈송이·별이 터져요
// - 동작 줄이기(AppMotion.reduce)면 폭죽 없이 점수판만 반짝이고 '신기록!' 글자가 제자리에 나타나요. 설정 '간략'이면 조각을 반으로
// - 효과음 '띠링'은 sound.js 의 record
(() => {
  'use strict';

  const GOLD = ['#ffd76a', '#ffcf80', '#fff2b8', '#f6b73c', '#ffe9a0', '#ff9f6a'];
  const XMAS = ['#ffffff', '#e8f6ff', '#ffd76a', '#ff6b6b', '#7ee08a'];
  const calm = () => !!(window.AppMotion && window.AppMotion.reduce());
  const lite = () => { try { return localStorage.getItem('game2048.motion') === 'lite'; } catch (e) { return false; } };
  const xmas = () => !!(window.AppXmas && window.AppXmas.on());

  let layer = null, endT = 0;
  function getLayer(hud) {
    if (!layer) { layer = document.createElement('div'); layer.className = 'rfx'; layer.setAttribute('aria-hidden', 'true'); }
    if (layer.parentNode !== hud) hud.appendChild(layer);
    return layer;
  }

  // 한 번 터지기: (x, y) 에서 n 조각이 퍼졌다가 조금 떨어지면서 사라져요
  function burst(L, x, y, n, delay, snow) {
    const pal = snow ? XMAS : GOLD;
    const flash = document.createElement('i'); flash.className = 'rfx__flash';
    flash.style.left = x + 'px'; flash.style.top = y + 'px';
    flash.style.animationDelay = delay + 'ms';
    L.appendChild(flash);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      const kind = snow ? (i % 3 === 0 ? 'star' : 'flake') : (i % 3 === 0 ? 'dot' : 'bit');
      p.className = 'rfx__p rfx__p--' + kind;
      if (kind === 'flake') p.textContent = '❄';
      if (kind === 'star') p.textContent = '★';
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.color = pal[i % pal.length];
      if (!snow) p.style.background = pal[i % pal.length];
      L.appendChild(p);
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
      const d = 40 + Math.random() * 34;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d * 0.8 - 8;   // 위쪽으로 조금 더
      const fall = 26 + Math.random() * 18, spin = (Math.random() * 2 - 1) * 540;
      const dur = 1000 + Math.random() * 450;
      if (!p.animate) { p.remove(); continue; }
      const an = p.animate([
        { transform: 'translate(-50%, -50%) scale(.4) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(1) rotate(${(spin * 0.5).toFixed(0)}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(calc(-50% + ${(dx * 1.08).toFixed(1)}px), calc(-50% + ${(dy + fall * 0.45).toFixed(1)}px)) scale(.95) rotate(${(spin * 0.8).toFixed(0)}deg)`, opacity: 1, offset: 0.7 },
        { transform: `translate(calc(-50% + ${(dx * 1.15).toFixed(1)}px), calc(-50% + ${(dy + fall).toFixed(1)}px)) scale(.8) rotate(${spin.toFixed(0)}deg)`, opacity: 0 }
      ], { duration: dur, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
      an.onfinish = () => p.remove();
    }
  }

  // '신기록!' 작은 글자 (최고 점수 칸 위)
  function tag(L, x, y) {
    const t = document.createElement('b'); t.className = 'rfx__tag'; t.textContent = '신기록!';
    t.style.left = x + 'px'; t.style.top = y + 'px';
    L.appendChild(t);
  }

  function fire() {
    const hud = document.querySelector('#screen-game .hud');
    const box = document.getElementById('best');
    if (!hud || !box) return;
    const L = getLayer(hud);
    L.textContent = '';
    clearTimeout(endT);
    const bestBox = box.parentNode, scoreBox = document.getElementById('score').parentNode;
    bestBox.classList.remove('hud__box--flash'); void bestBox.offsetWidth; bestBox.classList.add('hud__box--flash');   // 한 번 반짝 (동작 줄이기에서도)
    const lr = L.getBoundingClientRect(), br = bestBox.getBoundingClientRect(), sr = scoreBox.getBoundingClientRect();
    const bx = br.left - lr.left + br.width / 2, by = br.top - lr.top + br.height * 0.35;
    tag(L, bx, br.top - lr.top);
    if (!calm()) {
      const snow = xmas(), k = lite() ? 0.5 : 1;
      burst(L, bx, by, Math.round(20 * k), 0, snow);
      burst(L, sr.left - lr.left + sr.width / 2, sr.top - lr.top + sr.height * 0.3, Math.round(16 * k), 260, snow);
      burst(L, (bx + sr.left - lr.left + sr.width / 2) / 2, by - 18, Math.round(16 * k), 520, snow);
    }
    endT = setTimeout(() => { L.textContent = ''; bestBox.classList.remove('hud__box--flash'); }, 2200);
  }

  window.addEventListener('game2048:newbest', fire);
  window.AppRecordFx = { fire };   // 확인용: 콘솔에서 AppRecordFx.fire()
})();
