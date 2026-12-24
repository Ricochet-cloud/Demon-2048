// 왼쪽을 보는 몬스터 그림을 오른쪽을 보게 뒤집기 (게임은 모든 그림이 오른쪽을 본다고 치고, 상대 쪽·왼쪽 걷기일 때만 CSS 로 뒤집어요)
//   node tools/monster-flip.js inkdragon-3 robot-3 ...      (<그림 id>-<단계>, 여러 개 가능. 한 번 더 돌리면 원래대로)
// 시트(칸 112)와 서 있는 그림(live, 칸 128)을 칸마다 제자리에서 좌우 반전하고, monster.js 의 ART_V·LIVE_V 를 1씩 올려요 (폰이 옛 그림을 계속 쓰지 않게).
const fs = require('fs'), path = require('path');
let sharp; try { sharp = require('sharp'); } catch (e) { console.error('먼저 저장소 폴더에서 npm install 을 한 번 해 주세요 (sharp 필요)'); process.exit(1); }
const WWW = path.join(__dirname, '..', 'www'), DIR = path.join(WWW, 'images', 'monsters'), JS = path.join(WWW, 'js', 'monster.js');

async function flip(file, cell) {
  const { data, info } = await sharp(fs.readFileSync(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  if (w % cell || h % cell) throw new Error(`${path.basename(file)}: 크기 ${w}×${h} 가 칸 ${cell} 로 나눠지지 않아요`);
  const px = new Uint32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)), out = new Uint32Array(px.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = x - x % cell; out[y * w + c + cell - 1 - x % cell] = px[y * w + x]; }
  return sharp(Buffer.from(out.buffer), { raw: { width: w, height: h, channels: 4 } }).webp({ lossless: true, effort: 6 }).toBuffer();
}

(async () => {
  const names = [...new Set(process.argv.slice(2))];
  if (!names.length) throw new Error('쓰는 법: node tools/monster-flip.js inkdragon-3 [더 있으면 이어서]');
  // 다 만들어 본 다음에 한꺼번에 저장 (하나라도 틀리면 아무것도 안 바꿔요)
  const jobs = [];
  for (const n of names) {
    if (!/^[a-z0-9]+-[123]$/.test(n)) throw new Error(`${n}: <그림 id>-<단계> 로 적어 주세요 (예: inkdragon-3)`);
    for (const [f, cell] of [[path.join(DIR, n + '.webp'), 112], [path.join(DIR, 'live', n + '.webp'), 128]]) {
      if (!fs.existsSync(f)) throw new Error(`${path.relative(WWW, f)} 그림이 없어요`);
      jobs.push([f, await flip(f, cell)]);
    }
  }
  const js = fs.readFileSync(JS, 'utf8'), up = js.replace(/\b((?:ART|LIVE)_V = )(\d+)/g, (m, a, v) => a + (+v + 1));
  jobs.forEach(([f, b]) => fs.writeFileSync(f, b));
  fs.writeFileSync(JS, up);
  console.log(`${names.join(', ')} 뒤집음 (${up.match(/ART_V = \d+/)[0]}, ${up.match(/LIVE_V = \d+/)[0]})`);
})().catch((e) => { console.error(e.message); process.exit(1); });
