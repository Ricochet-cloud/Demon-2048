// 앱 설치 안내 — 홈 > 앱 설치 (#install). 아이폰(사파리)·삼성 인터넷·크롬에서 "홈 화면에 추가" 하는 법을 그림으로 보여줘요
// - 그림은 실제 화면 캡처가 아니라 여기서 직접 그린 간단한 SVG 예요 (폰 모양 + 누를 곳에 빛나는 동그라미)
// - 기기를 보고 맞는 탭을 먼저 열어요: 아이폰 → 아이폰, 삼성 인터넷 → 삼성 인터넷, 그 밖의 안드로이드 → 크롬
// - 이미 홈 화면 앱(standalone)이나 안드로이드 앱(APK)으로 열었으면 "이미 설치됨" 을 보여줘요
// - 카톡·인스타 같은 앱 안 브라우저면 "먼저 사파리/브라우저로 열기" 를 맨 위에 보여줘요 (거기선 홈 화면 추가가 안 돼요)
// - 안드로이드 크롬·삼성 인터넷이 설치를 허락하면(beforeinstallprompt) "바로 설치하기" 버튼이 생겨요
// - 설치 안 한 폰(아이폰·안드로이드)이면 홈 위에 "홈 화면에 추가해 주세요" 권고 카드를 띄워요 (#homeInstallNag)
//   ✕ 는 3일 동안 숨기고, '다시 안 보기'는 이 기기에서 계속 숨겨요 (localStorage game2048.installNag = 숨긴 시각 | 'never')
// - 누를 곳 동그라미는 천천히 깜빡여요. 동작 줄이기(html[data-rm='1'])면 깜빡이지 않아요 (css/install.css)
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ua = navigator.userAgent || '';
  const URL_ = 'https://ricochet-cloud.github.io/Demon-2048/';

  const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const isIos = () => /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = () => /Android/i.test(ua);
  const isSamsung = () => /SamsungBrowser/i.test(ua);
  const standalone = () => window.navigator.standalone === true || !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
  const installed = () => native() || standalone();
  // 앱 안 브라우저 (여기서는 홈 화면 추가가 안 되거나 메뉴가 없어요)
  const inApp = () => {
    if (/KAKAOTALK/i.test(ua)) return '카카오톡';
    if (/Instagram/i.test(ua)) return '인스타그램';
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return '페이스북';
    if (/NAVER\(inapp|NAVER/i.test(ua) && !/Whale/i.test(ua)) return '네이버';
    if (/Line\//i.test(ua)) return '라인';
    if (/DaumApps/i.test(ua)) return '다음';
    if (/everytimeApp/i.test(ua)) return '에브리타임';
    if (/Discord/i.test(ua)) return '디스코드';
    if (isIos() && /CriOS|FxiOS|EdgiOS|Whale/i.test(ua)) return '';   // 아이폰 크롬 등도 요즘은 공유 메뉴에서 추가돼요
    if (isAndroid() && /; wv\)/.test(ua)) return '앱';
    return '';
  };
  const guess = () => (isIos() ? 'ios' : isSamsung() ? 'samsung' : isAndroid() ? 'chrome' : 'ios');

  // ───────── 안드로이드: 바로 설치 ─────────
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; draw(); });
  window.addEventListener('appinstalled', () => { deferred = null; justInstalled = true; draw(); });
  let justInstalled = false;

  // ───────── 그림 ─────────
  // 폰 하나 (viewBox 120×210). body 는 화면 안에 들어갈 SVG 조각
  const INK = '#3b2a1f', SCR = '#f6efe4', BAR = '#e6dccd', TXT = '#7a6656', BLUE = '#2f7bf6', GREEN = '#34c759';
  const ring = (x, y, r) => `<circle class="ins-hl" cx="${x}" cy="${y}" r="${r || 11}"/><circle class="ins-hl2" cx="${x}" cy="${y}" r="${r || 11}"/>`;
  const page = (top) => `<g transform="translate(0 ${top || 0})">
      <rect x="22" y="40" width="76" height="34" rx="3" fill="#5a4030"/><text x="60" y="63" text-anchor="middle" font-size="17" font-weight="700" fill="#f0b95a">2048</text>
      <rect x="22" y="82" width="76" height="12" rx="2" fill="#c8662a"/>
      <rect x="22" y="99" width="76" height="12" rx="2" fill="#8a6244"/>
      <rect x="22" y="116" width="76" height="12" rx="2" fill="#8a6244"/>
      <rect x="22" y="133" width="76" height="12" rx="2" fill="#8a6244"/></g>`;
  const phone = (body) => `<svg class="ins-pic" viewBox="0 0 120 210" aria-hidden="true">
      <rect x="2" y="2" width="116" height="206" rx="18" fill="#1d1510" stroke="#f0b95a" stroke-width="2"/>
      <rect x="8" y="8" width="104" height="194" rx="13" fill="${SCR}"/>
      <rect x="46" y="12" width="28" height="7" rx="3.5" fill="#1d1510"/>
      <svg x="8" y="8" width="104" height="194" viewBox="8 8 104 194" overflow="hidden">${body}</svg></svg>`;
  const dim = `<rect x="8" y="8" width="104" height="194" fill="rgba(0,0,0,.28)"/>`;
  const sheet = (y) => `<rect x="8" y="${y}" width="104" height="${202 - y}" rx="10" fill="#fbf8f3"/><rect x="50" y="${y + 4}" width="20" height="3" rx="1.5" fill="#cfc4b6"/>`;
  const row = (y, label, icon, hi) => `<rect x="14" y="${y}" width="92" height="17" rx="4" fill="${hi ? '#fff' : '#efe8de'}" ${hi ? 'stroke="#f0b95a" stroke-width="1.5"' : ''}/>
      <text x="19" y="${y + 11.5}" font-size="7.5" fill="${hi ? INK : TXT}" font-weight="${hi ? 700 : 400}">${label}</text>${icon ? `<text x="100" y="${y + 12}" text-anchor="end" font-size="9" fill="${hi ? INK : TXT}">${icon}</text>` : ''}`;
  // 공유 아이콘 (네모 + 위 화살표)
  const shareIc = (x, y, c) => `<g fill="none" stroke="${c || BLUE}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M${x - 4} ${y - 1}h-1.5v8h11v-8H${x + 4}"/><path d="M${x} ${y + 3}v-9M${x - 3} ${y - 3}l3-3 3 3"/></g>`;
  const homeGrid = (hiX, hiY) => {
    const cols = ['#9fc7f0', '#f4b860', '#8fd19e', '#e58fb0', '#b9a4ff', '#7fd6d0', '#f08a7a', '#c9c09b', '#a0b4c8', '#e3c06a', '#9ad0e8', '#d7a6e0'];
    let s = `<rect x="8" y="8" width="104" height="194" fill="#4a6fa5"/><rect x="8" y="8" width="104" height="194" fill="url(#insSky)"/>`;
    s += `<defs><linearGradient id="insSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb37a" stop-opacity=".55"/><stop offset="1" stop-color="#3b2a6b" stop-opacity=".2"/></linearGradient></defs>`;
    let k = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = 17 + c * 23, y = 30 + r * 27;
      if (x === hiX && y === hiY) continue;
      s += `<rect x="${x}" y="${y}" width="17" height="17" rx="4.5" fill="${cols[k++ % cols.length]}" opacity=".9"/>`;
    }
    s += `<rect x="${hiX}" y="${hiY}" width="17" height="17" rx="4.5" fill="#3b2a1f" stroke="#f0b95a" stroke-width="1"/><text x="${hiX + 8.5}" y="${hiY + 11.5}" text-anchor="middle" font-size="6.2" font-weight="700" fill="#f0b95a">2048</text>`;
    s += `<text x="${hiX + 8.5}" y="${hiY + 24}" text-anchor="middle" font-size="5" fill="#fff">2048</text>`;
    s += `<rect x="16" y="176" width="88" height="20" rx="8" fill="rgba(255,255,255,.3)"/>`;
    return s + ring(hiX + 8.5, hiY + 8.5, 13);
  };
  // 아이폰 사파리(iOS 26 이후) 아래쪽 주소 막대: ‹ [주소] ⋯
  const safariBar = (hi) => `<rect x="8" y="170" width="104" height="32" fill="${SCR}"/>
      <circle cx="20" cy="184" r="8" fill="#fff" stroke="#e0d6c8"/><text x="20" y="187.5" text-anchor="middle" font-size="10" fill="${INK}">‹</text>
      <rect x="31" y="176" width="58" height="16" rx="8" fill="#fff" stroke="#e0d6c8"/><text x="60" y="187" text-anchor="middle" font-size="6.3" fill="${TXT}">🔒 ricochet-cloud…</text>
      <circle cx="100" cy="184" r="8" fill="#fff" stroke="#e0d6c8"/><text x="100" y="186.5" text-anchor="middle" font-size="10" font-weight="700" fill="${INK}">⋯</text>
      ${hi ? ring(100, 184, 10) : ''}`;
  // 삼성 인터넷 아래 도구 막대: ‹ › ⌂ ☆ ▢ ≡
  const sbTop = `<rect x="8" y="8" width="104" height="26" fill="#f3f3f7"/><rect x="14" y="16" width="92" height="14" rx="7" fill="#fff" stroke="#dcdce6"/><text x="22" y="26" font-size="6.3" fill="#666">ricochet-cloud.github.io</text>`;
  const sbBar = (hi) => `<rect x="8" y="182" width="104" height="20" fill="#f3f3f7"/>
      ${['‹', '›', '⌂', '☆', '▢', '≡'].map((t, i) => `<text x="${18 + i * 17}" y="${196}" text-anchor="middle" font-size="${t === '≡' ? 12 : 10}" font-weight="${t === '≡' ? 700 : 400}" fill="#444">${t}</text>`).join('')}
      ${hi ? ring(103, 192, 9) : ''}`;
  // 크롬(안드로이드) 위 주소 막대: ⌂ [주소] ▢ ⋮
  const chTop = (hi) => `<rect x="8" y="8" width="104" height="30" fill="#f1f3f4"/>
      <rect x="14" y="21" width="74" height="14" rx="7" fill="#fff" stroke="#dadce0"/><text x="20" y="31" font-size="6.3" fill="#5f6368">ricochet-cloud.git…</text>
      <rect x="92" y="23" width="9" height="9" rx="2" fill="none" stroke="#5f6368" stroke-width="1.2"/><text x="95.5" y="30.5" text-anchor="middle" font-size="6" fill="#5f6368">1</text>
      <g fill="#3c4043"><circle cx="107" cy="23.5" r="1.3"/><circle cx="107" cy="28" r="1.3"/><circle cx="107" cy="32.5" r="1.3"/></g>
      ${hi ? ring(106.5, 28, 8) : ''}`;

  const PIC = {
    // 아이폰
    i1: () => phone(page(4) + safariBar(false) + `<g transform="translate(60 150)"><circle r="13" fill="#fff" stroke="#e0d6c8"/><circle r="10" fill="none" stroke="${BLUE}" stroke-width="1.2"/><path d="M-4 4 L1.5 -1.5 L4 -4 L-1.5 1.5Z" fill="#ff3b30"/><path d="M-4 4 L-1.5 1.5 L1.5 -1.5Z" fill="${BLUE}"/></g>`),
    i2: () => phone(page(4) + safariBar(true)),
    i3: () => phone(page(4) + dim + `<rect x="44" y="70" width="64" height="96" rx="9" fill="#fbf8f3"/>
        <rect x="48" y="76" width="56" height="17" rx="4" fill="#fff" stroke="#f0b95a" stroke-width="1.5"/><text x="53" y="87.5" font-size="7.5" font-weight="700" fill="${INK}">공유</text>
        ${shareIc(96, 85, INK)}
        ${['북마크 추가', '읽기 목록', '탭 그룹', '페이지 찾기'].map((t, i) => `<text x="53" y="${108 + i * 15}" font-size="7" fill="${TXT}">${t}</text>`).join('')}
        ${ring(96, 84.5, 9)}` + safariBar(false)),
    i4: () => phone(page(0) + dim + sheet(60) + `
        <text x="14" y="78" font-size="7" font-weight="700" fill="${INK}">2048</text><text x="14" y="87" font-size="5.5" fill="${TXT}">ricochet-cloud.github.io</text>
        ${[0, 1, 2, 3].map((i) => `<circle cx="${22 + i * 25}" cy="102" r="8" fill="${['#8fd19e', '#f4b860', '#9fc7f0', '#e58fb0'][i]}"/>`).join('')}
        ${row(118, '복사', '⧉')}${row(138, '북마크 추가', '☆')}${row(158, '홈 화면에 추가', '⊞', true)}
        <text x="60" y="190" text-anchor="middle" font-size="6.3" fill="${BLUE}">더 보기 ⌄</text>
        ${ring(99, 166.5, 9)}`),
    i5: () => phone(sheet(18) + `
        <text x="16" y="38" font-size="7.5" fill="${BLUE}">취소</text><text x="60" y="38" text-anchor="middle" font-size="7.5" font-weight="700" fill="${INK}">홈 화면에 추가</text>
        <text x="104" y="38" text-anchor="end" font-size="7.5" font-weight="700" fill="${BLUE}">추가</text>
        <rect x="14" y="48" width="92" height="30" rx="6" fill="#fff"/><rect x="19" y="53" width="20" height="20" rx="5" fill="#3b2a1f"/><text x="29" y="66" text-anchor="middle" font-size="6.5" font-weight="700" fill="#f0b95a">2048</text>
        <text x="45" y="62" font-size="8" fill="${INK}">2048</text><text x="45" y="72" font-size="5.5" fill="${TXT}">ricochet-cloud.github.io</text>
        <rect x="14" y="84" width="92" height="20" rx="6" fill="#fff"/><text x="19" y="97" font-size="7" fill="${INK}">웹 앱으로 열기</text>
        <rect x="86" y="89" width="16" height="10" rx="5" fill="${GREEN}"/><circle cx="97" cy="94" r="4" fill="#fff"/>
        ${ring(96, 35, 10)}`),
    i6: () => phone(homeGrid(63, 84)),
    // 삼성 인터넷
    s1: () => phone(sbTop + page(6) + sbBar(false)),
    s2: () => phone(sbTop + page(6) + sbBar(true)),
    s3: () => phone(sbTop + page(6) + dim + sheet(96) + [['☆', '북마크'], ['⊕', '현재 페이지\n추가'], ['⤓', '다운로드'], ['⚙', '설정'], ['☾', '다크 모드'], ['⧉', '탭']].map(([ic, t], i) => {
      const x = 26 + (i % 3) * 34, y = 116 + Math.floor(i / 3) * 38;
      const lines = t.split('\n');
      return `<circle cx="${x}" cy="${y}" r="9" fill="${i === 1 ? '#fff' : '#eceaf2'}" ${i === 1 ? 'stroke="#f0b95a" stroke-width="1.5"' : ''}/><text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="10" fill="#555">${ic}</text>`
        + lines.map((l, j) => `<text x="${x}" y="${y + 17 + j * 7}" text-anchor="middle" font-size="5.6" fill="${i === 1 ? INK : TXT}" font-weight="${i === 1 ? 700 : 400}">${l}</text>`).join('');
    }).join('') + ring(60, 116, 13)),
    s4: () => phone(sbTop + page(6) + dim + sheet(104) + `<text x="16" y="124" font-size="7" font-weight="700" fill="${INK}">페이지 추가</text>
        ${row(132, '북마크', '☆')}${row(152, '빠른 실행', '▦')}${row(172, '홈 화면', '⌂', true)}${ring(99, 180.5, 9)}`),
    s5: () => phone(sbTop + page(6) + dim + `<rect x="16" y="66" width="88" height="80" rx="10" fill="#fbf8f3"/>
        <text x="24" y="82" font-size="7.5" font-weight="700" fill="${INK}">홈 화면에 추가</text>
        <rect x="24" y="90" width="18" height="18" rx="5" fill="#3b2a1f"/><text x="33" y="102" text-anchor="middle" font-size="6" font-weight="700" fill="#f0b95a">2048</text>
        <text x="48" y="102" font-size="7.5" fill="${INK}">2048</text>
        <text x="40" y="136" text-anchor="middle" font-size="7.5" fill="${TXT}">취소</text><text x="80" y="136" text-anchor="middle" font-size="7.5" font-weight="700" fill="#3e6ae1">추가</text>
        ${ring(80, 133, 11)}` + sbBar(false)),
    s6: () => phone(homeGrid(63, 84)),
    // 크롬
    c1: () => phone(chTop(false) + page(8)),
    c2: () => phone(chTop(true) + page(8)),
    c3: () => phone(chTop(false) + page(8) + `<rect x="48" y="14" width="62" height="130" rx="6" fill="#fff" stroke="#e3e3e3"/>
        ${['새 탭', '새 시크릿 탭', '기록', '다운로드', '북마크', '공유…', '홈 화면에 추가', '설정'].map((t, i) => {
          const hi = i === 6, y = 30 + i * 15;
          return (hi ? `<rect x="50" y="${y - 10}" width="58" height="14" rx="3" fill="#fff6e3" stroke="#f0b95a" stroke-width="1.3"/>` : '')
            + `<text x="55" y="${y}" font-size="6.6" fill="${hi ? INK : '#3c4043'}" font-weight="${hi ? 700 : 400}">${t}</text>`;
        }).join('')}${ring(101, 120, 8)}`),
    c4: () => phone(chTop(false) + page(8) + dim + `<rect x="16" y="66" width="88" height="80" rx="10" fill="#fff"/>
        <text x="24" y="82" font-size="7.5" font-weight="700" fill="#202124">앱 설치</text>
        <rect x="24" y="90" width="18" height="18" rx="5" fill="#3b2a1f"/><text x="33" y="102" text-anchor="middle" font-size="6" font-weight="700" fill="#f0b95a">2048</text>
        <text x="48" y="98" font-size="7.5" fill="#202124">2048</text><text x="48" y="107" font-size="5.3" fill="#5f6368">ricochet-cloud.github.io</text>
        <text x="58" y="136" text-anchor="middle" font-size="7.5" fill="#1a73e8">취소</text>
        <rect x="70" y="127" width="28" height="13" rx="6.5" fill="#1a73e8"/><text x="84" y="136" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">설치</text>
        ${ring(84, 133.5, 12)}`),
    c5: () => phone(homeGrid(63, 84))
  };

  // ───────── 단계 글 ─────────
  const GUIDE = {
    ios: {
      tab: '아이폰',
      lead: '아이폰은 <b>사파리</b>에서만 추가할 수 있어요. 아래 순서대로 천천히 따라 해 보세요.',
      steps: [
        ['i1', '사파리로 열기', '이 게임 주소를 <b>사파리</b>(파란 나침반 아이콘)로 열어 주세요. 카톡에서 눌렀다면 아래 "카톡에서 열었다면"을 먼저 봐 주세요.'],
        ['i2', '<b>···</b> 버튼 누르기', '화면 아래 주소창 오른쪽의 <b>···</b>(점 세 개)를 눌러요. 아래 가운데에 <b>공유</b> 버튼(네모에 위 화살표)이 바로 보이는 폰은 그걸 눌러도 돼요.'],
        ['i3', '<b>공유</b> 누르기', '나온 메뉴에서 <b>공유</b>를 눌러요.'],
        ['i4', '<b>홈 화면에 추가</b> 누르기', '아래로 조금 내리면 <b>홈 화면에 추가</b>가 있어요. 안 보이면 <b>더 보기</b>를 눌러 찾아요.'],
        ['i5', '오른쪽 위 <b>추가</b> 누르기', '<b>웹 앱으로 열기</b>가 켜진(초록) 그대로 두고, 오른쪽 위 <b>추가</b>를 눌러요.'],
        ['i6', '홈 화면의 <b>2048</b>로 열기', '홈 화면에 생긴 <b>2048</b> 아이콘으로 열면 끝! 앞으로는 사파리 말고 이 아이콘으로 들어와 주세요.']
      ]
    },
    samsung: {
      tab: '삼성 인터넷',
      lead: '갤럭시 기본 브라우저 <b>삼성 인터넷</b>(보라색 행성 아이콘) 기준이에요.',
      steps: [
        ['s1', '삼성 인터넷으로 열기', '이 게임 주소를 <b>삼성 인터넷</b>으로 열어 주세요.'],
        ['s2', '아래 오른쪽 <b>≡</b> 누르기', '화면 맨 아래 오른쪽의 <b>≡</b>(줄 세 개) 메뉴를 눌러요. 주소창에 <b>설치</b> 아이콘(아래 화살표)이 보이면 그걸 눌러 바로 설치해도 돼요.'],
        ['s3', '<b>현재 페이지 추가</b> 누르기', '메뉴에서 <b>현재 페이지 추가</b>(＋ 동그라미)를 눌러요. 안 보이면 메뉴를 옆으로 넘기거나 위로 올려 찾아요.'],
        ['s4', '<b>홈 화면</b> 고르기', '어디에 추가할지 묻는 목록에서 <b>홈 화면</b>을 눌러요.'],
        ['s5', '<b>추가</b> 누르기', '이름이 <b>2048</b>인지 보고 <b>추가</b>를 눌러요. "자동으로 추가" 같은 말이 나오면 그것도 <b>추가</b>.'],
        ['s6', '홈 화면의 <b>2048</b>로 열기', '바탕화면에 생긴 <b>2048</b> 아이콘으로 열면 끝!']
      ]
    },
    chrome: {
      tab: '크롬',
      lead: '갤럭시·안드로이드에서 <b>크롬</b>을 쓴다면 이렇게 해요.',
      steps: [
        ['c1', '크롬으로 열기', '이 게임 주소를 <b>크롬</b>으로 열어 주세요.'],
        ['c2', '오른쪽 위 <b>⋮</b> 누르기', '주소창 오른쪽 끝의 <b>⋮</b>(세로 점 세 개)를 눌러요.'],
        ['c3', '<b>홈 화면에 추가</b> 누르기', '메뉴에서 <b>홈 화면에 추가</b>를 눌러요. 폰에 따라 <b>앱 설치</b>라고 나올 수도 있어요.'],
        ['c4', '<b>설치</b> 누르기', '나온 창에서 <b>설치</b>(또는 <b>추가</b>)를 눌러요.'],
        ['c5', '홈 화면의 <b>2048</b>로 열기', '바탕화면에 생긴 <b>2048</b> 아이콘으로 열면 끝!']
      ]
    }
  };

  let tab = '';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function drawSteps() {
    const g = GUIDE[tab], box = $('insSteps'); if (!g || !box) return;
    document.querySelectorAll('#insTabs [data-ins]').forEach((b) => { b.classList.toggle('on', b.dataset.ins === tab); b.setAttribute('aria-selected', b.dataset.ins === tab ? 'true' : 'false'); });
    $('insLead').innerHTML = g.lead;
    box.innerHTML = g.steps.map(([pic, title, text], i) => `<li class="ins-step">
        <div class="ins-step__pic">${PIC[pic]()}</div>
        <div class="ins-step__txt"><span class="ins-step__no">${i + 1}</span><h3>${title}</h3><p>${text}</p></div></li>`).join('');
  }

  function drawStatus() {
    const st = $('insStatus'); if (!st) return;
    const app = inApp(), done = installed() || justInstalled;
    let h = '';
    if (done) {
      h = `<div class="ins-state ins-state--ok"><b>✓ 이미 설치됐어요</b><p>${native() ? '안드로이드 앱으로 쓰고 있어요.' : '지금 홈 화면 앱으로 열려 있어요.'} 친구에게 설치 방법을 알려줄 때 아래 그림을 보여 주세요.</p></div>`;
    } else if (app) {
      const ios = isIos();
      h = `<div class="ins-state ins-state--warn"><b>먼저 ${ios ? '사파리' : '브라우저'}로 열어 주세요</b>
        <p>지금은 <b>${esc(app)}</b> 안에서 열려 있어서 홈 화면에 추가할 수 없어요. ${ios
          ? '아래 버튼을 누르거나, 오른쪽 아래 <b>···</b>(또는 공유) → <b>Safari로 열기</b>를 눌러요.'
          : '아래 버튼을 누르거나, 오른쪽 위 <b>⋮</b> → <b>다른 브라우저로 열기</b>를 눌러요.'}</p>
        <div class="ins-btns"><button class="btn" type="button" id="insOpenOut">${ios ? '사파리로 열기' : '브라우저로 열기'}</button><button class="btn btn--sub" type="button" id="insCopy">주소 복사</button></div></div>`;
    } else if (deferred) {
      h = `<div class="ins-state ins-state--go"><b>이 폰은 바로 설치할 수 있어요</b><p>버튼 하나면 끝나요. 안 되면 아래 순서대로 해 주세요.</p>
        <button class="btn btn--wide" type="button" id="insNow">바로 설치하기</button></div>`;
    }
    st.innerHTML = h;
    st.hidden = !h;
    const out = $('insOpenOut'), cp = $('insCopy'), now = $('insNow');
    if (out) out.addEventListener('click', openOutside);
    if (cp) cp.addEventListener('click', copyUrl);
    if (now) now.addEventListener('click', async () => {
      const d = deferred; if (!d) return;
      deferred = null;
      try { d.prompt(); const r = await d.userChoice; if (r && r.outcome === 'accepted') justInstalled = true; } catch (e) { /* 무시 */ }
      draw();
    });
    // 이미 설치됐으면 "왜 설치하나요" 대신 짧게
    const why = $('insWhy'); if (why) why.hidden = done;
  }

  function here() { return location.href.split('#')[0] || URL_; }
  function openOutside() {
    const u = here();
    if (/KAKAOTALK/i.test(ua)) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u); return; }
    if (isAndroid()) {
      const pkg = isSamsung() ? 'com.sec.android.app.sbrowser' : 'com.android.chrome';
      location.href = 'intent://' + u.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=' + pkg + ';end';
      return;
    }
    copyUrl();
  }
  function copyUrl() {
    const u = here();
    const ok = () => toast('주소를 복사했어요. 사파리(또는 브라우저) 주소창에 붙여 넣어 주세요.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok).catch(() => window.prompt('이 주소를 길게 눌러 복사해 주세요', u));
    else window.prompt('이 주소를 길게 눌러 복사해 주세요', u);
  }
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3200); }

  // 홈 메뉴 버튼 아래 작은 글씨
  function drawMenu() {
    const b = document.querySelector('.menu [data-go="install"]'), sub = $('homeInstall');
    if (!b) return;
    b.hidden = native();   // 안드로이드 앱(APK)은 이미 앱이라 숨겨요
    if (sub) sub.textContent = installed() || justInstalled ? '✓ 설치됨' : '홈 화면에 추가하기';
  }

  // ───────── 홈 권고 카드 ─────────
  const NAG = 'game2048.installNag', NAG_DAYS = 3;
  const nagOff = () => { try { const v = localStorage.getItem(NAG); return v === 'never' || (v && Date.now() - +v < NAG_DAYS * 864e5); } catch (e) { return false; } };
  const nagSet = (v) => { try { localStorage.setItem(NAG, v); } catch (e) { /* 이번 화면에서만 닫혀요 */ } };
  function drawNag() {
    const box = $('homeInstallNag'); if (!box) return;
    const show = !installed() && !justInstalled && (isIos() || isAndroid()) && !nagOff();
    box.hidden = !show;
    if (!show) { box.textContent = ''; return; }
    const ios = isIos(), app = inApp();
    const text = app
      ? `지금은 ${esc(app)} 안에서 열려 있어요. ${ios ? '사파리' : '브라우저'}로 열어 홈 화면에 추가하면 앱처럼 쓸 수 있어요.`
      : ios ? '홈 화면에 추가하면 앱처럼 아이콘으로 바로 들어오고, <b>듀얼·토너먼트 알림</b>도 받을 수 있어요. (아이폰은 홈 화면 앱에서만 알림이 와요)'
        : '홈 화면에 추가하면 앱처럼 아이콘으로 바로 들어오고, 주소창 없이 화면을 넓게 써요.';
    const main = app ? `<button class="btn homealert__btn" type="button" data-nag="out">${ios ? '사파리로 열기' : '브라우저로 열기'}</button>`
      : deferred ? '<button class="btn homealert__btn" type="button" data-nag="now">바로 설치하기</button>' : '';
    box.innerHTML = `<div class="card homealert homealert--install">
        <div class="homealert__head"><span class="homealert__tag">앱 설치</span><button class="homealert__x" type="button" data-nag="x" aria-label="3일 동안 닫기">✕</button></div>
        <h2>홈 화면에 2048을 추가해 주세요</h2><p>${text}</p>
        <div class="nag-btns">${main}<button class="btn btn--sub homealert__btn" type="button" data-go="install">설치 방법 보기</button></div>
        <button class="nag-never" type="button" data-nag="never">다시 안 보기</button></div>`;
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('#homeInstallNag [data-nag]'); if (!b) return;
    const k = b.dataset.nag;
    if (k === 'x') { nagSet(String(Date.now())); drawNag(); toast('3일 뒤에 다시 알려 드릴게요. 홈 > 앱 설치에서 언제든 볼 수 있어요.'); }
    else if (k === 'never') { nagSet('never'); drawNag(); toast('이제 안 띄울게요. 홈 > 앱 설치에서 언제든 볼 수 있어요.'); }
    else if (k === 'out') openOutside();
    else if (k === 'now' && deferred) {
      const d = deferred; deferred = null;
      try { d.prompt(); const r = await d.userChoice; if (r && r.outcome === 'accepted') justInstalled = true; } catch (err) { /* 무시 */ }
      draw();
    }
  });

  function draw() { drawStatus(); drawMenu(); drawNag(); }

  document.querySelectorAll('#insTabs [data-ins]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.ins; drawSteps(); }));
  window.addEventListener('screenchange', (e) => {
    drawMenu();
    if (e.detail === 'home') drawNag();
    if (e.detail !== 'install') return;
    if (!tab) tab = guess();
    drawSteps(); drawStatus();
  });
  tab = guess(); drawSteps(); draw();

  window.AppInstall = { installed, guess, inApp, isIos, standalone };
})();
