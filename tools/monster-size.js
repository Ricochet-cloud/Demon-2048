// 3단이 2단보다 커 보이도록 몬스터마다 키우는 배율을 다시 재요 (www/js/monster.js 의 GROW 표를 고쳐 써요)
//   node tools/monster-size.js            새 몬스터를 넣거나 2·3단 그림을 고친 뒤 한 번
// 그림은 폭 100 안쪽으로 구워서, 옆으로 넓은 3단은 2단보다 키가 낮아요. 그래서 키는 1.15배, 넓이로 잰 크기는 1.25배가 되게 맞춰요.
const fs = require('fs'), path = require('path');
let sharp; try { sharp = require('sharp'); } catch (e) { console.error('먼저 저장소 폴더에서 npm install 을 한 번 해 주세요 (sharp 필요)'); process.exit(1); }
const WWW = path.join(__dirname, '..', 'www'), DIR = path.join(WWW, 'images', 'monsters'), JS = path.join(WWW, 'js', 'monster.js');
const TALL = 1.15, BIG = 1.25, MAX = 1.4, WIDE = 140;   // 키 비율 · 크기 비율 · 배율 한도 · 키운 뒤 폭 한도(px)

// 시트 첫 칸(서 있는 모습)에서 몸이 차지하는 폭 · 키 · 칠해진 점 수
async function measure(file) {
  const { data } = await sharp(file).extract({ left: 0, top: 0, width: 112, height: 112 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = 112, x1 = -1, y0 = 112, y1 = -1, a = 0;
  for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) if (data[(y * 112 + x) * 4 + 3] > 60) { a++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!a) throw new Error(`${path.basename(file)}: 첫 칸이 비어 있어요`);
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, a };
}

(async () => {
  const ids = fs.readdirSync(DIR).filter((f) => /^[a-z0-9]+-3\.webp$/.test(f)).map((f) => f.slice(0, -7)).sort(), out = [];
  for (const id of ids) {
    const b = await measure(path.join(DIR, id + '-2.webp')), c = await measure(path.join(DIR, id + '-3.webp'));
    const k = Math.max(1, TALL * b.h / c.h, BIG * Math.sqrt(b.a / c.a));
    out.push(`${id}:${Math.round(Math.min(k, MAX, WIDE / c.w) * 100)}`);
  }
  const js = fs.readFileSync(JS, 'utf8'), re = /(const GROW_T = ')[^']*(';)/;
  if (!re.test(js)) throw new Error('monster.js 에서 GROW_T 를 못 찾았어요');
  fs.writeFileSync(JS, js.replace(re, (m, p, q) => p + out.join(' ') + q));
  console.log(`${ids.length}마리 배율을 다시 적었어요`);
})().catch((e) => { console.error(e.message); process.exit(1); });
