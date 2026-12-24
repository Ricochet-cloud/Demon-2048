// 챔피언 안내서 (12/18, 사용자 아이디어) — 결투장 챔피언·파트너 몬스터·세계관을 좌우로 넘겨 읽는 책
// 쪽: 표지 → 세계관 3쪽 → 챔피언 14쪽(CHAMPS 순서) → 마지막 쪽(14명 모두 격파) → 부록(타입 상성)
// 모든 쪽은 처음부터 읽을 수 있고, 챔피언을 처음 이기면 그 쪽의 '숨은 이야기'와 금색 도장이 열려요 (arena.js beaten() = owned mab:)
// 표지 그림 images/arena/book-cover.webp (사용자 GPT 그림, 원본 1024×1536) 의 둥근 고리 14개에 이긴 챔피언 얼굴이 채워져요 (RING)
// 글은 Claude Doc '별빛 콜로세움 챔피언 안내서 (글 초안)' 그대로 (12/18 사용자 확인)
(() => {
  'use strict';

  const A = () => window.AppArena, M = () => window.AppMonster;
  const $ = (id) => document.getElementById(id);
  const reduce = () => !!(window.AppMotion && window.AppMotion.reduce());
  const sfx = (n) => { try { if (window.AppSound) window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ============ 글 ============
  const LORE = [
    { ch: '제1장', t: '별빛 콜로세움', pic: 'stage', p: [
      '아주 먼 옛날, 하늘에서 숫자 하나가 별이 되어 떨어졌어요. 별이 떨어진 자리에는 금빛 문양이 새겨졌고, 사람들은 그 둘레에 원형 경기장을 세웠어요. 그곳이 별빛 콜로세움이에요.',
      '밤이 되면 바닥의 금빛 문양이 은은하게 빛나요. 이 빛 위에서 싸운 몬스터는 조금씩 강해진다고 전해져요. 그래서 세상의 합수사들은 언젠가 이 무대에 서는 날을 꿈꿔요.',
      '콜로세움은 가장 뛰어난 합수사 14명을 챔피언으로 모셔요. 챔피언마다 자기를 상징하는 숫자 타일이 있어요. 가장 작은 2의 그린부터 끝을 알 수 없는 레드까지예요.'
    ], note: '합수사(合數師): 숫자를 합쳐 몬스터와 마음을 잇는 사람' },
    { ch: '제2장', t: '숫자 타일과 몬스터', pic: 'grow', p: [
      '몬스터는 숫자를 먹고 자라요. 두 숫자가 하나로 합쳐지는 순간 작은 빛이 튀는데, 그 빛을 \'수의 기운\'이라고 불러요. 합수사가 판을 밀어 숫자를 합칠 때마다 곁에 있는 몬스터가 그 기운을 받아먹어요.',
      '기운이 충분히 쌓이면 몬스터는 알을 깨고, 2단으로, 마지막엔 3단으로 진화해요. 같은 기운을 오래 나눠 먹은 합수사와 몬스터는 말없이도 서로의 마음을 알아요. 챔피언과 파트너가 그런 사이예요.',
      '매주 월요일 새벽 여섯 시, 콜로세움의 큰 종이 울리면 \'별의 제비뽑기\'로 챔피언들의 순서가 새로 정해져요. 다만 N과 레드는 늘 마지막 두 자리를 지켜요. 별이 처음 떨어지던 날 그 자리를 맡았다는 이야기가 있어요.'
    ] },
    { ch: '제3장', t: '폭주 몬스터', pic: 'rage', p: [
      '수의 기운을 너무 많이, 너무 빨리 먹으면 몬스터는 스스로를 다스리지 못해요. 온몸이 분홍빛으로 부풀고, 눈앞의 모든 것을 향해 달려들어요. 이것을 폭주라고 해요.',
      '폭주한 몬스터는 혼자 힘으로는 잠재울 수 없어요. 그래서 폭주 몬스터가 나타나면 합수사들이 함께 모여 힘을 나눠 싸우고, 챔피언들은 곁에서 응원해요. 잠든 몬스터는 다시 순한 얼굴로 돌아가요.',
      '합수사가 마음을 다해 부르면, 파트너 몬스터는 폭주의 힘을 잠시 빌려 쓸 수 있어요. 한 판에 단 한 번, 20초 동안이에요. 마음이 이어져 있지 않으면 절대 쓸 수 없는 힘이에요.'
    ] }
  ];
  // CHAMPS 순서 (arena.js). 명대사는 CHAMPS say.hi 를 그대로 써요
  const CH = [
    { nick: '한발 앞선 라이벌', me: '늘 남보다 먼저 도착해야 직성이 풀려요. 지는 건 싫어하지만 진 다음 날엔 누구보다 먼저 연습장에 나와요.',
      meet: '소나기 오던 날, 번개를 맞고 겁먹은 새끼 늑대를 그린이 품에 안고 뛰었어요. 그날부터 늑대는 그린보다 한 걸음 앞에서 달려요.',
      fight: '빠른 공격으로 몰아붙여요. 물 타입은 번개에 약하니 조심해요.',
      secret: '그린이 가장 작은 숫자 2를 고른 건 "2는 합치면 뭐든 될 수 있으니까"래요.' },
    { nick: '구름을 가르는 용술사', me: '말수가 적고 엄해요. 하지만 용을 대할 때만큼은 목소리가 한없이 부드러워져요.',
      meet: '폭포 아래 잎사귀 위에서 떨고 있던 애벌레를 3년 동안 돌봤어요. 어느 아침 애벌레는 푸른 용이 되어 폭포를 거슬러 올랐어요.',
      fight: '단단하게 버티다가 한 번에 몰아쳐요. 물 타입이라 불 몬스터로 덤비면 불리해요.',
      secret: '진주룡 이마의 진주는 목호가 처음 이긴 날 받은 상이래요.' },
    { nick: '반짝이는 돌 수집가', me: '돌멩이 하나에도 눈을 반짝여요. 주머니엔 늘 예쁜 돌이 가득해요.',
      meet: '동굴에서 주운 동그란 돌이 사실은 잠든 거북이었어요. 성호가 닦아 줄수록 등껍질에 보석이 자랐어요.',
      fight: '코스믹이라 공격할 때마다 타입이 바뀌어서 상성을 읽기 어려워요.',
      secret: '등껍질의 보석 하나하나에 성호가 이긴 날짜가 새겨져 있대요.' },
    { nick: '물결의 예술가', me: '승부도 아름다워야 한다고 믿어요. 이기는 것보다 멋지게 싸우는 걸 더 중요하게 여겨요.',
      meet: '바닷가 공연 무대 밑 물웅덩이에서 춤추듯 헤엄치던 꼬마 물고기를 보고 첫 관객이 되어 주었어요.',
      fight: '회복과 방어로 길게 끌어요. 번개 몬스터로 빠르게 끝내는 게 좋아요.',
      secret: '만타 지느러미의 무지개 무늬는 윤진이 처음 그린 그림을 따라 생겼대요.' },
    { nick: '숫자를 읽는 학자', me: '오래된 기록과 전설을 좋아해요. 숫자 하나에도 이야기가 숨어 있다고 믿어요.',
      meet: '콜로세움의 오래된 기록을 옮겨 적던 밤, 벼루의 먹물이 꿈틀거리며 붓 끝에서 작은 정령이 태어났어요.',
      fight: '상대의 좋은 효과를 지우고 흐름을 끊어요. 기술을 아껴 두었다가 쓰는 게 좋아요.',
      secret: '난천이 쓰는 기록장 마지막 쪽은 늘 비어 있대요. 다음 이야기를 쓸 사람을 기다린대요.' },
    { nick: '웃음 많은 대사부', me: '젊은 합수사를 보면 무조건 반가워해요. 져도 껄껄, 이겨도 껄껄 웃어요.',
      meet: '대나무 숲에서 길을 잃은 아기 판다와 대나무 한 그루를 나눠 먹으며 친구가 되었어요. 무술은 둘이 서로 가르쳤대요.',
      fight: '비틀비틀 피하면서 버텨요. 불 몬스터에 약해요.',
      secret: '술통 안에는 사실 대나무 차가 들어 있대요.' },
    { nick: '용을 닮은 꼬마 챔피언', me: '챔피언 중 가장 어려요. 생각보다 몸이 먼저 나가고, 지면 울다가도 금방 웃어요.',
      meet: '둘은 같은 날 같은 마을에서 태어났대요. 아이리스가 걸음마를 뗄 때 드래곤도 날갯짓을 처음 했어요.',
      fight: '쉬지 않고 연달아 공격해요. 물 몬스터로 막으면 유리해요.',
      secret: '강철 날개는 아이리스가 고장 난 장난감을 녹여 붙여 준 거래요.' },
    { nick: '무대 위의 여왕', me: '유명한 배우예요. 결투장도 무대라고 생각해서, 상대에게도 주인공이 될 기회를 줘요.',
      meet: '첫 주연을 맡은 날, 무대 소품 상자에서 꼬리깃을 칼처럼 다듬던 아기 공작을 발견했어요. 그 공연의 진짜 주인공은 공작이었대요.',
      fight: '화려한 빛 기술로 흐름을 잡아요. 어둠 몬스터와는 서로 강하게 맞부딪혀요.',
      secret: '공작왕의 칼날은 천 개가 아니라 999개래요. 마지막 하나는 카르네의 머리 장식이에요.' },
    { nick: '땀 흘리는 박사', me: '몬스터 연구 박사이면서 운동광이에요. 날씨가 좋으면 연구실 문을 닫고 해변으로 달려가요.',
      meet: '해변 씨름 대회 결승에서 영태를 메다꽂은 상대가 아기 호랑이였어요. 영태는 그 자리에서 함께 훈련하자고 했어요.',
      fight: '강한 한 방을 노려요. 물 몬스터로 열기를 식히면 좋아요.',
      secret: '영태의 연구 노트 첫 줄은 "몬스터는 함께 땀 흘릴 때 가장 빨리 자란다"예요.' },
    { nick: '무패의 쇼맨', me: '결투장을 축제로 만드는 사람이에요. 새로 온 합수사에게 결투장을 안내하는 것도 단델이 맡아요.',
      meet: '길을 잘 잃는 단델을 늘 집까지 데려다준 건 불꽃 망아지였어요. 지금도 단델은 하늘을 날아서만 길을 찾아요.',
      fight: '첫 공격이 특히 세요. 처음부터 상성 좋은 물 몬스터를 내보내요.',
      secret: '단델은 사실 한 번 진 적이 있대요. 상대가 누구였는지는 레드만 알아요.' },
    { nick: '2048의 계산가', me: '모든 수를 미리 계산하고 움직여요. 2048을 처음 만든 날을 아직도 기념일로 챙겨요.',
      meet: '숫자판을 밤새 맞추다 2048이 완성된 순간, 판 위 타일들이 일어나 작은 골렘이 되었어요.',
      fight: '꾸준하고 계산된 공격을 해요. 풀 몬스터가 번개를 잘 견뎌요.',
      secret: '골렘의 몸에는 아직 빈칸이 하나 있어요. 4096을 만들면 채워진대요.' },
    { nick: '말 없는 그림자', me: '거의 말을 하지 않아요. 대신 승부가 끝나면 상대에게 꼭 고개를 숙여요.',
      meet: '달 없는 밤, 카지의 그림자가 혼자 움직였어요. 그림자 속에 여우가 살고 있었던 거예요.',
      fight: '빈틈을 노려 빠르게 찔러요. 빛 몬스터를 앞세우면 좋아요.',
      secret: '카지가 말을 아끼는 건, 여우가 카지 목소리를 들으면 잠들어 버리기 때문이래요.' },
    { nick: '몬스터의 목소리를 듣는 사람', me: '몬스터의 마음을 소리로 들을 수 있대요. 이기고 지는 것보다 몬스터가 행복한지를 먼저 물어요.',
      meet: '별이 떨어지던 밤, 콜로세움 꼭대기에서 들려온 울음소리를 따라가 하얀 알을 품었어요.',
      fight: '회복과 축복으로 오래 버텨요. 어둠 몬스터의 강한 공격이 잘 통해요.',
      secret: 'N은 네 몬스터가 너를 아주 좋아한다고 말해 줬어요. 거짓말을 못 하는 사람이에요.' },
    { nick: '끝에 서 있는 사람', me: '아무 말도 하지 않아요. 콜로세움 맨 끝자리에서 늘 도전자를 기다려요.',
      meet: '알려진 건 없어요. 콜로세움이 생기던 날부터 둘이 함께 있었다는 소문만 있어요.',
      fight: '쓰러져도 한 번 다시 일어나요. 마지막까지 집중해야 해요.',
      secret: '', toEnd: true }
  ];
  const TILE_LABEL = (t) => (t === 'big' ? '∞' : t);
  const END = [
    '별빛 콜로세움에 떨어진 숫자별을 기억하나요? 그 별은 사실 아기 별똥별이었어요. 하늘에서 길을 잃고 떨어진 아기 별똥별을 가장 먼저 찾아낸 아이가 레드였어요.',
    '레드는 별똥별이 다시 하늘로 돌아갈 수 있도록 숫자를 합치고 또 합쳤어요. 별똥별은 해파리가 되고, 마침내 은하를 품은 고래가 되었어요. 하지만 고래는 하늘로 돌아가지 않았어요. 레드 곁에 남기로 했거든요.',
    '그래서 레드는 말을 하지 않아요. 고래와는 말이 필요 없으니까요. 레드가 끝자리에서 기다리는 건, 언젠가 자기처럼 몬스터와 마음을 이은 합수사를 만나기 위해서예요.',
    '그리고 오늘, 그 합수사가 왔어요.'
  ];
  // 표지 그림의 둥근 고리 14개 (원본 1024×1536 기준 중심 %, CHAMPS 번호 순서: 맨 위 오른쪽부터 시계 방향, 맨 위 가운데가 레드)
  const RING = [[663, 427], [786, 517], [858, 654], [858, 820], [797, 957], [672, 1058], [512, 1090], [352, 1058], [224, 957], [162, 820], [164, 652], [234, 517], [362, 427], [512, 395]]
    .map(([x, y]) => [x / 10.24, y / 15.36]);

  // 쪽 목록
  const PAGES = [{ k: 'cover' }].concat(LORE.map((_, i) => ({ k: 'lore', i })), CH.map((_, i) => ({ k: 'champ', i })), [{ k: 'end' }, { k: 'chart' }]);
  const champPage = (ci) => PAGES.findIndex((p) => p.k === 'champ' && p.i === ci);

  // 도장을 처음 본 챔피언 (쿵! 연출은 한 번만) — localStorage game2048.cbSeen = 비트 합
  const SEEN_KEY = 'game2048.cbSeen';
  const seen = () => { try { return +localStorage.getItem(SEEN_KEY) || 0; } catch (e) { return 0; } };
  const markSeen = (bit) => { try { localStorage.setItem(SEEN_KEY, String(seen() | bit)); } catch (e) { /* 무시 */ } };
  const ALL = (1 << 14) - 1;
  const mask = () => { try { return A() ? A().beaten() : 0; } catch (e) { return 0; } };
  const count = (m) => { let n = 0; for (let i = 0; i < 14; i++) if (m & (1 << i)) n++; return n; };

  // ============ 쪽 그리기 ============
  function paper(cls) {
    const pg = el('div', 'cb__pg cb__pg--paper' + (cls ? ' ' + cls : ''));
    const sc = el('div', 'cb__scroll'); pg.appendChild(sc);
    return { pg, sc };
  }
  function foot(sc, n) { sc.appendChild(el('div', 'cb__no', `— ${n} —`)); }

  function coverPage(m) {
    const pg = el('div', 'cb__pg cb__pg--cover');
    const h = el('div', 'cb__title'); h.appendChild(el('small', '', '별빛 콜로세움')); h.appendChild(el('b', '', '챔피언 안내서')); pg.appendChild(h);
    const C = A().CHAMPS;
    RING.forEach(([x, y], ci) => {
      const on = !!(m & (1 << ci));
      const r = el('button', 'cb__ring' + (on ? ' on' : '')); r.type = 'button';
      r.style.left = x + '%'; r.style.top = y + '%';
      r.setAttribute('aria-label', C[ci].name + (on ? ' (격파)' : ''));
      const im = el('img'); im.src = A().botImg(C[ci]); im.alt = ''; im.loading = 'lazy'; r.appendChild(im);
      r.addEventListener('click', (e) => { e.stopPropagation(); go(champPage(ci)); });
      pg.appendChild(r);
    });
    const n = count(m);
    const ft = el('div', 'cb__cfoot');
    ft.appendChild(el('b', '', n >= 14 ? '★ 14명 모두 격파! ★' : `격파한 챔피언 ${n} / 14`));
    ft.appendChild(el('small', '', '고리를 누르면 그 챔피언 쪽으로 · 넘겨서 읽어요 ›'));
    pg.appendChild(ft);
    return pg;
  }

  function lorePic(kind) {
    const w = el('div', 'cb__pic cb__pic--' + kind);
    if (kind === 'stage') { const i = el('img'); i.src = './images/arena/stage.webp'; i.alt = ''; w.appendChild(i); }
    else if (kind === 'grow') {
      const t = el('div', 'cb__tiles');
      [['2', ''], ['+', 'op'], ['2', ''], ['→', 'op'], ['4', 'big']].forEach(([v, c]) => t.appendChild(el('span', c ? 'cb__t cb__t--' + c : 'cb__t', v)));
      t.appendChild(el('i', 'cb__spark', '✦'));
      w.appendChild(t);
      const mon = M().monOf('dragon'), row = el('div', 'cb__evo');
      [1, 2, 3].forEach((s, k) => { if (k) row.appendChild(el('span', 'cb__arr', '›')); row.appendChild(M().sprite(mon, s, 0.5, 'idle')); });
      w.appendChild(row);
    } else if (kind === 'rage') {
      const mon = M().monOf('tiger'), b = el('div', 'cb__rage'); b.appendChild(M().sprite(mon, 2, 0.9, 'idle')); w.appendChild(b);
    }
    return w;
  }
  function lorePage(i, no) {
    const L = LORE[i], { pg, sc } = paper('cb__pg--lore');
    sc.appendChild(el('div', 'cb__ch', L.ch));
    sc.appendChild(el('h3', 'cb__h', L.t));
    sc.appendChild(lorePic(L.pic));
    L.p.forEach((t, k) => sc.appendChild(el('p', k ? 'cb__p' : 'cb__p cb__p--drop', t)));
    if (L.note) sc.appendChild(el('p', 'cb__note', L.note));
    foot(sc, no);
    return pg;
  }

  function champPageEl(ci, no, m) {
    const C = A().CHAMPS[ci], T = CH[ci], won = !!(m & (1 << ci)), mon = M().monOf(C.mon), type = A().typeOf(C.mon);
    const { pg, sc } = paper('cb__pg--champ');
    pg.style.setProperty('--tc', A().TYPES[type].c);
    const hd = el('div', 'cb__hd');
    const face = el('img', 'cb__face'); face.src = A().botImg(C); face.alt = ''; hd.appendChild(face);
    const nm = el('div', 'cb__nm');
    nm.appendChild(el('small', '', `「${T.nick}」`));
    nm.appendChild(el('b', '', (C.boss ? '최종 챔피언 ' : '챔피언 ') + C.name));
    const tg = el('div', 'cb__tags'); tg.appendChild(el('span', 'cb__tile', '상징 타일 ' + TILE_LABEL(C.tile))); tg.appendChild(A().typeTag(type, true)); nm.appendChild(tg);
    hd.appendChild(nm);
    sc.appendChild(hd);
    if (won) {
      const st = el('div', 'cb__stamp', '격파'), bit = 1 << ci;
      if (!(seen() & bit)) { st.classList.add('new'); markSeen(bit); setTimeout(() => sfx('cbstamp'), reduce() ? 0 : 520); }
      pg.appendChild(st);
    }
    // 파트너 1 → 2 → 3단
    const pt = el('div', 'cb__partner');
    pt.appendChild(el('div', 'cb__lab', `파트너 · ${mon ? M().nameOf(mon, 3) : C.mon}`));
    const row = el('div', 'cb__evo');
    if (mon) [1, 2, 3].forEach((s, k) => {
      if (k) row.appendChild(el('span', 'cb__arr', '›'));
      const c = el('div', 'cb__st' + (s === C.st ? ' now' : ''));
      c.appendChild(M().sprite(mon, s, 0.6, 'idle'));
      c.appendChild(el('small', '', M().nameOf(mon, s)));
      row.appendChild(c);
    });
    pt.appendChild(row);
    sc.appendChild(pt);
    [['성격', T.me], ['만난 이야기', T.meet], ['싸우는 방식', T.fight]].forEach(([k, v]) => { const d = el('div', 'cb__sec'); d.appendChild(el('b', '', k)); d.appendChild(el('p', '', v)); sc.appendChild(d); });
    sc.appendChild(el('blockquote', 'cb__quote', C.say.hi));
    const hid = el('div', 'cb__hid' + (won ? ' on' : ''));
    hid.appendChild(el('b', '', won ? '✦ 숨은 이야기' : '🔒 숨은 이야기'));
    if (won) hid.appendChild(el('p', '', T.toEnd ? '이 이야기는 책의 마지막 쪽으로 이어져요 ›' : T.secret));
    else { hid.appendChild(el('i', 'cb__blur', '○○○ ○○ ○○○○ ○○○ ○○○○○ ○○○ ○○○○.')); hid.appendChild(el('small', '', `${C.name} 첫 격파 때 열려요`)); }
    if (won && T.toEnd) hid.addEventListener('click', () => go(PAGES.length - 2));
    sc.appendChild(hid);
    foot(sc, no);
    return pg;
  }

  function endPage(no, m) {
    const open = (m & ALL) === ALL, { pg, sc } = paper('cb__pg--end' + (open ? ' on' : ''));
    sc.appendChild(el('div', 'cb__ch', '마지막 쪽'));
    sc.appendChild(el('h3', 'cb__h', '레드와 은하 고래의 비밀'));
    const pic = el('div', 'cb__pic cb__pic--summit'); const bg = el('img', 'cb__sum'); bg.src = './images/arena/summit.webp'; bg.alt = ''; pic.appendChild(bg);
    const wh = M().monOf('starwhale'); if (wh) { const s = el('div', 'cb__whale'); s.appendChild(M().sprite(wh, 3, 0.75, 'idle')); pic.appendChild(s); }
    sc.appendChild(pic);
    if (open) {
      END.forEach((t, k) => sc.appendChild(el('p', k ? 'cb__p' : 'cb__p cb__p--drop', t)));
      sc.appendChild(el('blockquote', 'cb__quote cb__quote--red', '레드가 모자를 벗고 처음으로 입을 열었어요. "…고마워."'));
    } else {
      const lk = el('div', 'cb__lock');
      lk.appendChild(el('b', '', '🔒 봉인된 쪽'));
      lk.appendChild(el('p', '', '챔피언 14명을 모두 이기면 열려요'));
      const bar = el('div', 'cb__bar'); const i = el('i'); i.style.width = Math.round(count(m) / 14 * 100) + '%'; bar.appendChild(i); lk.appendChild(bar);
      lk.appendChild(el('small', '', `지금 ${count(m)} / 14`));
      sc.appendChild(lk);
    }
    foot(sc, no);
    return pg;
  }

  function chartPage(no) {
    const { pg, sc } = paper('cb__pg--chart');
    const tt = (t) => A().typeTag(t, true);
    sc.appendChild(el('div', 'cb__ch', '부록'));
    sc.appendChild(el('h3', 'cb__h', '타입 상성표'));
    const box = el('div', 'cb__chart');
    const ring = el('div', 'cb__ring5');
    ['water', 'fire', 'grass', 'elec', 'water'].forEach((t, k) => { if (k) ring.appendChild(el('span', 'cb__arr', '→')); ring.appendChild(tt(t)); });
    box.appendChild(ring);
    const ld = el('div', 'cb__ring5'); ld.appendChild(tt('light')); ld.appendChild(el('span', 'cb__arr', '⇄')); ld.appendChild(tt('dark')); ld.appendChild(el('small', '', '서로 강해요'));
    box.appendChild(ld);
    const co = el('div', 'cb__ring5'); co.appendChild(tt('cosmic')); co.appendChild(el('small', '', '공격마다 여섯 타입 중 하나 · 받을 땐 상성 없음'));
    box.appendChild(co);
    sc.appendChild(box);
    sc.appendChild(el('p', 'cb__p', '화살표 쪽을 이기면 1.5배, 거꾸로면 0.75배예요.'));
    // 챔피언 파트너 타입 한눈에
    const list = el('div', 'cb__plist');
    A().CHAMPS.forEach((C, ci) => {
      const b = el('button', 'cb__pi'); b.type = 'button';
      const im = el('img'); im.src = A().botImg(C); im.alt = ''; im.loading = 'lazy'; b.appendChild(im);
      b.appendChild(el('span', '', C.name)); b.appendChild(tt(A().typeOf(C.mon)));
      b.addEventListener('click', () => go(champPage(ci)));
      list.appendChild(b);
    });
    sc.appendChild(el('div', 'cb__lab', '챔피언 파트너 타입'));
    sc.appendChild(list);
    foot(sc, no);
    return pg;
  }

  function build(i) {
    const p = PAGES[i], m = mask();
    if (p.k === 'cover') return coverPage(m);
    if (p.k === 'lore') return lorePage(p.i, i);
    if (p.k === 'champ') return champPageEl(p.i, i, m);
    if (p.k === 'end') return endPage(i, m);
    return chartPage(i);
  }

  // ============ 책 ============
  let cur = 0, box = null, busy = false;
  function frame() {
    box = el('div', 'cb'); box.id = 'champBook';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '챔피언 안내서');
    const x = el('button', 'cb__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', close); box.appendChild(x);
    const book = el('div', 'cb__book'); const stage = el('div', 'cb__stage'); stage.id = 'cbkStage'; book.appendChild(stage); box.appendChild(book);
    const nav = el('div', 'cb__nav');
    const pv = el('button', 'cb__btn', '‹'); pv.type = 'button'; pv.id = 'cbkPrev'; pv.setAttribute('aria-label', '앞 쪽'); pv.addEventListener('click', () => go(cur - 1));
    const lab = el('button', 'cb__pn'); lab.type = 'button'; lab.id = 'cbkNo'; lab.addEventListener('click', () => go(0));
    const nx = el('button', 'cb__btn', '›'); nx.type = 'button'; nx.id = 'cbkNext'; nx.setAttribute('aria-label', '다음 쪽'); nx.addEventListener('click', () => go(cur + 1));
    nav.appendChild(pv); nav.appendChild(lab); nav.appendChild(nx); box.appendChild(nav);
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    // 밀어서 넘기기
    let sx = 0, sy = 0, on = false;
    stage.addEventListener('pointerdown', (e) => { on = true; sx = e.clientX; sy = e.clientY; });
    stage.addEventListener('pointerup', (e) => {
      if (!on) return; on = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) go(cur + (dx < 0 ? 1 : -1));
      else if (PAGES[cur].k === 'cover' && Math.abs(dx) < 8 && Math.abs(dy) < 8 && !(e.target.closest && e.target.closest('.cb__ring'))) go(1);
    });
    stage.addEventListener('pointercancel', () => { on = false; });
    document.body.appendChild(box);
  }
  function label() {
    const p = PAGES[cur], C = A().CHAMPS;
    $('cbkNo').textContent = p.k === 'cover' ? '표지' : p.k === 'champ' ? `${C[p.i].name} · ${cur} / ${PAGES.length - 1}` : `${cur} / ${PAGES.length - 1}`;
    $('cbkPrev').disabled = cur <= 0; $('cbkNext').disabled = cur >= PAGES.length - 1;
  }
  // 앞으로: 지금 쪽이 왼쪽 등을 축으로 넘어가요 / 뒤로: 앞 쪽이 되돌아와 덮어요. 동작 줄이기면 살짝 겹쳐 바뀌어요
  function go(i, quiet) {
    if (!box || busy || i < 0 || i >= PAGES.length || i === cur && !quiet) return;
    const stage = $('cbkStage'), old = stage.querySelector('.cb__pg:not(.gone)'), fwd = i > cur, nw = build(i);
    cur = i; label();
    if (quiet || !old) { stage.textContent = ''; stage.appendChild(nw); return; }
    sfx('page');
    old.classList.add('gone');
    const rm = reduce(), dur = rm ? 260 : 560;
    busy = true;
    if (rm) { nw.classList.add('cb-fade'); stage.appendChild(nw); }
    else if (fwd) { stage.insertBefore(nw, old); old.classList.add('cb-out'); }
    else { stage.appendChild(nw); nw.classList.add('cb-in'); }
    setTimeout(() => { old.remove(); nw.classList.remove('cb-in', 'cb-fade'); busy = false; }, dur);
  }
  function key(e) {
    if (!box) return;
    if (e.key === 'ArrowRight') go(cur + 1); else if (e.key === 'ArrowLeft') go(cur - 1); else if (e.key === 'Escape') close();
  }
  function open(ci) {
    if (!A() || !M()) return;
    if (!box) frame();
    box.hidden = false;
    document.addEventListener('keydown', key);
    cur = -1; busy = false;
    const i = typeof ci === 'number' && ci >= 0 ? champPage(ci) : 0;
    cur = i; label(); $('cbkStage').textContent = ''; $('cbkStage').appendChild(build(i));
    sfx('page');
  }
  function close() {
    if (!box) return;
    document.removeEventListener('keydown', key);
    box.remove(); box = null; busy = false;
    refreshBtn();
  }
  // 결투장 입구 버튼의 격파 수
  function refreshBtn() { const s = $('arBookN'); if (s) s.textContent = `격파 ${count(mask())} / 14 · 숨은 이야기`; }

  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#arBookBtn')) open(); });
  window.addEventListener('hashchange', () => { if (box) close(); });
  window.AppChampBook = { open, close, refreshBtn, PAGES };
})();
