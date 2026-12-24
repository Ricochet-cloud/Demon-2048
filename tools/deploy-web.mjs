// 배포할 때만 도는 정리 (.github/workflows/pages.yml). 저장소 파일은 그대로 두고, 올라가는 복사본만 바꿔요
//  1) index.html 의 ./js ./css ./vendor 주소 뒤에 ?v=<파일 내용 번호> 를 붙여요 → 바뀐 파일만 새로 받아요
//  2) sw.js 의 FILES 에 파일마다 내용 번호를 적어요 → 서비스 워커가 폰에 저장해 두고, 번호가 바뀐 파일만 다시 받아요
// 쓰는 법: node tools/deploy-web.mjs <www 폴더>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = path.resolve(process.argv[2] || 'www');
const files = {};
const SAVE = /\.(js|css|webp|png|svg|ttf|woff2|mp3)$/;   // html·json(공지·이벤트)은 늘 새로 받아야 해서 빼요
const SKIP = new Set(['sw.js', 'og-image.png']);

(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const f = path.join(dir, e.name), rel = path.relative(root, f).split(path.sep).join('/');
    if (e.isDirectory()) walk(f);
    else if (SAVE.test(rel) && !SKIP.has(rel)) files[rel] = createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8);
  }
})(root);

const html = path.join(root, 'index.html');
let n = 0;
fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/((?:src|href)="\.\/((?:js|css|vendor)\/[^"?]+\.(?:js|css)))"/g, (all, a, rel) => {
  if (!files[rel]) throw new Error('index.html 이 부르는 파일이 없어요: ' + rel);
  n++; return `${a}?v=${files[rel]}"`;
}));

const sw = path.join(root, 'sw.js'), src = fs.readFileSync(sw, 'utf8'), mark = 'const FILES = {};';
if (!src.includes(mark)) throw new Error('sw.js 에서 FILES 자리를 못 찾았어요');
fs.writeFileSync(sw, src.replace(mark, () => `const FILES = ${JSON.stringify(files)};`));
if (n < 10) throw new Error('버전을 붙인 주소가 너무 적어요: ' + n);
console.log(`버전 붙인 주소 ${n}개, 저장 목록 ${Object.keys(files).length}개`);
