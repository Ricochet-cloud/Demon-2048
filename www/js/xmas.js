// 연말 꾸미기 — 12월 한 달(한국 시간 12월 1일 ~ 31일) 동안만 저절로 켜지고, 1월 1일 0시가 되면 저절로 원래대로 돌아가요
// - 눈 내리는 배경, 화면 맨 위 전구 줄, 버튼·카드의 빨강·초록·금 포인트, 타일 위 눈 모자·리본 (css/xmas.css)
// - 커피바는 창밖이 늘 눈이고 창가에 작은 트리가 놓여요 (cafe.js 가 AppXmas.on() 을 보고 정해요)
// - 설정 > 연말 꾸미기 에서 끌 수 있어요 (이 기기에만 저장: game2048.xmas = 'off')
// - 눈과 전구는 화면을 누르는 걸 막지 않아요 (pointer-events: none). 눈은 화면 배경 바로 위·카드와 보드 뒤에 깔려서 타일을 가리지 않아요
// - 전구 줄은 12월이 아니어도(또는 연말 꾸미기를 꺼도) 노란 카페 조명으로 1년 내내 걸려 있어요. 12월에 연말 꾸미기가 켜지면 알록달록으로 바뀌어요
// - 동작 줄이기(AppMotion.reduce)면 눈이 적게·아주 천천히 똑바로 내리고 전구는 깜빡이지 않아요. 설정 '간략'이면 눈을 반으로 줄여요
(() => {
  'use strict';
  const KEY = 'game2048.xmas';
  const root = document.documentElement;
  const KST = 9 * 3600 * 1000;

  // 한국 시간으로 12월인지 (해마다 12월이면 다시 켜져요)
  const season = (t) => new Date((t == null ? Date.now() : +t) + KST).getUTCMonth() === 11;
  const kstDay = (t) => new Date((t == null ? Date.now() : +t) + KST).getUTCDate();
  const userOff = () => { try { return localStorage.getItem(KEY) === 'off'; } catch (e) { return false; } };
  const adminOff = () => !!(window.AppAdmin && !window.AppAdmin.flag('xmas'));   // 관리자 화면 기능 스위치로 모두에게서 껐을 때
  const on = (t) => season(t) && !userOff() && !adminOff();
  const calm = () => (window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
  const lite = () => { try { return localStorage.getItem('game2048.motion') === 'lite'; } catch (e) { return false; } };

  // ───────── 눈 ─────────
  // 눈 한 겹을 만들어 두고 지금 보이는 화면 안(배경 바로 위)으로 옮겨 다녀요
  let snow = null, snowSig = '';
  function buildSnow() {
    const quiet = calm(), few = lite();
    const sig = (quiet ? 'q' : '') + (few ? 'l' : '');
    if (snow && sig === snowSig) return snow;
    snowSig = sig;
    if (!snow) { snow = document.createElement('div'); snow.className = 'xm-snow'; snow.setAttribute('aria-hidden', 'true'); }
    snow.textContent = '';
    const n = quiet ? 10 : few ? 14 : 26;
    for (let i = 0; i < n; i++) {
      const f = document.createElement('i');
      const big = !quiet && i % 7 === 3;   // 가끔 큰 눈송이(❄ 모양)
      f.className = big ? 'xm-f xm-f--big' : 'xm-f';
      if (big) f.textContent = '❄';
      const size = big ? 12 + Math.random() * 5 : 2.5 + Math.random() * 3.5;
      const dur = quiet ? 28 + Math.random() * 14 : 10 + Math.random() * 9 + (size < 4 ? 3 : 0);   // 작은 눈은 더 천천히
      f.style.left = ((i + Math.random()) * 100 / n).toFixed(1) + '%';
      f.style.setProperty('--s', size.toFixed(1) + 'px');
      f.style.setProperty('--o', (0.45 + Math.random() * 0.45).toFixed(2));
      f.style.setProperty('--dx', ((Math.random() * 2 - 1) * 26).toFixed(0) + 'px');
      f.style.animationDuration = dur.toFixed(1) + 's';
      f.style.animationDelay = (-Math.random() * dur).toFixed(1) + 's';   // 처음부터 화면 곳곳에 흩어져 있게
      snow.appendChild(f);
    }
    return snow;
  }
  function placeSnow() {
    if (!on()) { if (snow) snow.remove(); return; }
    const s = buildSnow(), scr = document.querySelector('.screen.active');
    if (!scr || scr.dataset.screen === 'boot') { s.remove(); return; }
    if (s.parentNode !== scr) scr.insertBefore(s, scr.firstChild);
  }

  // ───────── 전구 줄 ─────────
  // 12월(연말 꾸미기 켜짐): 알록달록 깜빡이는 전구 / 그 밖: 노란 카페 조명(.xm-lights--warm, 은은하게 일렁여요)
  let lights = null, lightsW = 0;
  const COLORS = ['r', 'g', 'y', 'r', 'g', 'b'];
  function buildLights() {
    if (!lights) {
      lights = document.createElement('div'); lights.className = 'xm-lights'; lights.setAttribute('aria-hidden', 'true');
      lights.innerHTML = '<svg class="xm-wire" preserveAspectRatio="none" viewBox="0 0 100 10"><path d="M0 1 Q12.5 9 25 1 T50 1 T75 1 T100 1" fill="none" stroke="#1f3a24" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg><div class="xm-bulbs"></div>';
      document.body.appendChild(lights);
    }
    const w = Math.max(320, window.innerWidth || 390);
    if (w === lightsW) return;
    lightsW = w;
    const box = lights.querySelector('.xm-bulbs'); box.textContent = '';
    const n = Math.round(w / 30);
    for (let i = 0; i < n; i++) {
      const b = document.createElement('i');
      const x = (i + 0.5) / n;
      // 전선(4번 출렁이는 곡선)의 높이에 맞춰 전구를 매달아요
      const y = 1 + 4 * Math.pow(Math.sin(Math.PI * 4 * x), 2);
      b.className = 'xm-b xm-b--' + COLORS[i % COLORS.length];
      b.style.left = (x * 100).toFixed(2) + '%';
      b.style.top = (y * 1.2).toFixed(1) + 'px';
      b.style.animationDelay = (-(i % 3) * 0.9 - Math.random() * 0.4).toFixed(2) + 's';
      box.appendChild(b);
    }
  }

  // ───────── 홈 인사 ─────────
  function greet() {
    const sub = document.querySelector('.screen--home .brand__sub');
    if (!sub) return;
    let m = document.getElementById('xmMsg');
    if (!on()) { if (m) m.remove(); return; }
    if (!m) { m = document.createElement('p'); m.id = 'xmMsg'; m.className = 'xm-msg'; sub.insertAdjacentElement('afterend', m); }
    m.textContent = kstDay() <= 25 ? '★ Merry Christmas ★' : '★ Happy New Year ★';
  }

  // ───────── 설정 카드 ─────────
  function card() {
    const c = document.getElementById('xmasCard'), sw = document.getElementById('optXmas');
    if (c) c.hidden = !season() || adminOff();
    if (sw) sw.checked = !userOff();
  }

  let last = null;
  function apply(force) {
    const v = on();
    root.dataset.xmas = v ? '1' : '0';
    buildLights(); lights.classList.toggle('xm-lights--warm', !v);
    if (v) placeSnow(); else if (snow) snow.remove();
    greet(); card();
    if (force || v !== last) { last = v; window.dispatchEvent(new CustomEvent('xmaschange', { detail: v })); }
  }

  const sw = document.getElementById('optXmas');
  if (sw) sw.addEventListener('change', () => {
    try { if (sw.checked) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (e) { /* 무시 */ }
    apply(true);
  });
  window.addEventListener('screenchange', () => { if (on()) placeSnow(); card(); });
  window.addEventListener('resize', () => { if (lights) buildLights(); });
  // 동작 설정(기본/간략·동작 줄이기)이 바뀌면 눈을 다시 만들어요
  const chips = document.getElementById('motionChips'), force = document.getElementById('optMotionForce');
  if (chips) chips.addEventListener('click', () => setTimeout(() => { if (on()) placeSnow(); }, 0));
  if (force) force.addEventListener('change', () => setTimeout(() => { if (on()) placeSnow(); }, 0));
  const rmq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (rmq) { const f = () => setTimeout(() => { if (on()) placeSnow(); }, 0); if (rmq.addEventListener) rmq.addEventListener('change', f); else if (rmq.addListener) rmq.addListener(f); }
  // 앱을 켜 둔 채 1월 1일 0시를 넘겨도 저절로 꺼지게 1분마다 확인해요 (앱으로 돌아올 때도 확인)
  setInterval(() => apply(false), 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) apply(false); });

  window.AppXmas = { on, season, apply };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply(false));
  apply(false);
})();
