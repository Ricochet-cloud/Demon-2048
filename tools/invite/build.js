// 초대장 도구 만들기: template.html 에 앱 배경 그림과 글꼴을 data: 주소로 넣어서 invite.html 을 만들어요.
// (file:// 로 연 페이지는 다른 파일 그림을 캔버스에 그리면 PNG 저장이 막혀서, 한 파일 안에 넣어 둬요)
// 실행: node tools/invite/build.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const b64 = (p) => fs.readFileSync(path.join(root, p)).toString('base64');
const tpl = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const out = tpl
  .replace('__BG__', 'data:image/webp;base64,' + b64('www/images/bg/home.webp'))
  .replace('__FONT__', 'data:font/ttf;base64,' + b64('www/fonts/Galmuri-11.subset.ttf'));
fs.writeFileSync(path.join(__dirname, 'invite.html'), out);
console.log('만들었어요: tools/invite/invite.html (' + Math.round(out.length / 1024) + ' KB)');
