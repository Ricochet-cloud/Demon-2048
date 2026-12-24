// 둘이서 한 판 난이도 재기: 봇 둘이 30수씩 번갈아 두며 2048 을 만드는 비율과, 하트·미션·필살기·방해꾼이 몇 번 나오는지 봐요
// 사용: node tools/coop-sim.js [판 수=60] [plain|nopow|all]   plain = 덧붙임 없이(전과 같은 판), nopow = 필살기만 안 씀, all = 전부
// 게이지·돌덩이 숫자는 www/js/coop-rules.js 맨 위에서 바꿔요
const R = require('../www/js/coop-rules.js');
const G = +process.argv[2] || 60, MODE = process.argv[3] || 'all', D = ['L', 'R', 'U', 'D'], L = (v) => (v ? Math.log2(v) : 0);
// 보드가 얼마나 좋은지 (약속 구석 = 왼쪽 위). 돌덩이는 빈칸으로 세지 않아요
function heur(g, st) {
  let e = 0, m = 0, s = 0, x = 0;
  for (let i = 0; i < 16; i++) { if (!g[i] && !st[i]) e++; if (g[i] > x) x = g[i]; }
  const pair = (i, j) => { if (st[i] || st[j]) return; const a = L(g[i]), b = L(g[j]); if (b > a) m += b - a; if (a && b) s -= Math.abs(a - b); };
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { pair(r * 4 + c, r * 4 + c + 1); pair(c * 4 + r, c * 4 + 4 + r); }
  return e * 2.7 + (g[0] === x ? L(x) * 3 : 0) - m + s * 0.2 + L(x);
}
function after(g, st) {
  let e = g.map((v, i) => i).filter((i) => !g[i] && !st[i]);
  if (!e.length) return heur(g, st);
  if (e.length > 4) e = e.sort(() => Math.random() - 0.5).slice(0, 4);
  return e.reduce((t, i) => { const h = g.slice(); h[i] = 2; let b = -50; D.forEach((d) => { const s = R.slide(h, d, st); if (s.moved) b = Math.max(b, heur(s.b, st)); }); return t + b; }, 0) / e.length;
}
function pick(d, noise) {
  const x = R.ext(d), b = R.dec(d.g); let bv = -1e9, bd = '';
  D.forEach((k) => { const s = R.slide(b, k, x.st); if (!s.moved) return; const v = after(s.b, x.st) + Math.random() * noise; if (v > bv) { bv = v; bd = k; } });
  return bd;
}
const sum = { n: 0, s: 0, plus: 0, heart: 0, duo: 0, stone: 0, broke: 0, done: 0, power: 0 }, won = { 512: 0, 1024: 0, 2048: 0 }, kinds = {};
for (let i = 0; i < G; i++) {
  let r = Math.floor(Math.random() * 4294967295), b = new Array(16).fill(0);
  for (let j = 0; j < 2; j++) { const s = R.spawn(b, r); b = s.b; r = s.r; }
  let d = { g: R.enc(b), r, s: 0, mt: Math.max(...b), n: 0, na: 0, nb: 0, k: 0, v: 0 };
  for (;;) {
    if (MODE === 'plain') d.x = undefined;
    const k = pick(d, 3), empty = R.dec(d.g).filter((v) => !v).length;
    if (MODE === 'all' && (!k || empty < 3)) { const p = R.power(d); if (p) { d = Object.assign({}, d, p.d); sum.power++; continue; } }
    if (!k) break;
    if (MODE === 'plain') { const s = R.slide(R.dec(d.g), k), q = R.spawn(s.b, d.r); d = Object.assign({}, d, { g: R.enc(q.b), r: q.r, s: d.s + s.gain, mt: Math.max(d.mt, ...s.b), n: d.n + 1 }); } else {
      const o = R.step(d, k, Math.floor(d.n / 30) % 2 ? 'b' : 'a'); d = Object.assign({}, d, o.d, { p: null });
      sum.plus += o.ev.plus; if (o.ev.heart) sum.heart++; if (o.ev.heart === 2) sum.duo++; if (o.ev.stone >= 0) sum.stone++; sum.broke += o.ev.broke.length; sum.done += o.ev.done.length;
      o.ev.done.forEach((m) => { kinds[m.k] = (kinds[m.k] || 0) + 1; });
    }
    if (d.mt >= 2048) break;
  }
  sum.n += d.n; sum.s += d.s; Object.keys(won).forEach((v) => { if (d.mt >= v) won[v]++; });
}
console.log(`${MODE} ${G}판 · ` + Object.keys(won).map((v) => `${v}: ${Math.round(won[v] / G * 100)}%`).join('  '));
console.log('한 판 평균 ' + Object.keys(sum).map((k) => `${k} ${(sum[k] / G).toFixed(1)}`).join(' · '), JSON.stringify(kinds));
