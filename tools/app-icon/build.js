// 앱 아이콘 추가 페이지 만들기:  node tools/app-icon/build.js   (먼저 npm install 로 sharp 설치)
// www/js/appicon.js 의 LIST 를 읽어서 www/icon/ 에 번호-180.png·번호-192.png·번호.webp·번호.json·번호.html 을 만들어요
// 원본은 www/icon/번호-512.png (모서리는 네모난 그대로. 폰이 알아서 둥글게 잘라요)
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const WWW = path.join(__dirname, '../../www'), OUT = path.join(WWW, 'icon');
global.window = {};
require(path.join(WWW, 'js/appicon.js'));
const LIST = window.AppIcon.LIST;

const page = (x) => `<!DOCTYPE html>
<!-- node tools/app-icon/build.js 가 만든 파일이에요. 고칠 때는 build.js 를 고쳐 주세요 -->
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#3b2a1f">
  <meta name="robots" content="noindex">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="2048">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <link rel="manifest" href="./${x.id}.json">
  <link rel="apple-touch-icon" href="./${x.id}-180.png">
  <link rel="icon" href="./${x.id}-192.png">
  <title>2048</title>
  <script>
    (function (d) {
      if (navigator.standalone === true) d.classList.add('ios-app');
      if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) d.dataset.app = '1';
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) d.dataset.rm = '1';
    })(document.documentElement);
  </script>
  <link rel="stylesheet" href="../css/theme.css">
  <link rel="stylesheet" href="../css/app.css">
  <link rel="stylesheet" href="../css/game.css">
  <link rel="stylesheet" href="../css/install.css">
  <link rel="stylesheet" href="../css/appicon.css">
</head>
<body class="icp">
  <section class="screen screen--install active">
    <div class="topbar">
      <a class="topbar__back" href="../#settings">설정</a>
      <div class="topbar__title">앱 아이콘</div>
      <span class="topbar__space"></span>
    </div>
    <div class="wrap">
      <div class="card icp-top">
        <img src="./${x.id}.webp" alt="" width="128" height="128">
        <h2>${x.name}</h2>
        <p class="icp-web">이 화면에서 홈 화면에 추가하면 이 아이콘으로 생겨요.</p>
      </div>
      <div class="card icp-app">
        <h2>브라우저에서 열어 주세요</h2>
        <p>지금은 홈 화면 앱 안이라 추가할 수 없어요. 아이폰은 사파리, 갤럭시는 크롬이나 삼성 인터넷에서 열어 주세요.</p>
        <button class="btn btn--wide" type="button" id="icpOpen">브라우저로 열기</button>
        <button class="btn btn--sub btn--wide" type="button" id="icpCopy">주소 복사</button>
      </div>
      <div class="card icp-web">
        <h2>예전 아이콘은 나중에 지워요</h2>
        <ol class="icp-list">
          <li>두던 판이 있으면 예전 아이콘으로 열어서 먼저 끝내 주세요. 아이폰은 두던 판과 소리 같은 설정이 새 아이콘으로 넘어가지 않아요.</li>
          <li>아래 순서대로 <b>새 아이콘을 추가</b>해요.</li>
          <li>새 아이콘으로 열어 <b>로그인</b>하고, 설정에서 <b>알림</b>이 켜져 있는지 봐요.</li>
          <li>잘 되면 <b>예전 아이콘</b>을 길게 눌러 지워요.</li>
        </ol>
      </div>
      <div class="ins-status card icp-web" id="insStatus" hidden></div>
      <div class="card icp-web">
        <h2>내 폰 고르기</h2>
        <div class="chips ins-tabs" id="insTabs" role="tablist">
          <button class="chip" type="button" role="tab" data-ins="ios">아이폰</button>
          <button class="chip" type="button" role="tab" data-ins="samsung">삼성 인터넷</button>
          <button class="chip" type="button" role="tab" data-ins="chrome">크롬</button>
        </div>
        <p class="ins-lead" id="insLead"></p>
      </div>
      <ol class="ins-steps icp-web" id="insSteps"></ol>
    </div>
  </section>
  <div class="toast" id="toast" role="status"></div>
  <script src="../js/install.js"></script>
  <script>
    document.getElementById('icpOpen').addEventListener('click', function () { AppInstall.openBrowser(location.href); });
    document.getElementById('icpCopy').addEventListener('click', function () { AppInstall.copyUrl(); });
  </script>
</body>
</html>
`;

(async () => {
  const base = JSON.parse(fs.readFileSync(path.join(WWW, 'manifest.json'), 'utf8'));
  for (const x of LIST) {
    const src = path.join(OUT, `${x.id}-512.png`);
    // 256색으로 줄인 PNG (도트 그림이라 거의 티가 안 나고 용량은 훨씬 작아요). 설정 화면의 작은 그림은 webp
    const png = { palette: true, colours: 256, dither: .6, effort: 10, compressionLevel: 9 };
    const raw = fs.readFileSync(src);
    if (!(await sharp(raw).metadata()).paletteBitDepth) fs.writeFileSync(src, await sharp(raw).png(png).toBuffer());
    for (const s of [180, 192]) await sharp(raw).resize(s, s, { kernel: 'lanczos3' }).png(png).toFile(path.join(OUT, `${x.id}-${s}.png`));
    await sharp(raw).resize(192, 192, { kernel: 'lanczos3' }).webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, `${x.id}.webp`));
    const m = { id: `./icon-${x.id}`, ...base, start_url: `../?ic=${x.id}`, scope: '../',
      icons: [192, 512].map((s) => ({ src: `./${x.id}-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) };
    fs.writeFileSync(path.join(OUT, `${x.id}.json`), JSON.stringify(m, null, 2) + '\n');
    fs.writeFileSync(path.join(OUT, `${x.id}.html`), page(x));
  }
  console.log(`앱 아이콘 ${LIST.length}개를 만들었어요 → www/icon/`);
})();
