// 상태 메시지 말풍선 색 (1/1). 프로필 > 정보 탭 '상태 메시지' 카드에서 골라요. 무료
// - 저장: 내 문서 owned 에 'bub:<색 6자리>' 표시 하나 (예: bub:ffc2d4). 없으면 기본 색. 카드 테두리의 'eq:' 처럼 보안 규칙을 바꾸지 않아도 돼요
// - 보이는 곳: 프로필 내 카드 · 우리 기록(홈 작은 카드 포함) · 친구 방 · 프로필 투표 · 상점 입혀 보기. 그리는 쪽에서 paint(말풍선, owned) 만 불러요
// - 글자색은 바탕 밝기를 보고 더 잘 읽히는 쪽(진한 갈색/흰색)으로 저절로 정해요
(() => {
  'use strict';
  const COLORS = [
    ['fff3df', '크림'], ['ffc2d4', '벚꽃'], ['ff8a7a', '산호'], ['ffb35c', '귤'], ['ffe27a', '레몬'],
    ['b9e58a', '새싹'], ['8fe0c8', '민트'], ['9fd4ff', '하늘'], ['c9b6ff', '라벤더'],
    ['c2332f', '빨강'], ['1f7a4d', '숲'], ['2f5fc4', '파랑'], ['7a3fb8', '보라'], ['17130f', '먹']
  ];
  const INK = '#17100b', SNOW = '#ffffff', RE = /^bub:([0-9a-f]{6})$/;
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

  // 가진 것 목록에서 말풍선 색 ('' 이면 기본)
  const of = (owned) => { for (const x of owned || []) { const m = RE.exec(String(x)); if (m) return m[1]; } return ''; };
  // 밝기(0~1, WCAG)로 대비를 재서 글자색을 골라요
  function lum(hex) {
    const [r, g, b] = [0, 2, 4].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const inkOn = (hex) => { const l = lum(hex), k = lum(INK.slice(1)); return (l + 0.05) / (k + 0.05) >= 1.05 / (l + 0.05) ? INK : SNOW; };
  function tint(node, hex) {
    node.classList.toggle('bubc', !!hex);
    if (hex) { node.style.setProperty('--bub', '#' + hex); node.style.setProperty('--bubt', inkOn(hex)); }
    else { node.style.removeProperty('--bub'); node.style.removeProperty('--bubt'); }
    return node;
  }
  const paint = (node, owned) => tint(node, of(owned));

  // ---------- 색 고르기 ----------
  const G = () => window.AppGold;
  let draft = null, want = null, busy = false, timer = 0;   // draft: 저장이 끝나기 전에 먼저 보여 줄 색
  const now = () => (draft != null ? draft : of(G().ownedList()));
  const say = (t, good) => { const m = $('bubMsg'); m.className = 'form-err' + (good ? ' form-ok' : ''); m.textContent = t; };

  // 빠르게 여러 번 눌러도 한 번에 하나씩, 마지막에 고른 색이 남아요
  async function flush() {
    if (busy) return;
    busy = true;
    try {
      while (want != null) { const c = want; want = null; await G().setBubble(c); }
      draft = null; say('바꿨어요. 친구에게도 이 색으로 보여요.', true);
    } catch (e) { want = null; draft = null; say(e && e.user ? e.message : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
    busy = false; render();
  }
  function choose(hex, wait) {
    draft = want = hex; say(''); render();
    clearTimeout(timer); timer = setTimeout(flush, wait || 0);
  }

  function build(box) {
    box.append(el('h3', 'bubpick__h', '말풍선 색'));
    const pv = el('div', 'bubpick__pv'); pv.append(el('span', 'rank__bio', '')); pv.firstChild.id = 'bubPv'; box.append(pv);
    const grid = el('div', 'bubpick__grid'); grid.id = 'bubGrid';
    const cell = (hex, name) => {
      const b = el('button', 'bubpick__c' + (hex ? '' : ' bubpick__c--def')); b.type = 'button'; b.dataset.c = hex;
      b.setAttribute('aria-label', '말풍선 색 ' + name); b.title = name;
      if (hex) tint(b, hex); else b.textContent = '기본';
      b.addEventListener('click', () => choose(hex)); grid.append(b);
    };
    cell('', '기본'); COLORS.forEach(([h, n]) => cell(h, n));
    box.append(grid);
    const own = el('label', 'bubpick__own'), inp = el('input'); inp.type = 'color'; inp.id = 'bubOwn'; inp.setAttribute('aria-label', '말풍선 색 직접 고르기');
    own.id = 'bubOwnBox'; own.append(el('i', 'bubpick__dot'), el('span', '', '원하는 색 직접 고르기'), inp);
    inp.addEventListener('input', () => choose(inp.value.slice(1).toLowerCase(), 500));   // 색판을 끄는 동안은 미리보기만, 멈추면 저장
    box.append(own);
    const m = el('p', 'form-err'); m.id = 'bubMsg'; m.setAttribute('role', 'status'); box.append(m);
    $('bioInput').addEventListener('input', preview);
  }
  function preview() {
    const p = $('bubPv'); if (!p) return;
    p.textContent = $('bioInput').value.trim() || '상태 메시지를 쓰면 이렇게 보여요'; tint(p, now());
  }
  function render() {
    const box = $('bubPick'); if (!box) return;
    if (!box.firstChild) build(box);
    const c = now(), mine = !!c && !COLORS.some(([h]) => h === c);
    box.querySelectorAll('.bubpick__c').forEach((b) => { const on = b.dataset.c === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('bubOwnBox').classList.toggle('on', mine); tint($('bubOwnBox').firstChild, mine ? c : '');
    if (document.activeElement !== $('bubOwn')) $('bubOwn').value = '#' + (c || 'ffc2d4');
    preview();
  }

  window.AppBubble = { COLORS, of, paint, render };
})();
