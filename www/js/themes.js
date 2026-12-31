// 타일 테마 (타일 그림 세트) — 목록은 js/shopdata.js 에 있고, 여기서는 그 목록으로 테마를 만들어요
// - values: 이 테마에 그림이 있는 타일 숫자 (shopdata 의 max 까지의 2의 거듭제곱, 이 범위를 넘는 타일은 big.webp)
// - full: true 면 그림이 타일 전체를 채우고 숫자는 아래쪽에 겹쳐서 나와요 (false 는 아래 띠에 숫자가 있는 그림)
// - names: 도감에 보이는 이름 (없으면 숫자만)
// - plain: true 면 그림 없이 숫자만 있는 색깔 타일 (도감에는 나오지 않아요)
// - hanja: true 면 plain 타일의 숫자를 한자 수사로 써요 (二·四·八 … 二千四十八, 구석에 작은 아라비아 숫자)
// - seq: 있으면 수사 대신 2부터 차례로 이 글자들을 한 글자씩 (마지막 글자는 그 위 모든 타일)
// '기본' 분류 = 그림 없는 숫자 타일들(기본 숫자·한자 숫자). 처음 쓰는 사람의 기본값은 '기본 숫자'(plain)예요.
//   12귀월(id default)은 이름만 default 라 그대로 두고 분류는 '귀멸'로 보여요. 원래 쓰던 사람은 계속 12귀월이에요.
// 도감은 따로 저장하지 않고 '최고 타일' 에서 계산해요 (큰 타일을 만들려면 작은 타일을 모두 거쳐야 하니까요)
(() => {
  'use strict';

  const KEY = 'game2048.theme.v1';
  const pow = (max) => { const a = []; for (let n = 2; n <= max; n *= 2) a.push(n); return a; };

  // 테마 목록은 js/shopdata.js (window.SHOP.themes) 에 있어요 — 새 테마는 거기에 한 줄 추가하고 이미지 폴더를 넣으면 돼요
  const LIST = ((window.SHOP && window.SHOP.themes) || []).map((t) => Object.assign({}, t, { values: t.plain ? [] : pow(t.max) }));
  if (!LIST.length) LIST.push({ id: 'default', name: '12귀월', desc: '', dir: './images/', full: false, values: pow(16384), names: {}, bigName: '', cat: '귀멸' });
  // 앱에 들어 있는 기본 타일 (shopdata 에 없어도 항상 있어요 — 무료, 그림 없음)
  const BUILTIN = [
    { id: 'plain', name: '기본 숫자', desc: '그림 없이 숫자만 보이는 깔끔한 타일이에요', cat: '기본', dir: '', full: false, plain: true, bigName: '' },
    { id: 'hanja-num', name: '한자 숫자', desc: '숫자를 한자로 써요. 二·四·八 … 二千四十八까지 읽을 수 있을까요?', cat: '기본', dir: '', full: false, plain: true, hanja: true, bigName: '' },
    // 한자 순서: 2부터 한 칸씩 一二三 … 十, 2048부터 요일 月火水木金土 (65536 = 土), 그 위는 모두 日
    { id: 'hanja-seq', name: '한자 순서', desc: '一부터 十까지, 그다음은 月火水木金土 요일 순서로 한 글자씩 올라가요', cat: '기본', dir: '', full: false, plain: true, hanja: true, seq: '一二三四五六七八九十月火水木金土日', bigName: '' },
    // 내 몬스터 타일 (12/31, js/montile.js): 가진 몬스터를 숫자마다 골라 넣어요. 빈칸은 기본 숫자. off = 목록에는 안 나오고 프로필 > 타일 탭 맨 위 칸에서 골라요
    { id: 'mon', name: '내 몬스터 타일', desc: '내가 모은 몬스터가 타일에 나와요', cat: '기본', dir: '', full: false, plain: true, mon: true, off: true, bigName: '' }
  ];
  BUILTIN.forEach((b) => { if (!LIST.some((t) => t.id === b.id)) LIST.push(Object.assign({ values: [], names: {} }, b)); });
  LIST.forEach((t) => { if (t.id === 'default' && t.cat === '기본') t.cat = '귀멸'; });   // 12귀월은 그림 테마라 '귀멸' 분류로
  // 기본 타일을 목록 맨 앞에 (상점·프로필 '전체' 에서도 먼저 보여요)
  LIST.sort((a, b) => (b.plain ? 1 : 0) - (a.plain ? 1 : 0));

  const DEFAULT_ID = 'plain';
  const byId = (id) => LIST.find((t) => t.id === id) || LIST.find((t) => t.id === DEFAULT_ID) || LIST[0];
  let currentId = DEFAULT_ID;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) currentId = byId(saved).id;
    else if (localStorage.getItem('game2048.v1')) {   // 기본값이 바뀌기 전부터 쓰던 사람 (테마를 한 번도 안 바꿨으면 12귀월을 보고 있었어요)
      currentId = byId('default').id; localStorage.setItem(KEY, currentId);
    }
  } catch (e) { /* 저장소를 못 써도 기본 테마로 동작 */ }

  // ---- 한자 수사 ----
  // 2 → 二, 16 → 十六, 128 → 百二十八, 1024 → 千二十四, 16384 → 一万六千三百八十四
  // (일·한 공통 표기: 十·百·千 앞의 一 은 생략, 万 앞은 一万)
  const D = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const four = (x) => {   // 0 ≤ x < 10000 → [천·백 부분, 십·일 부분]
    let hi = '', lo = '';
    [[1000, '千'], [100, '百']].forEach(([u, ch]) => { const d = Math.floor(x / u) % 10; if (d) hi += (d === 1 ? '' : D[d]) + ch; });
    const t = Math.floor(x / 10) % 10; if (t) lo += (t === 1 ? '' : D[t]) + '十';
    lo += D[x % 10];
    return [hi, lo];
  };
  // 타일 안 줄: [만 단위] / [천·백] / [십·일] — 빈 줄은 빼고, 100 미만은 한 줄
  function hanjaLines(n) {
    n = Math.floor(n); if (!(n > 0)) return ['〇'];
    const lines = [];
    const man = Math.floor(n / 1e4);
    if (man) { const [h, l] = four(man % 1e4); lines.push((man === 1 ? '一' : h + l) + '万'); }
    four(n % 1e4).forEach((x) => { if (x) lines.push(x); });
    return lines;
  }
  const hanja = (n) => hanjaLines(n).join('');

  function apply() {
    const t = byId(currentId), d = document.documentElement.dataset;
    d.theme = currentId; d.full = t.full ? '1' : '0';
    d.plain = t.plain ? '1' : '0';   // 그림 없는 기본 타일 색 (game.css [data-plain="1"])
    d.mt = t.mon ? '1' : '0';        // 내 몬스터 타일 (montile.css)
    d.hz = t.hanja ? '1' : '0';      // 한자 타일 (game.css 에서 타일 폭에 맞춰 글자 크기)
  }
  apply();

  window.AppThemes = {
    list: LIST,
    byId,
    get() { return byId(currentId); },
    set(id) {
      currentId = byId(id).id;
      try { localStorage.setItem(KEY, currentId); } catch (e) { /* 무시 */ }
      apply();
      window.dispatchEvent(new CustomEvent('themechange', { detail: currentId }));
    },
    // 타일 숫자 → 그림 주소 (그림이 없으면 null → 색깔 타일)
    imgOf(v, theme) {
      const t = theme || byId(currentId);
      const q = t.ver ? '?v=' + t.ver : '';   // 그림을 바꾸면 ver 가 올라가서 옛 그림이 캐시에 남지 않아요
      if (t.values.includes(v)) return t.dir + v + '.webp' + q;
      if (v > t.values[t.values.length - 1]) return t.dir + 'big.webp' + q;
      return null;
    },
    // 타일 글자 쓰기: 보통은 숫자, 한자 숫자 테마면 한자 (span = 타일 안 글자 칸)
    face(span, v, theme) {
      const t = theme || byId(currentId), mt = window.AppMonTile;
      if (mt) { if (t.mon) { if (mt.face(span, v, t)) { span.classList.remove('hz'); span.style.removeProperty('--hzk'); return; } } else mt.clear(span); }
      if (!t.hanja) { span.textContent = v; span.classList.remove('hz'); span.style.removeProperty('--hzk'); return; }
      const k = Math.round(Math.log2(v)) - 1;   // 2 → 0, 4 → 1 …
      const lines = t.seq ? [t.seq[Math.max(0, Math.min(k, t.seq.length - 1))]] : hanjaLines(v), w = Math.max(...lines.map((l) => l.length));
      span.textContent = lines.join('\n');
      const n = document.createElement('small'); n.className = 'hzn'; n.textContent = v; span.appendChild(n);   // 구석 작은 숫자 (::after 는 연말 눈 모자가 써요)
      span.classList.add('hz');
      // 글자 크기 = 타일 폭에 대한 비율 (글자 수·줄 수가 많을수록 작게)
      span.style.setProperty('--hzk', Math.min(0.6, 0.74 / w, 0.62 / lines.length).toFixed(3));
    },
    hanja,
    hanjaLines,
    defaultId: DEFAULT_ID,
    // 도감에 보여 줄 테마 (그림 없는 테마를 쓰고 있으면 그림이 있는 첫 테마)
    dexTheme() { const t = byId(currentId); return t.plain ? LIST.find((x) => !x.plain) : t; },
    // 지금까지 만든 타일들 (최고 타일 이하의 2의 거듭제곱은 전부 만든 것)
    discovered(bestTile, theme) {
      const t = theme || byId(currentId);
      return t.values.filter((v) => v <= (bestTile || 0));
    }
  };
})();
