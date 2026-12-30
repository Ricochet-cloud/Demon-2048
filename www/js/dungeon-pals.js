// 몬스터 탐험대 동료 파티의 배틀 도움 (12/30 사용자 "나 포함 최대 4마리, 한 대씩 때리면서 도와주기"). 배틀 엔진은 arena.js, 누가 동료인지는 dungeon.js (R.pals)
// - 퍼즐을 맞출 때마다 동료 하나가 차례로 뛰어들어 한 대. 콤보 3·6·9…와 주인의 필살기를 막아 낸 순간에는 모두 함께(총공격)
// - 한 대 = 내 공격력 × 등급(GR) × 단계(ST) × 타입 상성. 동료는 맞지 않고, 내가 쓰러지면 끝나요
window.DunPals = (A) => {
  'use strict';
  const { el, $ } = A, GR = { n: 0.42, a: 0.52, r: 0.65, h: 0.78, l: 0.95 }, ST = [0, 0.85, 1, 1.15], TEAM = 3;
  const FX = { fire: 'boom', water: 'wave', grass: 'slash', elec: 'multi', light: 'multi', dark: 'slash', cosmic: 'boom' };
  const list = () => (A.B() && A.B().wild && A.B().wild.pals) || [], live = (b) => A.B() === b && !b.over && b.foe.hp > 0 && b.me.hp > 0;
  function hit(b, p) {
    const f = b.foe, t = A.typeOf(p.id), mu = A.mult(t, f.type), now = Date.now(); if (!live(b)) return;
    A.fxPlay(FX[t], 'foe', 'me', A.TYPES[t].c); const e = $('arbFoe'); if (e && !A.reduce()) { e.classList.remove('hit-ow'); void e.offsetWidth; e.classList.add('hit-ow'); }
    if ((f.fx.veilUntil || 0) > now) { A.floatTxt('foe', '장막!', '#9fe6ff', true); return; }
    let n = b.me.atk * (GR[A.M().monOf(p.id).g] || GR.n) * (ST[p.st] || 1) * mu * (b.wild.palx || 1); if ((f.fx.absUntil || 0) > now) { f.fx.absSum = (f.fx.absSum || 0) + n; n *= 0.6; }
    n = Math.max(1, Math.round(n)); f.hp = Math.max(0, f.hp - n); if (f.hp <= 0 && f.tr === 'guts' && !f.fx.gutsUsed) { f.fx.gutsUsed = true; f.hp = 1; A.floatTxt('foe', '근성으로 버텼다!', '#ffcf4a'); }
    A.floatTxt('foe', '-' + n, A.TYPES[t].c, true); A.bsfx(mu > 1 ? 'hitHeavy' : 'hit', 'foe', null, mu > 1 ? 0.3 : 0); A.drawBars(); A.checkEnd(); if (!b.over) A.botDmax();
  }
  // 동료 하나가 뛰어들어 한 대 치고 돌아와요. 시작 신호·변신으로 멈춘 동안에는 기다려요
  function go(b, i, wait) {
    setTimeout(() => {
      if (!live(b)) return; const left = b.goAt - Date.now(); if (left > 0) { go(b, i, left + 80); return; }
      const p = list()[i], e = document.querySelector(`#arbStage .dpal[data-i="${i}"]`), f = $('arbFoe'); if (!p) return; if (!e || !f || A.reduce()) { hit(b, p); return; }
      const r = e.getBoundingClientRect(), q = f.getBoundingClientRect(), x = q.left - r.left - r.width * 0.35, y = q.bottom - r.bottom, z = `translate(${x}px, ${y}px)`;
      e.classList.add('go'); const an = e.animate([{ transform: 'none', easing: 'ease-out' }, { transform: `translate(${x * 0.5}px, ${y * 0.5 - 34}px)`, offset: 0.24, easing: 'ease-in' }, { transform: z, offset: 0.44 }, { transform: z, offset: 0.54, easing: 'ease-out' }, { transform: `translate(${x * 0.45}px, ${y * 0.5 - 18}px)`, offset: 0.78, easing: 'ease-in' }, { transform: 'none' }], { duration: 640 });
      an.onfinish = an.oncancel = () => e.classList.remove('go'); setTimeout(() => hit(b, p), 285);
    }, wait);
  }
  function all(b, wait) {
    const L = list(); if (L.length < 2) { if (L.length) go(b, 0, wait); return; }
    setTimeout(() => { const s = $('arbStage'); if (!live(b) || !s) return; const t = el('b', 'dpal-all' + (A.reduce() ? ' rm' : ''), '총공격!'); s.appendChild(t); setTimeout(() => t.remove(), 1000); }, wait); L.forEach((p, i) => go(b, i, wait + 120 + i * 170));
  }
  return {
    // 무대에 세우기 (buildBattle 에서)
    build(stage) { list().forEach((p, i) => { const d = el('div', 'dpal'); d.dataset.i = i; d.appendChild(A.M().sprite(A.M().monOf(p.id), p.st, 0.62, 'idle')); stage.appendChild(d); }); },
    // 퍼즐을 맞췄을 때: 내 공격이 닿은 다음에
    help(b, combo) { const n = list().length; if (!n) return; if (combo % TEAM === 0) { all(b, 480); return; } b.palI = ((b.palI == null ? -1 : b.palI) + 1) % n; go(b, b.palI, 480); },
    all: () => { if (list().length) all(A.B(), 700); },
    // 이기면 모두 폴짝
    win() { document.querySelectorAll('#arbStage .dpal').forEach((e, i) => { if (!A.reduce()) e.animate([{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], { duration: 380, delay: i * 90, iterations: 3 }); }); }
  };
};
