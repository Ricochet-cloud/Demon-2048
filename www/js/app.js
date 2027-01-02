// 화면 전환 (홈 / 게임 / 프로필 / 도감 / 상점 / 설정 / 로그인)
// - 주소의 #이름 으로 화면을 구분해서 안드로이드 뒤로가기 버튼도 자연스럽게 동작해요
// - 새 화면을 만들면 index.html 에 <section data-screen="이름"> 을 추가하고 아래 SCREENS 에 이름만 넣어요
// - 로그인이 켜져 있으면(firebase-config.js 에 값이 있으면) 로그인 전에는 로그인 화면만 보여요
(() => {
  'use strict';

  const SCREENS = ['home', 'modes', 'game', 'profile', 'dex', 'shop', 'settings', 'event', 'vote', 'pvote', 'board', 'tips', 'duel', 'duelwatch', 'tourney', 'cafe', 'rival', 'admin', 'install', 'pyramid', 'pyrplay', 'room', 'mon', 'mondex', 'plaza', 'arena', 'trade', 'dispatch', 'dungeon', 'dungeon2', 'roulette', 'nybell', 'coop', 'coopplay', 'spear', 'login'];
  // 상점 물건(프로필 사진·프레임·칭호·배경·이름·테마)의 이름과 가격은 js/shopdata.js 에서 바꿔요.
  // 프로필 사진은 images/avatars/<id>.webp, price 가 있으면 상점에서 골드로 사야 쓸 수 있어요 (없으면 처음부터 무료)
  const SHOP = window.SHOP;   // 상점 물건 목록은 js/shopdata.js
  const AVATARS = SHOP.avatars;
  const avatarSrc = (id) => { const a = AVATARS.find((x) => x.id === id); return `./images/avatars/${id}.webp${a && a.ver ? '?v=' + a.ver : ''}`; };
  const knownAvatar = (id) => AVATARS.some((a) => a.id === id);
  // 쓸 수 있는 사진: 무료이거나, 샀거나, 이미 지금 쓰고 있는 사진 (이전에 고른 사진은 그대로 써요)
  const ownsAvatar = (a) => !a.price || G.owns('avatar:' + a.id) || a.id === C.avatar;
  // 프레임(사진 테두리) — CSS 는 app.css 의 .fr-<id>. price 없으면 무료
  const FRAMES = SHOP.frames;
  // 칭호 — price 가 있으면 상점에서 사고, when 이 있으면 조건을 채우면 저절로 얻어요 (diligent 는 미션을 다 받을 때 gold.js 가 줘요)
  const best = () => readSaved().bestTile || 0;
  const dexHalf = () => best() >= 128;      // 도감 절반 (가장 긴 도감 14칸 중 7칸 = 128 타일)
  const dexFull = () => best() >= 8192;     // 그림 있는 도감 하나를 다 채움
  // 업적 칭호의 조건 (shopdata.js 의 cond 이름과 짝이에요)
  const CONDS = { win2048: () => best() >= 2048, dexHalf, dexFull };
  // 이벤트 전적 칭호 (shopdata.js 를 건드리지 않고 여기서 정해요). 조건은 AppBetting.stats() 로 확인해요
  const evStat = () => (window.AppBetting && window.AppBetting.stats ? window.AppBetting.stats() : { w: 0, l: 0, streak: 0, best: 0 });
  Object.assign(CONDS, { evPlay1: () => { const s = evStat(); return s.w + s.l >= 1; }, evWin3: () => evStat().w >= 3, evWin10: () => evStat().w >= 10, evStreak3: () => evStat().best >= 3, bestWin1: () => G.ownedList().some((x) => String(x).startsWith('pw:')) });
  const EV_TITLES = [
    { id: 'evfirst', name: '첫 승부', cond: 'evPlay1', how: '이벤트에 한 번 참가하기 (결과가 나온 뒤)' },
    { id: 'evwin3', name: '예언가', cond: 'evWin3', how: '이벤트에서 3번 이기기' },
    { id: 'evstreak3', name: '연승 행진', cond: 'evStreak3', how: '이벤트 3연승' },
    { id: 'evwin10', name: '승부사', cond: 'evWin10', how: '이벤트에서 10번 이기기' },
    { id: 'bestprofile', name: '베스트 프로필', cond: 'bestWin1', how: '프로필 투표에서 1등 하기' }
  ];
  const TITLES = SHOP.titles.concat(EV_TITLES.filter((e) => !SHOP.titles.some((t) => t.id === e.id))).map((t) => (t.cond ? Object.assign({}, t, { when: CONDS[t.cond] || (() => false) }) : t));
  // 카드 배경 (우리 기록의 내 줄과 프로필 카드) — CSS 는 app.css 의 .bg-<id>
  const BGS = SHOP.bgs;
  // 이름 꾸미기 (닉네임 색과 효과) — CSS 는 app.css 의 .nm-<id>
  const NAMEFX = SHOP.nameFx;
  const bgOf = (id) => BGS.find((b) => b.id === id);
  const fxOf = (id) => NAMEFX.find((b) => b.id === id);
  const MYBG = window.AppMyBg;   // 내가 만든 카드 배경 (js/mybg.js): bg 가 'my1'~'my3'
  const bgCls = (bg, owned) => (bgOf(bg) ? ' bg-' + bg : MYBG.cls(bg, owned));
  const ownsBg = (b) => G.owns('bg:' + b.id) || b.id === C.bg;
  const ownsFx = (b) => G.owns('name:' + b.id) || b.id === C.nameFx;
  const frameOf = (id) => FRAMES.find((f) => f.id === id);
  const BUB = window.AppBubble;   // 상태 메시지 말풍선 색 (js/bubble.js)
  const SETS = window.AppSets;   // 꾸미기 세트 (js/sets.js) — 프레임·배경·이름을 한 벌로 입으면 세트 문양·효과
  const titleOf = (id) => TITLES.find((t) => t.id === id);
  const SE = window.AppSeason;   // 시즌 (season.js)
  // 랭크 — 최고 점수 기준 (기준 점수는 여기만 고치면 돼요). 한 번 오르면 최고 점수가 기준이라 내려가지 않아요
  const RANKS = [
    { id: 'bronze', name: '브론즈', min: 2000, reward: 100 },       // reward: 시즌이 끝났을 때 이 랭크로 마치면 받는 골드
    { id: 'silver', name: '실버', min: 5000, reward: 200 },
    { id: 'gold', name: '골드', min: 12000, reward: 400 },
    { id: 'platinum', name: '플래티넘', min: 25000, reward: 700 },
    { id: 'diamond', name: '다이아', min: 50000, reward: 1200 },
    { id: 'obsidian', name: '옵시디언', min: 100000, reward: 1800 },   // 다이아 위: 검은 유리+보랏빛
    { id: 'prism', name: '프리즘', min: 150000, reward: 2500 }          // 맨 위: 무지개 빛이 흐르는 배지
  ];
  const rankOf = (score) => { let r = null; RANKS.forEach((x) => { if ((score || 0) >= x.min) r = x; }); return r; };
  function rankBadge(score) {
    const r = rankOf(score), el = document.createElement('span');
    el.className = 'rk ' + (r ? 'rk-' + r.id : 'rk-none');
    if (r && r.id === 'prism') { const t = document.createElement('span'); t.className = 'rk__t'; t.textContent = r.name; el.appendChild(t); }   // 프리즘은 글자에도 무지개가 흘러요
    else el.textContent = r ? r.name : '언랭크';
    el.title = r ? `최고 점수 ${r.min.toLocaleString('ko-KR')}점 이상` : `최고 점수 ${RANKS[0].min.toLocaleString('ko-KR')}점부터 랭크가 생겨요`;
    return el;
  }
  // 프로필 이름 줄: 어디서나 같은 모양 (이름 효과가 입혀진 이름 + 랭크 배지). 자리가 모자라면 배지가 아래 줄로 내려가요
  const fxCls = (u) => (u && fxOf(u.nameFx) ? 'nm-' + u.nameFx : '');
  function nameLine(u, cls, noBadge) {
    const line = document.createElement('div'); line.className = 'pname' + (cls ? ' ' + cls : '');
    const n = document.createElement('span'); n.className = fxCls(u); n.textContent = (u && u.nickname) || '이름 없음'; line.appendChild(n);
    if (!noBadge && u && !(window.AppTourney && window.AppTourney.isBot(u.uid)) && rankOf(SE.bestOf(u))) line.appendChild(rankBadge(SE.bestOf(u)));
    return line;
  }
  const ownsFrame = (f) => !f.price || G.owns('frame:' + f.id) || f.id === C.frame;
  const ownsTitle = (t) => (t.when ? t.when() : false) || G.owns('title:' + t.id) || t.id === C.title;
  // 노력(판수) 칭호: 끝까지 한 판 수(plays)를 채우면 상점 칭호 탭에서 받아요 (shopdata.js 의 plays, tools/shop-admin/add-play-titles.js 가 넣어요)
  const playsNow = () => readSaved().plays || 0;
  const playEdge = (t) => (window.AppEdges ? window.AppEdges.LIST.find((e) => e.plays && e.plays === t.plays) : null);
  const playReady = () => TITLES.filter((t) => !t.off && !G.owns('title:' + t.id) && ((t.plays && playsNow() >= t.plays) || (t.rvw && G.rivalRecord().w >= t.rvw)));   // 판수·라이벌전 칭호 중 받을 수 있는 것
  const rvEdge = (t) => (window.AppEdges ? window.AppEdges.LIST.find((e) => e.rvw && e.rvw === t.rvw) : null);
  // 조건 칭호의 진행: 판수(plays) 또는 라이벌전 이긴 주 수(rvw) → { n, need, unit } (아니면 null)
  const titleGoal = (t) => (t.plays ? { n: playsNow(), need: t.plays, unit: '판' } : t.rvw ? { n: G.rivalRecord().w, need: t.rvw, unit: '승' } : null);
  const STORE_KEY = 'game2048.v1';   // game.js 와 같은 키
  const $ = (id) => document.getElementById(id);
  const A = window.AppAuth;
  const C = window.AppCloud;
  const T = window.AppThemes;
  const G = window.AppGold;
  const W = window.AppWeekly;
  const B = window.AppBetting;   // 배팅 이벤트 (betting.js)
  const D = window.AppDuel;      // 듀얼 — 친구와 1:1 대결 (duel.js)
  const TN = window.AppTourney;   // 토너먼트 — 6명이 올라가는 단판 승부 (tourney.js)

  const flagOn = (k) => !window.AppAdmin || window.AppAdmin.flag(k);
  // 무한의 피라미드 공개 여부: 공개할 때 PYR_PUBLIC 을 true 로 (그 전에는 관리자 계정에서만 보여서 미리 해 볼 수 있어요)
  const PYR_PUBLIC = true;
  window.PYR_PUBLIC = PYR_PUBLIC;   // 커피바(cafe.js)가 모카 귀환을 공개 뒤에만 하려고 봐요
  const PYR_OPEN = () => PYR_PUBLIC || !!(window.AppAdmin && window.AppAdmin.isAdmin());   // 기능 스위치 (관리자 화면, admin.js)
  // 몬스터 키우기(js/monster.js): 12/14 공개. false 로 돌리면 다시 관리자만 보여요
  const MON_PUBLIC = true;
  const MON_OPEN = () => !!window.AppMonster && (MON_PUBLIC || !!(window.AppAdmin && window.AppAdmin.isAdmin()));
  window.MON_OPEN = MON_OPEN;   // monster.js 가 경험치를 줄지 볼 때 써요 (공개 전엔 관리자만 자라요)
  // 몬스터 결투장(js/arena.js): 1단계 챔피언 로드. 공개할 때 true 로
  const ARENA_PUBLIC = true;   // 12/15 공개
  const ARENA_OPEN = () => MON_OPEN() && !!window.AppArena && (ARENA_PUBLIC || !!(window.AppAdmin && window.AppAdmin.isAdmin()));
  // 몬스터 탐험대(js/dungeon.js, 미로 탐험): 관리자만 볼 때는 false 로
  const DUN_PUBLIC = true;   // 12/30 공개
  const DUN_OPEN = () => ARENA_OPEN() && !!window.AppDungeon && (DUN_PUBLIC || !!(window.AppAdmin && window.AppAdmin.isAdmin()));
  // 탐험대 2부 (#dungeon2, 같은 화면을 같이 써요): 1부를 다 깬 사람만. 관리자만 볼 때는 false 로
  const DUN2_PUBLIC = true;   // 1/1 공개
  const DUN2_OPEN = () => DUN_OPEN() && (DUN2_PUBLIC || !!(window.AppAdmin && window.AppAdmin.isAdmin()));
  window.DUN2_OPEN = DUN2_OPEN;   // dungeon.js 가 1부 화면에 2부 입구를 보일지 볼 때
  window.ARENA_OPEN = ARENA_OPEN;   // monster.js 광장 게시판 '⚔️ 결투왕' 탭을 보일지 볼 때

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  const current = () => { const n = location.hash.slice(1); return SCREENS.includes(n) ? n : 'home'; };

  // 지금 실제로 보여줄 화면 (로그인 상태에 따라 달라져요)
  function effective() {
    const name = current();
    if (!A.enabled) return name === 'login' ? 'home' : name;
    if (!A.ready) return 'boot';
    if (!A.user) return 'login';
    if (name === 'admin' && !(window.AppAdmin && window.AppAdmin.isAdmin())) return 'home';   // 관리자 화면은 관리자만
    if ((name === 'cafe' || name === 'duel' || name === 'tourney' || name === 'rival') && !flagOn(name)) return 'home';   // 관리자가 기능 스위치로 끈 곳
    if (name === 'duelwatch' && !(flagOn('duel') && window.AppDuelWatch && window.AppDuelWatch.active)) return flagOn('duel') ? 'duel' : 'home';   // 실시간 듀얼 구경은 보는 판이 있을 때만 (duel-watch.js)
    if ((name === 'coop' || name === 'coopplay') && !(C.enabled && flagOn('coop'))) return 'home';
    if (name === 'spear' && !(C.enabled && flagOn('spear'))) return 'home';
    if ((name === 'pyramid' || name === 'pyrplay') && !PYR_OPEN()) return 'home';   // 무한의 피라미드는 아직 공개 전 (관리자만)
    if ((name === 'mon' || name === 'mondex' || name === 'plaza' || name === 'trade' || name === 'dispatch') && !MON_OPEN()) return 'home';   // 몬스터 키우기는 아직 공개 전 (관리자만)
    if ((name === 'dungeon' || name === 'dungeon2') && !DUN_OPEN()) return 'home';
    if (name === 'dungeon2' && !(DUN2_OPEN() && window.DunStory.seen('rainbow.clear'))) return 'dungeon';
    if (name === 'arena' && !ARENA_OPEN()) return 'home';   // 몬스터 결투장은 아직 공개 전 (관리자만)
    if (name === 'rival') return 'profile';   // 라이벌은 프로필의 탭이 됐어요. 예전 #rival 링크·알림은 프로필 라이벌 탭으로 (render 에서 탭을 골라요)
    return name === 'login' ? 'home' : name;
  }

  // 홈 맨 위 공지 배너 (events/notices.json). 읽는 동안에는 지금 있는 걸 그대로 보여줘요
  const NT = window.AppNotice;
  function refreshNotice() {
    const draw = () => NT.render($('homeNotice'), $('noticeTrack'), document.querySelector('.screen--home'));
    draw(); NT.load().then(draw).catch(() => {});
  }

  // 홈 알림 카드 (events/alerts.json) — 사용자가 닫으면 그 알림은 다시 안 나와요
  function refreshAlerts() {
    const AL = window.AppAlert; if (!AL) return;
    const draw = () => AL.render($('homeAlerts'));
    draw(); AL.load().then(draw).catch(() => {});
  }

  // 골드 선물 카드 (events/gifts.json) — 로그인한 사람에게만 보이고, 받기를 누르면 골드가 들어와요 (선물마다 한 번)
  function refreshGifts() {
    const GF = window.AppGift, box = $('homeGifts'); if (!GF || !box) return;
    const env = {
      uid: A.enabled && A.user && C.enabled ? A.user.uid : '',
      owns: (k) => G.owns(k),
      claim: (id, gold, item) => G.claimGift(id, gold, item),
      done: (gold, item, toMon) => {
        if (/^mon:/.test(item || '') && item !== 'mon:l') { refreshHome(); if (toMon) go('mon'); return; }   // 한정 몬스터: 받기 창(gift.js)이 이미 알려 줬어요
        if (item === 'mon:l') {   // 전설 몬스터 선택권: 받자마자 몬스터 화면 맨 위 카드에서 고르게
          toastMsg(`선물! 🐉 전설 몬스터 선택권${gold ? `과 골드 ${gold.toLocaleString('ko-KR')}` : ''}을 받았어요. 원하는 전설 몬스터를 골라요!`);
          refreshHome(); go('mon'); return;
        }
        const egg = G.eggItem(item);
        if (egg) {   // 몬스터 뽑기권: 받자마자 몬스터 화면 맨 위 '내 뽑기권' 카드로
          toastMsg(`선물! 🎟️ ${egg.name}${gold ? `과 골드 ${gold.toLocaleString('ko-KR')}` : ''}을 받았어요. 알을 깨 보세요!`);
          refreshHome(); go('mon'); return;
        }
        const t = item && /^title:/.test(item) ? titleOf(item.slice(6)) : null;
        const parts = [t ? `'${t.name}' 칭호` : '', gold ? `골드 ${gold.toLocaleString('ko-KR')}` : ''].filter(Boolean);
        toastMsg(`선물! ${parts.join('와 ')}을 받았어요${t ? ' (프로필에서 달 수 있어요)' : ''}`);
        refreshHome();
      }
    };
    GF.render(box, env); GF.load().then(() => GF.render(box, env)).catch(() => {});
  }

  function refreshHome() {
    $('homePlazaBtn').hidden = !MON_OPEN();   // 몬스터 광장 (공개 전엔 관리자만)
    // 몬스터 상태에 따라 아래 줄이 바뀌어요 (monster.js homeLine: 첫 알 무료 / 미션 보상 / 진화까지 %)
    // 버튼은 늘 광장으로 가요. 할 일(hot)이 있으면 광장 섬 지도의 알 둥지에 표시해요 (refreshPlaza)
    const hl = MON_OPEN() && window.AppMonster && window.AppMonster.homeLine ? window.AppMonster.homeLine() : null;
    $('homePlazaSub').textContent = hl ? hl.text : ARENA_OPEN() ? '알뽑기 · 결투장 · 💗 폭주 몬스터' : '친구들 몬스터 구경하기';
    $('homePlazaBtn').dataset.go = 'plaza';
    $('homePlazaBtn').classList.toggle('menu__btn--hot', !!(hl && hl.hot));
    refreshNotice();
    document.querySelector('.menu [data-go="cafe"]').hidden = !flagOn('cafe');   // 기능 스위치로 끈 커피바
    refreshAlerts();
    refreshGifts();
    // 로그인했는데 닉네임이 아직 없으면 안내
    $('homeHint').hidden = !(C.enabled && C.loaded && (!C.nickname || !(knownAvatar(C.avatar) || C.photo)));
    const th = T.dexTheme(), got = T.discovered(readSaved().bestTile, th).length;
    $('homeDex').textContent = `${got} / ${th.values.length}`;
    $('homeGold').textContent = G.gold;
    $('homeShopTag').hidden = G.claimable() === 0 && !playReady().length;
    refreshStartTag();   // 이벤트 보상·참여, 없으면 오늘의 도전
    refreshSeasonReward();
    refreshHomeRank();
    renderHomeDuel();
    if (A.enabled && A.user && C.loaded) D.load().then(renderHomeDuel);
  }

  // ---------- 시즌 보상 ----------
  // 지난 시즌을 마친 랭크에 따라 골드를 한 번 받아요 (바로 지난 시즌만, 받으면 'sr:시즌' 표시가 남아요)
  function seasonRewardInfo() {
    const s = readSaved(), pk = SE.prevKey(SE.key());
    const r = s.pseason === pk ? rankOf(s.pbest) : null;
    return r && !G.owns('sr:' + pk) ? { key: pk, rank: r } : null;
  }
  function refreshSeasonReward() {
    const box = $('seasonReward'), info = A.enabled && C.enabled && C.loaded ? seasonRewardInfo() : null;
    box.hidden = !info;
    if (!info) return;
    $('seasonRewardTitle').textContent = `${SE.monthNo(info.key)}월 시즌 보상`;
    $('seasonRewardText').textContent = `${info.rank.name} 랭크로 마쳤어요! 골드 ${info.rank.reward.toLocaleString('ko-KR')}을 받을 수 있어요.`;
  }
  $('seasonRewardBtn').addEventListener('click', async () => {
    const info = seasonRewardInfo(); if (!info) return;
    $('seasonRewardBtn').disabled = true;
    try { await G.claimSeason(info.key, info.rank.reward); toastMsg(`${SE.monthNo(info.key)}월 시즌 보상! 골드 ${info.rank.reward.toLocaleString('ko-KR')}을 받았어요`); }
    catch (e) { toastMsg(e.user ? e.message : '받지 못했어요. 인터넷 연결을 확인해 주세요.'); }
    $('seasonRewardBtn').disabled = false; refreshSeasonReward();
  });

  // ---------- 응원 ----------
  const CHEER_MSGS = ['화이팅!', '오늘도 한 판?', '대단해요!', '곧 따라잡을게요', '쉬엄쉬엄 해요'];
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } };
  const sentToday = () => { const s = lsGet('game2048.cheer.v1', {}); return s.day === G.dayKey() ? s.to || [] : []; };
  const markSent = (uid) => lsSet('game2048.cheer.v1', { day: G.dayKey(), to: [...sentToday(), uid] });
  const seenToday = () => { const s = lsGet('game2048.cheerseen.v1', {}); return s.day === G.dayKey() ? s.ids || [] : []; };
  let cheerIds = [];

  async function renderHomeCheers(list) {
    const box = $('cheerBox');
    try {
      const cheers = (await C.loadCheers(G.dayKey())).filter((c) => !seenToday().includes(c.id));
      cheerIds = cheers.map((c) => c.id);
      const wrap = $('cheerList'); wrap.textContent = '';
      cheers.forEach((c) => {
        const u = list.find((x) => x.uid === c.from) || {};
        const row = document.createElement('div'); row.className = 'cheer';
        row.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
        const t = document.createElement('div'); t.className = 'cheer__txt';
        const n = nameLine(u, 'pname--cheer');
        t.appendChild(n); t.appendChild(document.createTextNode(c.msg || '화이팅!'));
        row.appendChild(t); wrap.appendChild(row);
      });
      box.hidden = cheers.length === 0;
    } catch (e) { box.hidden = true; }
  }
  $('cheerOk').addEventListener('click', () => { lsSet('game2048.cheerseen.v1', { day: G.dayKey(), ids: [...seenToday(), ...cheerIds] }); $('cheerBox').hidden = true; });

  // 홈의 작은 '우리 기록' 카드 (로그인했고 기록을 받았을 때만)
  let homeRankSeq = 0;
  async function refreshHomeRank() {
    const card = $('homeRank'), seq = ++homeRankSeq;
    if (!(A.enabled && A.user && C.loaded && !C.failed)) { card.hidden = true; $('cheerBox').hidden = true; renderHomeRival([]); return; }
    try {
      const list = await C.loadAll();
      if (seq !== homeRankSeq || effective() !== 'home') return;
      renderHomeRival(list.slice());
      renderRank(list.sort((a, b) => SE.bestOf(b) - SE.bestOf(a)).slice(0, 3), $('homeRankList'), true);
      $('homeSeason').textContent = `${SE.monthNo(SE.key())}월 시즌 · ${SE.leftText()}`;
      renderHomeCheers(list);
      refreshEventBtn(list);
      refreshVoteTag(list);
      card.hidden = list.length === 0;
    } catch (e) { card.hidden = true; }
  }


  // ---------- 듀얼 (친구와 1:1 대결) ----------
  const RT = window.AppDuelLive;   // 실시간 듀얼 (대기실·보드 중계)
  const DUEL_ERR = (e) => (/permission|insufficient/i.test(String(e && (e.code || e.message))) ? '듀얼을 쓰려면 보안 규칙을 먼저 넣어야 해요.' : (e && e.message) || '잠시 뒤에 다시 해 주세요.');
  // 다른 사람 줄에 붙는 '듀얼 신청' 버튼 (눌러서 종류를 고르면 바로 신청돼요)
  function duelAsk(u) {
    const wrap = document.createElement('div'); wrap.className = 'duelask';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn--sub cheerrow__btn';
    const opts = document.createElement('div'); opts.className = 'cheerrow__opts'; opts.hidden = true;
    const busy = D.ready && !D.failed && D.openWith(u.uid);
    btn.textContent = busy ? '듀얼 진행 중' : '⚔ 듀얼 신청'; btn.disabled = !!busy || (D.ready && D.failed);
    btn.addEventListener('click', () => { opts.hidden = !opts.hidden; });
    const ask = (label, k, rt) => {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'chip' + (rt ? ' chip--rt' : ''); c.textContent = label;
      c.addEventListener('click', async () => {
        if (btn.disabled) return;   // 연타 막기
        opts.hidden = true; btn.disabled = true;
        try { await D.challenge(u.uid, k, rt); btn.textContent = '듀얼 신청했어요'; showMsg(`${u.nickname || '친구'}님에게 ${rt ? '실시간 ' : ''}듀얼을 신청했어요!`); if (window.AppNag) window.AppNag.askAfterDuel(u.nickname); }
        catch (err) { btn.disabled = false; showMsg(DUEL_ERR(err)); }
      });
      opts.appendChild(c);
    };
    Object.keys(D.KINDS).forEach((k) => ask(`${D.KINDS[k].name} ${D.KINDS[k].rule}`, k, false));
    if (RT) ask(`⚡ 실시간 ${D.KINDS.ta.name} ${D.KINDS.ta.rule}`, 'ta', true);   // 둘이 같은 시각에, 서로 보드를 보며 (duel-live.js)
    wrap.appendChild(btn); wrap.appendChild(opts);
    return wrap;
  }

  // 프로필 카드의 듀얼 레이팅 (이번 시즌에 한 번이라도 했으면 보여요)
  function renderMeDuel() {
    const box = $('meDuel'); if (!box) return;
    const st = D.ready && !D.failed ? D.stat(C.uid) : null;
    box.hidden = !(st && st.played);
    if (st && st.played) box.textContent = `⚔ 듀얼 ${st.r} · ${st.rank}위 · ${st.w}승 ${st.l}패${st.d ? ' ' + st.d + '무' : ''}`;
  }
  // 홈: 받은 신청이나 도전할 대결이 있을 때만 알려줘요
  function renderHomeDuel() {
    const box = $('homeDuel'); if (!box) return;
    const t = A.enabled && A.user && D.ready && !D.failed ? D.todo() : { total: 0 }, un = A.enabled && A.user ? unseenDuels().length : 0;
    const sy = A.enabled && A.user ? unseenSays().length : 0;
    box.hidden = !(t.total || un || sy) || !flagOn('duel');
    renderHomeCoop();
    if (t.total || un || sy) box.textContent = `⚔ 듀얼 · ${[t.incoming ? `받은 신청 ${t.incoming}건` : '', t.play ? `도전할 대결 ${t.play}건` : '', un ? `새 결과 ${un}건` : '', sy ? `새 한마디 ${sy}건` : ''].filter(Boolean).join(' · ')}  ›`;
  }

  // 홈: 둘이서 한 판에서 내 차례·받은 초대·못 본 결과가 있을 때만
  function renderHomeCoop() {
    const box = $('homeCoop'), t = A.enabled && A.user && flagOn('coop') ? window.AppCoop.todo() : { total: 0 };
    box.hidden = !t.total;
    if (t.total) box.textContent = `둘이서 한 판 · ${[t.turn ? `내 차례 ${t.turn}판` : '', t.invite ? `받은 초대 ${t.invite}건` : '', t.done ? `새 결과 ${t.done}건` : ''].filter(Boolean).join(' · ')}  ›`;
  }

  // ---------- 라이벌 (rival.js): 신청 → 수락하면 서로 라이벌. 프로필 '라이벌' 탭에서 이번 주 점수·라이벌전·듀얼 맞대결 ----------
  // 홈에는 신청이 왔거나 판정 뒤 계속/끝내기를 고를 때만 알림 줄(#homeRivalNote)이 떠요. #rival 주소는 프로필 라이벌 탭으로 이어져요
  const RV = window.AppRival;
  const RV_SEEN = 'game2048.rivalSeen';   // 라이벌 탭에서 마지막으로 본 라이벌전 결과(주)·받은 신청 — 탭 칩의 빨간 점 표시용
  const RV_KEEP = 'game2048.rivalKeep';   // 판정 뒤 '계속하기'를 누른 주 (그 주에는 계속/끝내기 상자를 접어요)
  let rvList = [];
  let pfTab = 'avatar';   // 프로필 꾸미기 탭 (아래 '프로필 꾸미기 탭'에서 써요)
  const rvTabOpen = () => effective() === 'profile' && pfTab === 'rival';
  const rvOn = () => !!(RV && A.enabled && A.user && C.enabled && C.loaded && !C.failed && flagOn('rival'));
  const rvName = (uid) => (rvList.find((u) => u.uid === uid) || {}).nickname || '친구';
  const rvWhen = (ms) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]}) 오전 ${d.getHours()}시`; };
  async function rvDo(fn, okMsg) {
    try { await fn(); if (okMsg) showMsg(okMsg); }
    catch (e) { showMsg(e && e.user ? e.message : /permission|insufficient/i.test(String(e && (e.code || e.message))) ? '저장이 막혔어요. 보안 규칙을 확인해 주세요.' : '하지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
    if (effective() === 'board' || effective() === 'profile') refreshProfile();
    if (rvTabOpen()) renderHomeRival();
  }
  const rvRequest = (u) => rvDo(async () => {
    const out = RV.outgoing;
    if (out && out !== u.uid && !window.confirm(`${rvName(out)}님에게 보낸 신청을 취소하고 ${u.nickname || '이 친구'}님에게 신청할까요?`)) throw Object.assign(new Error(''), { user: true, quiet: true });
    await RV.request(u.uid);
  }, RV.incoming.includes(u.uid) ? `${u.nickname || '친구'}님과 라이벌이 됐어요! 🔥` : `${u.nickname || '친구'}님에게 라이벌 신청을 보냈어요. 수락하면 라이벌이 돼요.`);
  // 친구 한 칸 (사진 + 이름 + 상태 글씨)
  function rvCell(u, tag, onClick, cls) {
    const b = el('button', 'rvpick__btn' + (cls ? ' ' + cls : '')); b.type = 'button';
    b.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
    b.appendChild(el('span', 'rvpick__nm ' + fxCls(u), u.nickname || '친구'));
    if (tag) b.appendChild(el('small', 'rvpick__fan', tag));
    if (onClick) b.addEventListener('click', onClick); else b.disabled = true;
    return b;
  }
  // 이번 주 점수 줄다리기 막대: 내 몫만큼 왼쪽(내 색)이 차요. 둘 다 0이면 반반
  function rvBar(a, b) {
    const bar = el('div', 'rvbar'), fill = el('i', 'rvbar__me');
    const pct = a + b > 0 ? Math.round((a / (a + b)) * 100) : 50;
    fill.style.setProperty('--p', Math.max(4, Math.min(96, pct)) + '%');
    bar.appendChild(fill); bar.appendChild(el('b', 'rvbar__mid'));
    return bar;
  }
  // 받은 신청 줄: 수락 · 거절(이 기기에서 숨김)
  function rvIncoming(box, canAccept) {
    const inc = RV.incoming.map((id) => rvList.find((u) => u.uid === id)).filter(Boolean);
    if (!inc.length) return;
    const sec = el('div', 'rvsec rvsec--req');
    sec.appendChild(el('small', 'rvsec__t', `📨 받은 신청 ${inc.length}건`));
    inc.forEach((u) => {
      const row = el('div', 'rvreq');
      row.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
      row.appendChild(nameLine(u, 'pname--row rvreq__nm', true));
      const ok = el('button', 'btn rvreq__btn', '수락'); ok.type = 'button'; ok.disabled = !canAccept;
      ok.addEventListener('click', () => {
        const out = RV.outgoing;
        if (!window.confirm(`${u.nickname || '이 친구'}님의 라이벌 신청을 받을까요?${out ? `\n${rvName(out)}님에게 보낸 신청은 취소돼요.` : ''}\n라이벌이 되면 다음 월요일 판정까지 바꿀 수 없어요.`)) return;
        rvDo(() => RV.accept(u.uid), `${u.nickname || '친구'}님과 라이벌이 됐어요! 🔥`);
      });
      const no = el('button', 'btn btn--sub rvreq__btn', '거절'); no.type = 'button';
      no.addEventListener('click', () => { RV.decline(u.uid); showMsg('신청을 숨겼어요. 친구가 신청을 취소하면 완전히 사라져요.'); });
      row.appendChild(ok); row.appendChild(no); sec.appendChild(row);
    });
    if (!canAccept) sec.appendChild(el('small', 'rvsec__prev', '지금 라이벌이 있어서 받을 수 없어요. 라이벌을 끝내면 받을 수 있어요.'));
    box.appendChild(sec);
  }
  // 라이벌이 없을 때: 받은 신청 + 보낸 신청 + 친구에게 신청하기
  function rvEmpty(box) {
    box.appendChild(el('h2', 'rivalcard__h', '🔥 라이벌 신청'));
    box.appendChild(el('p', 'rivalcard__lead', '친구에게 신청하고 상대가 수락하면 라이벌이 돼요. 매주 점수로 라이벌전을 벌이고, 이기면 월요일에 조커 1장!'));
    rvIncoming(box, true);
    const out = RV.outgoing;
    if (out) {
      const u = rvList.find((x) => x.uid === out) || { uid: out, nickname: '친구' };
      const sec = el('div', 'rvsec rvsec--req');
      sec.appendChild(el('small', 'rvsec__t', '📤 보낸 신청'));
      const row = el('div', 'rvreq');
      row.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
      const t = el('div', 'rvreq__nm'); t.appendChild(nameLine(u, 'pname--row', true)); t.appendChild(el('small', '', '수락을 기다리는 중이에요')); row.appendChild(t);
      const x = el('button', 'btn btn--sub rvreq__btn', '취소'); x.type = 'button';
      x.addEventListener('click', () => { if (window.confirm('보낸 신청을 취소할까요?')) rvDo(() => RV.cancel(), '신청을 취소했어요.'); });
      row.appendChild(x); sec.appendChild(row); box.appendChild(sec);
    }
    const sec = el('div', 'rvsec');
    sec.appendChild(el('small', 'rvsec__t', out ? '다른 친구에게 신청하기' : '친구에게 신청하기'));
    const pick = el('div', 'rvpick');
    const friends = rvList.filter((u) => u.uid !== C.uid && u.nickname && u.uid !== out);
    if (!friends.length) pick.appendChild(el('p', 'foot', '아직 신청할 친구가 없어요.'));
    friends.forEach((u) => {
      const inc = RV.incoming.includes(u.uid), busy = !inc && RV.isTaken(u.uid);
      pick.appendChild(rvCell(u, inc ? '신청 옴' : busy ? '라이벌 있음' : '', busy ? null : () => {
        if (!window.confirm(inc ? `${u.nickname}님의 신청을 받아 라이벌이 될까요?` : `${u.nickname}님에게 라이벌 신청을 보낼까요?`)) return;
        rvRequest(u);
      }, busy ? 'rvpick__btn--off' : ''));
    });
    sec.appendChild(pick); box.appendChild(sec);
  }
  function renderHomeRival(list) {
    if (list) { rvList = list; rvJudge(); }
    rvMenu();
    const box = $('rivalCard'); if (!box || !rvTabOpen()) return;   // 카드는 프로필 라이벌 탭에서만 그려요. 홈에는 고를 게 있을 때 알림 줄 한 줄만
    if (!rvOn() || !rvList.length) { box.hidden = true; return; }
    const tid = RV.partner, them = tid ? rvList.find((u) => u.uid === tid) : null;
    box.textContent = '';
    box.className = 'card rivalcard' + (them ? '' : ' rivalcard--empty');
    if (!them) { rvEmpty(box); box.hidden = false; return; }
    const mine = Object.assign({}, rvList.find((u) => u.uid === C.uid) || {}, { uid: C.uid, nickname: C.nickname, avatar: C.avatar, frame: C.frame, photo: C.photo, nameFx: C.nameFx });
    const wk = RV.week(rvList, them.uid), L = RV.lock();
    box.appendChild(el('h2', 'rivalcard__h', '🔥 라이벌'));
    // 나 vs 라이벌 — 지난주 라이벌전 결과(이번 주 동안): 이긴 쪽 사진에 왕관, 진 쪽에 '복수전!' 도장
    const face = el('div', 'rvface');
    const rec = G.rivalRecord(), lastRes = rec.last && rec.last.k === W.prevKey() ? rec.last.res : '';
    const side = (u, cls, won) => {
      const s = el('div', 'rvface__side ' + cls), av = el('div', 'rvface__av');
      av.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
      if (won === true) av.appendChild(el('span', 'rvcrown', '👑'));
      if (won === false) av.appendChild(el('span', 'rvstamp', '복수전!'));
      s.appendChild(av); s.appendChild(nameLine(u, 'pname--row', true)); return s;
    };
    const wonMe = lastRes === 'w' ? true : lastRes === 'l' ? false : null;
    face.appendChild(side(mine, 'rvface__side--me', wonMe)); face.appendChild(el('b', 'rvface__vs', 'VS')); face.appendChild(side(them, 'rvface__side--them', wonMe == null ? null : !wonMe));
    box.appendChild(face);
    // 이번 주 점수
    const sec = el('div', 'rvsec');
    sec.appendChild(el('small', 'rvsec__t', '이번 주 점수 · 일반·오늘의 도전·듀얼·토너먼트'));
    const nums = el('div', 'rvnums');
    nums.appendChild(el('b', 'rvnums__me' + (wk.me > wk.them ? ' rvnums--lead' : ''), nf(wk.me)));
    nums.appendChild(rvBar(wk.me, wk.them));
    nums.appendChild(el('b', 'rvnums__them' + (wk.them > wk.me ? ' rvnums--lead' : ''), nf(wk.them)));
    sec.appendChild(nums);
    const gap = Math.abs(wk.me - wk.them);
    sec.appendChild(el('p', 'rvsec__say' + (wk.me > wk.them ? ' rvsec__say--up' : wk.me < wk.them ? ' rvsec__say--down' : ''),
      !wk.me && !wk.them ? '이번 주는 아직 둘 다 0점이에요. 먼저 치고 나가 볼까요?'
        : wk.me > wk.them ? `${nf(gap)}점 앞서고 있어요!`
          : wk.me < wk.them ? `${nf(gap)}점 뒤지고 있어요. 한 판 더?` : '딱 동점이에요!'));
    if (lastRes) sec.appendChild(el('small', 'rvsec__prev', `지난주 라이벌전 ${nf(wk.pme)} : ${nf(wk.pthem)} · ${lastRes === 'w' ? '승리 👑 조커 1장' : lastRes === 'l' ? '패배 · 이번 주는 복수전!' : '무승부'}`));
    // 이번 주가 판정되는지: 목요일 6시 뒤에 라이벌이 됐으면 다음 주부터
    const ws = RV.weekStart(W.key());
    if (RV.pairedAt >= ws + 3 * 864e5) sec.appendChild(el('small', 'rvsec__prev', '목요일 오전 6시 뒤에 라이벌이 돼서 라이벌전은 다음 주부터 판정해요.'));
    // 라이벌전 통산 전적과 다음 칭호까지 남은 승수
    const nextT = TITLES.filter((t) => t.rvw && !t.off && !G.owns('title:' + t.id)).sort((a, b) => a.rvw - b.rvw)[0];
    const recTxt = rec.w + rec.l + rec.d ? `라이벌전 통산 ${rec.w}승 ${rec.l}패${rec.d ? ' ' + rec.d + '무' : ''}` : '이번 주에 이기면 월요일에 조커 1장!';
    const nextTxt = !nextT ? '' : rec.w >= nextT.rvw ? ` · 상점에서 '${nextT.name}' 받기` : ` · '${nextT.name}'까지 ${nextT.rvw - rec.w}승`;
    sec.appendChild(el('small', 'rvsec__rec', recTxt + nextTxt));
    box.appendChild(sec);
    // 듀얼 맞대결 (이번 시즌)
    if (flagOn('duel')) {
      const ds = el('div', 'rvsec rvsec--duel');
      ds.appendChild(el('small', 'rvsec__t', `⚔ 듀얼 맞대결 · ${SE.monthNo(SE.key())}월 시즌`));
      const v = D.ready && !D.failed ? D.vs(them.uid) : null;
      ds.appendChild(el('p', 'rvsec__duel', !v ? '전적을 불러오는 중이에요.' : !v.n ? '아직 맞대결이 없어요.'
        : `${v.w}승 ${v.l}패${v.d ? ' ' + v.d + '무' : ''} · 최근 ${v.last === 'w' ? '승' : v.last === 'l' ? '패' : '무'}`));
      if (v) ds.appendChild(duelAsk(them));
      box.appendChild(ds);
    }
    // 잠금 · 판정 뒤 계속/끝내기 (월요일 6시 ~ 목요일 6시)
    const lk = el('div', 'rvsec rvlock');
    if (L.locked) lk.appendChild(el('small', 'rvlock__t', `🔒 ${rvWhen(L.until)} 판정까지 라이벌을 바꿀 수 없어요`));
    else if (L.canEnd) {
      const kept = lsGet(RV_KEEP, {}).k === W.key() + ':' + them.uid;
      lk.appendChild(el('small', 'rvlock__t', kept ? `이번 주도 계속해요. ${rvWhen(L.endBy)} 전까지는 끝낼 수 있어요.` : `이번 주도 ${them.nickname}님과 계속할까요? ${rvWhen(L.endBy)} 전까지 고를 수 있고, 그대로 두면 계속이에요.`));
      const row = el('div', 'rvlock__row');
      if (!kept) { const k = el('button', 'btn rvreq__btn', '계속하기'); k.type = 'button'; k.addEventListener('click', () => { lsSet(RV_KEEP, { k: W.key() + ':' + them.uid }); renderHomeRival(); }); row.appendChild(k); }
      const x = el('button', 'btn btn--sub rvreq__btn', '라이벌 끝내기'); x.type = 'button';
      x.addEventListener('click', () => { if (window.confirm(`${them.nickname}님과 라이벌을 끝낼까요?\n이번 주 라이벌전은 판정하지 않아요. 지금까지의 승수와 칭호는 그대로예요.`)) rvDo(() => RV.end(), '라이벌을 끝냈어요.'); });
      row.appendChild(x); lk.appendChild(row);
    }
    box.appendChild(lk);
    rvIncoming(box, false);
    box.hidden = false;
  }
  // 지난주 라이벌전 판정: 홈을 그릴 때 아직 안 남긴 주면 한 번 기록해요 (이기면 조커 1장)
  // 상대가 라이벌을 끝냈으면 판정을 먼저 한 뒤 내 쪽도 정리해요
  let rvJudging = '', rvLeaving = false;
  async function rvJudge() {
    if (!rvOn() || !RV.live) return;
    const r = RV.prevResult(rvList);
    if (r && rvJudging !== r.k && !['rvw:', 'rvl:', 'rvd:'].some((p) => G.owns(p + r.k))) {
      rvJudging = r.k;
      try {
        const got = await G.claimRival(r.k, r.res);
        const name = rvName(r.uid);
        const jk = got.joker ? (JOKER_INFO.find((j) => j.id === got.joker) || {}).name : '';
        toastMsg(r.res === 'w' ? `👑 지난주 라이벌전 승리! ${nf(r.me)} : ${nf(r.them)}${jk ? ` · 조커 '${jk}' 1장을 받았어요` : ''}`
          : r.res === 'l' ? `지난주 라이벌전은 ${name}님 승리 (${nf(r.me)} : ${nf(r.them)}) · 이번 주는 복수전!` : `지난주 라이벌전은 무승부! (${nf(r.me)} : ${nf(r.them)})`);
        $('homeShopTag').hidden = G.claimable() === 0 && !playReady().length;
      } catch (e) { if (!(e && e.user)) { rvJudging = ''; return; } }   // 인터넷 문제면 다음에 다시 해요 (정리도 미뤄요)
    }
    if (RV.ended && !rvLeaving) {
      rvLeaving = true;
      const name = rvName(RV.target);
      try { await RV.leave(); toastMsg(`${name}님이 라이벌을 끝냈어요. 새 라이벌에게 신청해 보세요.`); } catch (e) { /* 다음에 다시 */ }
      rvLeaving = false;
    }
    if (rvTabOpen()) renderHomeRival();
    rvMenu();
  }
  // 랭킹에서 친구 줄을 누르면 나오는 버튼: 라이벌 신청 / 신청 받기 / 보낸 신청 / 내 라이벌
  function rivalAsk(u) {
    const b = el('button', 'btn btn--sub cheerrow__btn rvask'); b.type = 'button';
    const P = RV.partner, inc = RV.incoming.includes(u.uid);
    if (P === u.uid) { b.textContent = '🔥 내 라이벌'; b.classList.add('rvask--on'); b.addEventListener('click', () => go('rival')); }
    else if (P) { b.textContent = '라이벌이 있어요'; b.disabled = true; }
    else if (RV.outgoing === u.uid) { b.textContent = '신청 보냄 · 수락 기다리는 중'; b.addEventListener('click', () => go('rival')); }
    else if (inc) { b.textContent = '📨 라이벌 신청 받기'; b.classList.add('rvask--on'); b.addEventListener('click', () => { if (window.confirm(`${u.nickname || '이 친구'}님의 라이벌 신청을 받을까요?\n라이벌이 되면 다음 월요일 판정까지 바꿀 수 없어요.`)) rvRequest(u); }); }
    else if (RV.isTaken(u.uid)) { b.textContent = '이미 라이벌이 있는 친구예요'; b.disabled = true; }
    else { b.textContent = '🔥 라이벌 신청'; b.addEventListener('click', () => { if (window.confirm(`${u.nickname || '이 친구'}님에게 라이벌 신청을 보낼까요?`)) rvRequest(u); }); }
    return b;
  }
  // 라이벌 탭 칩의 빨간 점: 아직 안 본 라이벌전 결과·새로 받은 신청, 또는 지금 고를 게 있을 때
  const rvSeen = () => { const v = lsGet(RV_SEEN, {}); return v && v.owner === C.uid ? v : { owner: C.uid, k: '', fans: [] }; };
  const rvMarkSeen = () => { lsSet(RV_SEEN, { owner: C.uid, k: (G.rivalRecord().last || {}).k || '', fans: RV.incoming }); rvMenu(); };
  function rvNews() {
    if (!rvOn()) return false;
    const seen = rvSeen(), rec = G.rivalRecord(), pk = W.prevKey();
    return !!(rec.last && rec.last.k === pk && seen.k !== pk) || RV.incoming.some((id) => !(seen.fans || []).includes(id));
  }
  // 지금 내가 해야 할 일: 받은 신청(라이벌이 없을 때만 받을 수 있어요) · 판정 뒤 계속/끝내기(아직 '계속하기'를 안 눌렀을 때)
  function rvTodo() {
    if (!rvOn()) return null;
    const P = RV.partner, inc = RV.incoming;
    if (!P && inc.length) return { k: 'req', inc };
    if (P) {
      const L = RV.lock();
      if (L.canEnd && lsGet(RV_KEEP, {}).k !== W.key() + ':' + P) return { k: 'keep', uid: P, endBy: L.endBy };
    }
    return null;
  }
  // 홈 알림 줄 + 프로필 탭 칩 (라이벌 기능이 꺼졌거나 로그인 전이면 둘 다 숨겨요)
  function rvMenu() {
    const on = !!(RV && flagOn('rival') && A.enabled && A.user);
    const chip = $('pfTabRival'); if (chip) chip.hidden = !on;
    const note = $('homeRivalNote'); if (!note) return;
    const todo = rvTodo();
    note.hidden = !todo;
    $('pfTabRivalDot').hidden = !(todo || rvNews());
    if (!todo) return;
    note.textContent = '';
    note.appendChild(el('span', 'homervnote__ic', todo.k === 'req' ? '📨' : '🔥'));
    note.appendChild(el('span', 'homervnote__t', todo.k === 'req'
      ? `${rvName(todo.inc[0])}님${todo.inc.length > 1 ? ` 외 ${todo.inc.length - 1}명` : ''}이 라이벌 신청을 보냈어요`
      : `이번 주도 ${rvName(todo.uid)}님과 라이벌을 계속할까요? ${rvWhen(todo.endBy)} 전까지`));
    note.appendChild(el('b', 'homervnote__go', todo.k === 'req' ? '보기 ›' : '고르기 ›'));
  }
  // 라이벌 탭을 열면: 기록을 받아 카드를 그리고, 지금 소식을 본 것으로 적어요
  async function refreshRival() {
    const box = $('rivalCard');
    if (!rvOn()) { box.hidden = true; $('rivalOff').hidden = false; return; }
    $('rivalOff').hidden = true;
    try {
      renderHomeRival(await C.loadAll());
      D.load().then(() => { if (rvTabOpen()) renderHomeRival(); }).catch(() => {});
    } catch (e) { box.hidden = true; }
    rvMarkSeen();
  }
  window.addEventListener('rival:change', () => { rvMenu(); if (rvTabOpen()) { rvJudge(); rvMarkSeen(); } });
  // 내 주간 점수가 서버에 올라가면 읽어 둔 목록도 새 점수로 바꿔요 (안 바꾸면 카드를 다시 그릴 때 올리기 전 점수로 되돌아가 보여요)
  window.addEventListener('week:saved', (e) => {
    const u = rvList.find((x) => x.uid === e.detail.uid); if (!u) return;
    u.week = e.detail.week; if (rvTabOpen()) renderHomeRival();
  });
  window.addEventListener('rival:fans', () => { const n = effective(); if (n === 'profile' || n === 'board') refreshProfile(); });   // 랭킹의 라이벌 표시
  // 새 신청이 오거나, 내 신청을 받아 라이벌이 되면 한 번 알려줘요
  window.addEventListener('rival:fan', async (e) => {
    if (!rvOn()) return;
    let list = rvList;
    if (!e.detail.every((id) => list.some((u) => u.uid === id))) { try { list = await C.loadAll(); rvList = list; } catch (err) { /* 이름 없이 알려요 */ } }
    const nm = (id) => (list.find((u) => u.uid === id) || {}).nickname || '친구';
    const paired = e.detail.filter((id) => id === RV.partner), asked = e.detail.filter((id) => id !== RV.partner);
    if (paired.length) toastMsg(`🔥 ${nm(paired[0])}님이 신청을 받았어요! 이제 라이벌이에요`);
    else if (asked.length) toastMsg(`📨 ${asked.map(nm).join(', ')}님이 라이벌 신청을 보냈어요`);
  });

  let duelUsers = [], duelSeq = 0, duelSure = '';
  const tnBot = (uid) => (window.AppTourney && window.AppTourney.botOf ? window.AppTourney.botOf(uid) : null);   // 토너먼트봇 (사람 목록에는 없어요)
  const duName = (uid) => { const b = tnBot(uid); if (b) return b.nickname; const u = duelUsers.find((x) => x.uid === uid); return (u && u.nickname) || '친구'; };
  const duUser = (uid) => tnBot(uid) || duelUsers.find((x) => x.uid === uid) || { uid };
  function duelWho(uid, sub) {
    const u = duUser(uid), wrap = el('div', 'duelrow__who');
    wrap.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
    const t = el('div', 'duelrow__txt'); t.appendChild(nameLine(u, 'pname--row'));
    if (sub) t.appendChild(el('small', '', sub));
    wrap.appendChild(t);
    return wrap;
  }
  const duBtn = (text, fn, sub) => { const b = el('button', 'btn ' + (sub ? 'btn--sub ' : '') + 'duelrow__btn', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const duKind = (d) => `${d.rt ? '⚡ 실시간 ' : ''}${D.KINDS[d.m].name} ${D.KINDS[d.m].rule}`;
  const duAct = (fn) => async () => { try { await fn(); } catch (e) { showMsg(DUEL_ERR(e)); } };

  // 듀얼 대치·결과 화면의 프로필 한 칸: 사진 → 이름 한 줄 → 등급 배지 줄 (이름 길이·배지 유무와 상관없이 좌우가 같은 높이에 와요)
  function duelProfile(host, u) {
    const av = el('div', 'duelpf__av'); av.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo)); host.appendChild(av);
    host.appendChild(nameLine(u, 'pname--big pname--duel', true));
    const rk = el('div', 'duelpf__rk');
    if (u && !(window.AppTourney && window.AppTourney.isBot(u.uid)) && rankOf(SE.bestOf(u))) rk.appendChild(rankBadge(SE.bestOf(u)));
    host.appendChild(rk);
  }

  // 시작 전 대치 화면: 나 vs 상대, 3·2·1 뒤에 게임이 열려요
  // 대기실·3·2·1 동안 뒤로 밀기 등으로 화면이 바뀌면 홈이 보였다가 시간이 되면 판이 열려서, '홈으로 나갔다가 돌아와서 시작'처럼 보였어요.
  // starting: 3·2·1 이 시작돼서 이제 판이 꼭 열려요. 그동안은 다른 화면으로 못 가고(popstate), 덮은 화면은 판이 그려진 뒤에 걷어요
  let starting = false;
  const liftCover = (box) => { let done = false; const f = () => { if (!done) { done = true; box.hidden = true; } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 300); };
  function playVs(d, other) {
    starting = true;
    return new Promise((resolve) => {
      const fill = (box, uid) => {
        const u = duUser(uid); box.textContent = '';
        duelProfile(box, u);
        box.appendChild(el('small', '', `레이팅 ${D.stat(uid).r}`));
      };
      fill($('vsMe'), C.uid); fill($('vsOpp'), other);
      $('vsMode').textContent = duKind(d);
      const cnt = $('vsCount'); cnt.textContent = '';
      $('duelVs').hidden = false;
      const say = (t) => { cnt.textContent = ''; cnt.appendChild(el('span', '', t)); };
      [['3', 1300], ['2', 2150], ['1', 3000], ['시작!', 3850]].forEach(([t, ms]) => setTimeout(() => say(t), ms));
      setTimeout(() => { starting = false; liftCover($('duelVs')); resolve(); }, 4500);
    });
  }

  // ---------- 판 화면 위쪽의 상대 선수 카드 (#rtPanel, css/duel-live.css) ----------
  // 상대의 카드 배경·테두리·프레임·이름 효과·대표 몬스터를 그대로 보여줘요. 실시간 듀얼의 점수·미니 보드·시간은 duel-live.js 가, 보통 듀얼은 아래 oppTick 이 채워요
  let oppD = null;   // 보통 듀얼: 지금 두는 대결 문서
  function drawOpp(d, other, rt) {
    const u = duUser(other), me = duUser(C.uid), card = $('rtCard'), p = $('rtPanel');
    const put = (id, e) => { $(id).textContent = ''; if (e) $(id).appendChild(e); };
    card.className = 'rtp__card' + (bgCls(u.bg, u.owned) || ' rtp__card--plain') + (window.AppEdges ? window.AppEdges.cls(u.owned || [], u.uid) : '');
    MYBG.put(card, u.bg, u.owned);
    put('rtAv', avatarEl(u.avatar, u.nickname, u.frame, u.photo));
    put('rtMyAv', avatarEl(me.avatar, me.nickname, me.frame, me.photo));
    put('rtName', nameLine(u, 'pname--big', rt));   // 실시간은 옆에 미니 보드가 있어서 등급 배지를 빼요
    const m = MON_OPEN() ? window.AppMonster.compOf(u.owned || []) : null;
    put('rtMon', m ? window.AppMonster.sprite(m.m, m.stage, 1, 'idle') : null);
    p.dataset.kind = rt ? 'rt' : 'nm';
    $('rtPtLbl').textContent = $('rtGap').textContent = ''; $('rtTugBox').style.visibility = ''; $('rtFlip').className = 'rtp__flip';
    oppD = rt ? null : d;
    p.hidden = !!rt;   // 실시간은 RT.play 가 판을 열면서 보여줘요
    oppTick();
  }
  // 보통 듀얼: 상대가 먼저 끝냈으면 그 점수가 목표, 아니면 어디까지 했는지만 (하는 중인 점수는 끝나야 알 수 있어요)
  function oppTick() {
    const g = window.Game2048;
    if (!oppD || !g.duel || g.duel.id !== oppD.id) return;
    const M = D.mine(), x = M.active.concat(M.recent).find((e) => e.d.id === oppD.id);
    if (x) oppD = x.d;
    const o = D.sideOf(oppD) === 'a' ? 'b' : 'a', done = oppD['f' + o] === true, ing = !done && oppD['s' + o] != null;
    const mine = g.snap().s, goal = done ? oppD['s' + o] || 0 : 0, p = $('rtPanel');
    $('rtLive').textContent = done ? '먼저 끝냄' : ing ? '하는 중' : '아직 안 함';
    $('rtLive').className = 'rtp__live' + (done ? ' rtp__live--end' : ing ? '' : ' rtp__live--lost');
    $('rtPtLbl').textContent = done ? '넘을 점수' : ing ? '점수는 끝나면 보여요' : '내가 먼저 도전해요!';
    $('rtOpp').textContent = done ? nf(goal) : '';
    $('rtMe').textContent = nf(mine);
    $('rtTugBox').style.visibility = done ? '' : 'hidden';
    $('rtTug').style.width = Math.max(3, Math.min(97, ((mine + 1) / (mine + goal + 2)) * 100)) + '%';
    $('rtGap').textContent = !done ? '' : mine > goal ? `${nf(mine - goal)}점 앞서요!` : mine === goal ? '동점!' : `${nf(goal - mine)}점 남음`;
    p.classList.toggle('rtp--ahead', done && mine > goal);
  }
  window.addEventListener('game2048:duelhud', oppTick);
  window.addEventListener('duel:change', oppTick);

  async function startDuel(d) {
    try { await D.begin(d.id); } catch (e) { showMsg(DUEL_ERR(e)); return; }
    duelSure = '';
    const other = d.a === C.uid ? d.b : d.a;
    await playVs(d, other);
    window.Game2048.setMode(D.KINDS[d.m].mode, { duel: { id: d.id, seed: d.seed, label: `vs ${duName(other)}` } });
    drawOpp(d, other, false);
    go('game');
  }

  // ---------- 실시간 듀얼 대기실 → 3·2·1 → 동시에 시작 (duel-live.js) ----------
  // 둘 다 대기실에 들어와 '준비'를 누르면, 두 준비 시각 중 늦은 쪽 + 4.5초(서버 시각)에 같이 시작해요
  // 5분 안에 안 모이면 대기실만 닫고 대결은 그대로 둬요 (마감 48시간 안에 다시 만나면 돼요)
  let rtOpen = null, rtView = null;   // rtView: 지금 대기실의 두 선수 카드 { me, opp, st, poke, oppPoke, oppSays, clashAt }
  const rtSnd = (n, v) => { if (window.AppSound) window.AppSound.play(n, v); };
  // 대기실 한마디: k 는 중계 문서에 싣는 기호 (상대 미니 보드가 빈칸으로 읽는 기호만 써요), b 버튼 글자, t 말풍선 글자
  const RT_SAYS = [
    { k: '!', b: '덤벼!', t: '덤벼!!' }, { k: '@', b: '빨리!', t: '빨리 준비해~' }, { k: '#', b: 'ㅋㅋㅋ', t: 'ㅋㅋㅋㅋㅋ' },
    { k: '$', b: '살살~', t: '살살 해 줘…' }, { k: '%', b: '파이팅', t: '좋은 승부 하자!' }, { k: '&', b: '압살각', t: '오늘 압살각인데?' }
  ];
  const RT_HOP = '*';   // 내 카드를 누르면 내 몬스터가 폴짝 (말풍선 없이)

  // 선수 카드 한 장: 그 사람의 카드 배경·테두리·세트 효과·이름 효과·칭호 + 대표 몬스터 + 상태 띠
  // set('away'|'here'|'ok') 로 상태를 바꿔요. 진영 칸에 여러 장 넣어도 되게 따로 만들어요
  // au = 결투장 실시간 배틀(arena-live.js)이 넘기는 사람: 레이팅 줄 없이, 몬스터는 mon() 으로 골라 넣어요
  function lobbyCard(uid, tag, au) {
    const u = au || duUser(uid), card = el('div', 'rtl__card' + (bgCls(u.bg, u.owned) || ' rtl__card--plain') + (window.AppEdges ? window.AppEdges.cls(u.owned || [], u.uid) : ''));
    card.appendChild(el('i', 'rtl__shade')); card.appendChild(el('span', 'rtl__tag', tag));
    const av = el('div', 'rtl__av'); av.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo)); card.appendChild(av);
    card.appendChild(nameLine(u, 'pname--big pname--duel', true));
    const t = titleOf(u.title); card.appendChild(el('div', 'rtl__title', t ? t.name : ''));
    const rk = el('div', 'duelpf__rk'); if (rankOf(SE.bestOf(u))) rk.appendChild(rankBadge(SE.bestOf(u))); card.appendChild(rk);
    const ds = D.stat(uid); if (!au) card.appendChild(el('div', 'rtl__rate', `레이팅 ${ds.r}` + (ds.played ? ` · ${ds.w}승 ${ds.l}패` : '')));
    const stage = el('div', 'rtl__stage'), mon = el('div', 'rtl__mon'); let p = au ? null : MON_OPEN() ? window.AppMonster.compOf(u.owned || []) : null;
    stage.appendChild(mon); if (!p) stage.classList.add('rtl__stage--none');
    card.appendChild(stage);
    const act = (a) => { if (!p) mon.textContent = ''; else { mon.textContent = ''; mon.appendChild(window.AppMonster.sprite(p.m, p.stage, 1, a)); } };
    const bar = el('small', 'rtl__st', ''); card.appendChild(bar);
    MYBG.put(card, u.bg, u.owned); if (SETS) SETS.decoUser(card, u);
    const once = (cls, ms) => { card.classList.remove(cls); void card.offsetWidth; card.classList.add(cls); clearTimeout(card['_' + cls]); card['_' + cls] = setTimeout(() => card.classList.remove(cls), ms); };
    const pop = (cls, text, ms) => { const e = el('span', cls, text); card.appendChild(e); setTimeout(() => e.remove(), ms); return e; };
    let state = '', bub = null, hopT = 0;
    const rest = () => act(state === 'away' ? 'sleep' : state === 'ok' ? 'happy' : 'idle');
    return {
      el: card, name: u.nickname || '친구',
      set(v, text) {
        bar.textContent = text;
        if (v === state) return;
        const was = state; state = v; card.dataset.st = v; clearTimeout(hopT); rest();
        if (was === 'away') { once('is-enter', 900); pop('rtl__pop rtl__pop--in', '입장!', 1100); }
        if (v === 'ok') once('is-ready', 700);
      },
      // 맞았을 때: 카드가 흔들리고 맞은 자리에 글자가 튀어요
      hit(n) { once('is-hit', 260); const e = pop('rtl__pop rtl__pop--hit', n % 10 === 0 ? `${n}연타!` : ['퍽!', '콕!', '톡!'][n % 3], 600); e.style.left = 22 + Math.random() * 56 + '%'; e.style.top = 18 + Math.random() * 45 + '%'; },
      lunge() { once('is-lunge', 260); },
      hop() { act('happy'); once('is-hop', 720); clearTimeout(hopT); hopT = setTimeout(rest, 1400); },
      mon(m, st) { p = m ? { m, stage: st } : null; stage.classList.toggle('rtl__stage--none', !p); rest(); },
      say(text) { if (bub) bub.remove(); bub = pop('rtl__bub', text, 2600); }
    };
  }
  window.AppLobbyCard = (u, tag) => lobbyCard(u.uid, tag, u);
  function rtSayBtns() {   // 한마디 버튼 (대기실을 처음 열 때 한 번 만들어요)
    const box = $('rlSays'); if (box.children.length) return;
    RT_SAYS.forEach((x) => {
      const b = el('button', 'rtl__say', x.b); b.type = 'button';
      b.addEventListener('click', () => { if (rtView && RT.say(x.k)) { rtView.me.say(x.t); rtSnd('tok', 4); } });
      box.appendChild(b);
    });
  }
  // 기싸움: 두드린 횟수 차이만큼 가운데 금이 상대 쪽으로 밀려요 (승부에는 상관없는 장난이에요)
  function rtTug(a, b) {
    const pct = 50 + Math.max(-22, Math.min(22, (a - b) * 1.2));
    $('rtLobby').style.setProperty('--cut', pct + '%'); $('rlTug').style.width = pct + '%';
  }
  function rtClash(side) {   // 1초 안에 둘 다 두드리면 가운데에서 부딪혀요
    const v = rtView, now = Date.now(); v[side] = now;
    if (Math.abs((v.hitA || 0) - (v.hitB || 0)) > 1000 || now - (v.clashAt || 0) < 500) return;
    v.clashAt = now; const vs = $('rlVs'); vs.classList.remove('is-clash'); void vs.offsetWidth; vs.classList.add('is-clash');
  }
  function closeLobby(stay, lift) {   // lift: 판이 그려진 뒤에 걷어요 (rtGo)
    if (lift) liftCover($('rtLobby')); else $('rtLobby').hidden = true;
    if (!stay && rtOpen && RT) RT.leave();
    rtOpen = null; rtView = null;
  }
  async function openLobby(d) {
    if (!RT || rtOpen) return;
    const other = d.a === C.uid ? d.b : d.a, box = $('rtLobby');
    rtOpen = d; rtSayBtns();
    let started = false;
    const me = lobbyCard(C.uid, '나'), opp = lobbyCard(other, '상대');
    [['rlMe', me], ['rlOpp', opp]].forEach(([id, c]) => { $(id).textContent = ''; $(id).appendChild(c.el); });
    const view = rtView = { me, opp, oppPoke: -1, oppSays: -1 };
    me.set('here', '들어가는 중'); opp.set('away', '아직 안 왔어요');
    box.dataset.me = 'here'; box.dataset.opp = 'away'; delete box.dataset.go; $('rlCount').textContent = ''; rtTug(0, 0);
    const rec = D.vs(other);
    $('rlRec').textContent = rec.n ? `이번 시즌 맞대결 ${rec.w}승 ${rec.l}패${rec.d ? ` ${rec.d}무` : ''}` : '이번 시즌 첫 맞대결!';
    $('rlMode').textContent = `${D.KINDS.ta.name} ${D.KINDS.ta.rule}`;
    $('rlMsg').textContent = '대기실에 들어가는 중이에요...'; $('rlLeft').textContent = ''; $('rlReady').disabled = true;
    box.hidden = false;
    const draw = (st) => {
      if (!st || started || rtOpen !== d) return;
      if (st.go) { started = true; rtGo(d, other, st.goLocal); return; }
      if (st.left <= 0) { closeLobby(); showMsg('상대가 오지 않아 대기실을 닫았어요. 대결은 그대로 남아 있어요.'); return; }
      $('rlReady').disabled = false;
      const sm = st.meReady ? 'ok' : 'here', so = st.oppReady ? 'ok' : st.oppHere ? 'here' : 'away';
      if (so !== box.dataset.opp) { if (box.dataset.opp === 'away') rtSnd('smash'); else if (so === 'ok') rtSnd('pound', 3); }
      box.dataset.me = sm; box.dataset.opp = so;
      me.set(sm, sm === 'ok' ? '준비 완료!' : '대기실에 있어요');
      opp.set(so, so === 'ok' ? '준비 완료!' : so === 'here' ? '대기실에 있어요' : '아직 안 왔어요');
      // 상대가 보낸 장난: 처음 본 값(또는 다시 들어와 0 이 된 값)은 기준으로만 삼아요
      if (!st.oppHere) { view.oppPoke = view.oppSays = -1; } else {
        const dn = view.oppPoke < 0 ? 0 : st.oppPoke - view.oppPoke, from = view.oppPoke;
        for (let i = 0; i < Math.min(6, dn); i++) setTimeout(() => { if (rtView !== view || started) return; opp.lunge(); me.hit(from + i + 1); rtClash('hitB'); rtSnd('tok', 1); }, i * 75);
        view.oppPoke = st.oppPoke;
        if (view.oppSays >= 0 && st.oppSays > view.oppSays) {
          const x = RT_SAYS.find((s) => s.k === st.oppSym);
          if (x) { opp.say(x.t); rtSnd('tok', 4); } else if (st.oppSym === RT_HOP) opp.hop();
        }
        view.oppSays = st.oppSays;
      }
      rtTug(st.poke, st.oppPoke);
      $('rlReady').textContent = st.meReady ? '준비 취소' : '준비 완료';
      $('rlReady').classList.toggle('btn--sub', st.meReady);
      $('rlMsg').textContent = !st.oppHere ? `${duName(other)}님에게 알림을 보냈어요. 들어오면 같이 준비를 눌러요.`
        : st.meReady ? (st.oppReady ? '곧 시작해요!' : `${duName(other)}님이 준비를 누르면 바로 시작해요.`)
        : st.oppReady ? `${duName(other)}님은 준비됐어요! 준비를 누르면 시작해요.` : '상대 카드를 두드려 기싸움! 둘 다 준비하면 시작해요.';
      const s = Math.ceil(st.left / 1000);
      $('rlLeft').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} 뒤에 대기실이 닫혀요`;
      $('rlFuse').firstElementChild.style.width = (st.left / RT.LOBBY_MS * 100) + '%'; $('rlFuse').classList.toggle('low', s <= 60);
    };
    try { await RT.enter(d, draw); } catch (e) { closeLobby(true); showMsg(DUEL_ERR(e)); }
  }
  $('rlReady').addEventListener('click', () => { const st = RT && RT.lobby(); if (st) { RT.ready(!st.meReady); if (!st.meReady) rtSnd('pound', 3); } });
  $('rlLeave').addEventListener('click', () => closeLobby());
  // 상대 카드 두드리기 → 내 몬스터가 달려들고 상대 화면에서도 카드가 흔들려요. 내 카드를 누르면 내 몬스터가 폴짝
  $('rlOpp').addEventListener('pointerdown', () => {
    if (!rtView || !RT.poke()) return;
    const st = RT.lobby(); rtView.me.lunge(); rtView.opp.hit(st.poke); rtTug(st.poke, st.oppPoke); rtClash('hitA'); rtSnd('tok', 2);
  });
  $('rlMe').addEventListener('pointerdown', () => { if (rtView && RT.say(RT_HOP)) { rtView.me.hop(); rtSnd('tok', 0); } });
  // 3·2·1 을 시작 시각에 맞춰 대기실 화면 그대로 보여주고, 그 시각에 판을 열어요
  function rtGo(d, other, goLocal) {
    const box = $('rtLobby'), v = rtView, cnt = $('rlCount');
    starting = true;
    if (v) { v.me.set('ok', '준비 완료!'); v.opp.set('ok', '준비 완료!'); }
    box.dataset.me = box.dataset.opp = 'ok'; box.dataset.go = '1'; rtTug(0, 0);
    const at = (ms, fn) => setTimeout(fn, Math.max(0, goLocal + ms - Date.now()));
    const say = (t) => { cnt.textContent = ''; cnt.appendChild(el('span', '', t)); };
    [['3', -3000], ['2', -2000], ['1', -1000], ['시작!', 0]].forEach(([t, ms]) => at(ms, () => say(t)));
    let began = null;
    at(-1200, () => { began = D.begin(d.id).then(() => true, (e) => { showMsg(DUEL_ERR(e)); return false; }); });   // 시작 표시(0점)는 조금 먼저 올려 둬요
    at(150, async () => {
      const ok = await (began || D.begin(d.id).then(() => true, (e) => { showMsg(DUEL_ERR(e)); return false; }));
      starting = false;
      closeLobby(true, ok);
      if (!ok) { RT.stop(); return; }
      duelSure = '';
      window.Game2048.setMode('timeattack', { duel: { id: d.id, seed: d.seed, label: `vs ${duName(other)}`, rt: true, go: goLocal, a: d.a, b: d.b, name: duName(other) } });
      drawOpp(d, other, true);
      go('game');
      RT.play(d, goLocal, { name: duName(other) });
    });
  }

  // 판 도중에 폰 홈 화면에 나갔다가 앱이 새로 켜졌을 때: 하던 실시간 듀얼 판으로 바로 돌아가요 (판은 game.js keepRun 이 한 수마다 적어 둬요)
  // 기록을 받는 동안(1~2초)은 홈이나 다른 판이 비치지 않게 '돌아가는 중' 화면으로 덮어요. 그사이 시간이 다 됐으면 그 점수로 끝나요
  const rtBack = $('rtBack'), rtBackOff = () => { rtBack.hidden = true; };
  if (RT && A.enabled && window.Game2048.savedRun()) { rtBack.hidden = false; setTimeout(rtBackOff, 10e3); }
  A.onChange(() => { if (!A.user) rtBackOff(); });
  window.addEventListener('cloud:failed', rtBackOff);
  window.addEventListener('cloud:ready', () => {
    const r = RT && !window.Game2048.duel ? window.Game2048.savedRun() : null;
    if (!r || r.uid !== C.uid) { rtBackOff(); return; }
    window.Game2048.setMode('timeattack', { duel: { id: r.id, seed: r.seed, label: r.label, rt: true, go: r.go, a: r.a, b: r.b, name: r.name, run: r } });
    history.replaceState(history.state, '', '#duel'); go('game');   // 끝나고 '뒤로' 가면 듀얼 화면으로
    const other = r.a === C.uid ? r.b : r.a;
    drawOpp(r, other, true);
    RT.play({ id: r.id, a: r.a, b: r.b }, r.go, { name: r.name });
    rtBackOff();
    C.loadAll().then((us) => { duelUsers = us; const act = RT.active; if (act && act.id === r.id) { drawOpp(r, other, true); $('rtPanel').hidden = false; } }).catch(() => {});
  });

  // ---------- 결과 공개 연출: 처음 보는 결과가 있으면 화면을 열 때 한 번 보여줘요 ----------
  const SEEN_KEY = 'game2048.duelSeen';
  const duelSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } };
  const markDuelSeen = (id) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...duelSeen(), id].slice(-80))); } catch (e) { /* 저장 공간 없음 */ } };
  // 아직 안 본 결과 (일주일이 지난 결과는 보여주지 않아요)
  const unseenDuels = () => {
    if (!(D.ready && !D.failed)) return [];
    const seen = duelSeen(), lim = Date.now() - 7 * 864e5;
    return D.mine().recent.filter((x) => !seen.has(x.d.id) && x.s.t > lim);
  };
  // 진 사람의 아바타를 망치로 깨뜨리는 연출: 망치가 휘둘러지고(깡) → 금이 가고 → 조각이 흩어져요. 끝나는 시간(ms)을 돌려줘요
  const HAMMER = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="0" y="1" width="1" height="4" fill="#2b2f36"/><rect x="13" y="1" width="1" height="4" fill="#2b2f36"/><rect x="1" y="0" width="12" height="6" fill="#8d96a3"/><rect x="1" y="0" width="12" height="2" fill="#d3dae3"/><rect x="1" y="4" width="12" height="2" fill="#566070"/><rect x="1" y="6" width="12" height="1" fill="#2b2f36"/><rect x="6" y="7" width="2" height="9" fill="#a8703a"/><rect x="6" y="7" width="1" height="9" fill="#cf9558"/><rect x="6" y="12" width="2" height="1" fill="#6b4220"/><rect x="5" y="15" width="4" height="1" fill="#6b4220"/></svg>';
  const SHARDS = [
    ['polygon(0 0, 55% 0, 40% 38%, 0 45%)', -46, -10, -40], ['polygon(55% 0, 100% 0, 100% 40%, 62% 52%, 40% 38%)', 44, -22, 55],
    ['polygon(0 45%, 40% 38%, 62% 52%, 48% 100%, 0 100%)', -28, 10, -25], ['polygon(100% 40%, 100% 100%, 48% 100%, 62% 52%)', 34, 4, 35]
  ];
  // 기기 '동작 줄이기'가 켜져 있으면(설정에서 무시하지 않았다면) 망치를 건너뛰지 않고, 흔들림·날아가는 조각 없이 조용한 간략 연출로 보여줘요
  const motionReduce = () => (window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
  const motionLite = () => motionReduce();   // 설정 '타일 움직임 간략'은 타일에만 쓰고, 여기선 기기 동작 줄이기만 봐요
  function kangText(wrap, lite) {
    // 진 쪽 칸은 흐리게(회색) 바뀌니까, 글자는 화면 맨 위 층에 따로 띄워서 노란색 그대로 보이게 해요
    const k = el('div', 'smash__kang' + (lite ? ' smash__kang--lite' : '')), r = wrap.getBoundingClientRect();
    k.style.left = Math.round(r.left + r.width / 2) + 'px'; k.style.top = Math.round(r.top - 6) + 'px';
    if (!lite) k.appendChild(el('i', 'smash__burst'));
    k.appendChild(el('b', '', '깡!'));
    document.body.appendChild(k);
    setTimeout(() => k.remove(), lite ? 800 : 1100);
  }
  function smashAvatar(host, box) {
    const av = host.querySelector('.avatar');
    if (!av) return 0;
    const lite = motionLite();
    const wrap = el('div', 'smash'); av.parentNode.insertBefore(wrap, av); wrap.appendChild(av);
    const hm = el('div', 'smash__hammer'); hm.innerHTML = HAMMER; wrap.appendChild(hm);
    setTimeout(() => {   // 깡!
      if (window.AppSound) { AppSound.play('smash'); if (!navigator.userActivation || navigator.userActivation.hasBeenActive) AppSound.buzz([50, 30, 110]); }
      if (!lite) { box.classList.add('duelrv__box--hit'); setTimeout(() => box.classList.remove('duelrv__box--hit'), 380); }
      kangText(wrap, lite);
      wrap.appendChild(el('div', 'smash__flash'));
      const crack = el('div', 'smash__crack'); crack.innerHTML = '<svg viewBox="0 0 88 88" shape-rendering="crispEdges" aria-hidden="true"><path d="M44 8 L40 28 L50 38 L38 52 L48 64 L42 82" fill="none" stroke="#fff" stroke-width="3"/><path d="M50 38 L70 34 M38 52 L18 58 M40 28 L22 20" fill="none" stroke="#fff" stroke-width="2"/></svg>';
      wrap.appendChild(crack);
      setTimeout(() => {   // 조각이 흩어져요
        av.style.visibility = 'hidden'; crack.remove();
        SHARDS.forEach(([clip, dx, dy, rot]) => {
          const c = av.cloneNode(true); c.style.visibility = 'visible'; c.classList.add('smash__piece');
          c.style.clipPath = clip; c.style.setProperty('--dx', dx * 1.6 + 'px'); c.style.setProperty('--dy', dy + 'px'); c.style.setProperty('--rot', rot + 'deg');
          wrap.appendChild(c);
        });
        hm.classList.add('smash__hammer--out');
      }, 220);
    }, 620);
    return 1750;
  }

  // 압살: 점수 차가 아주 크게 났을 때(AppDuel.crushed) 망치 깡! 대신 나와요.
  // 망치로 깡! 퍽! 퍽! 퍽! 두들겨 패는 동안 사진이 빨갛게 부풀고 금이 가다가 → 펑! 터지면서 조각·연기가 날아가고 → 빨간 "압살!" 도장이 쾅 찍혀요. 끝나는 시간(ms)을 돌려줘요
  // 터지는 불꽃과 글자는 진 쪽 칸(회색으로 흐려져요) 밖, 화면 맨 위 층에 띄워서 제 색 그대로 보이게 해요
  // 간략 모션이면 화면 흔들림·연기를 빼고 조각도 적게, 기기 '동작 줄이기'면 휘두르기·날아가기 없이 제자리에서 나타났다 사라지는 조용한 버전이에요
  const CRUSH_SHARDS = [
    ['polygon(0 0, 40% 0, 30% 30%, 0 34%)', -150, -120, -80], ['polygon(40% 0, 70% 0, 62% 34%, 30% 30%)', -10, -170, 30],
    ['polygon(70% 0, 100% 0, 100% 36%, 62% 34%)', 150, -130, 90], ['polygon(0 34%, 30% 30%, 44% 58%, 0 66%)', -180, -10, -120],
    ['polygon(62% 34%, 100% 36%, 100% 64%, 56% 60%)', 180, 0, 110], ['polygon(30% 30%, 62% 34%, 56% 60%, 44% 58%)', 20, -60, 200],
    ['polygon(0 66%, 44% 58%, 40% 100%, 0 100%)', -130, 120, -70], ['polygon(44% 58%, 56% 60%, 100% 64%, 100% 100%, 40% 100%)', 130, 130, 80]
  ];
  const CRUSH_HITS = 5, CRUSH_IN = 300, CRUSH_GAP = 260, CRUSH_AT = 150;   // 망치: 들어오고(300) → 260ms마다 한 번씩, 내려찍는 순간은 한 번 안에서 150ms
  function fxLayer(cls, x, y) {   // 화면 맨 위 층에 붙는 효과 한 개 (x, y 는 화면 좌표)
    const f = el('div', cls); f.style.left = Math.round(x) + 'px'; f.style.top = Math.round(y) + 'px';
    document.body.appendChild(f); return f;
  }
  function crushAvatar(host, box) {
    const av = host.querySelector('.avatar');
    if (!av) return 0;
    const lite = motionLite(), still = motionReduce();
    const wrap = el('div', 'smash crush'); av.parentNode.insertBefore(wrap, av); wrap.appendChild(av);
    wrap.appendChild(el('div', 'crush__heat'));   // 맞을수록 빨갛게 달아오르는 막 (사진 위에 겹쳐요)
    host.classList.add('duelrv__side--crush');      // 터지기 전까진 진 쪽 칸을 회색으로 흐리지 않아요 (빨개지는 게 보이게)
    const hm = el('div', 'smash__hammer crush__hammer'); hm.innerHTML = HAMMER; wrap.appendChild(hm);
    const crack = el('div', 'smash__crack crush__crack'); crack.innerHTML = '<svg viewBox="0 0 88 88" shape-rendering="crispEdges" aria-hidden="true"><path class="ck1" d="M44 8 L40 28 L50 38 L38 52 L48 64 L42 82" fill="none" stroke="#fff" stroke-width="3"/><path class="ck2" d="M50 38 L70 34 L82 44 M38 52 L18 58 L8 50 M40 28 L22 20" fill="none" stroke="#fff" stroke-width="2"/><path class="ck3" d="M70 34 L76 14 M18 58 L14 78 M48 64 L66 74 M22 20 L12 30" fill="none" stroke="#ffd0c0" stroke-width="2"/></svg>';
    const mid = () => { const r = wrap.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
    const POPS = [[-38, -34, -14], [40, -26, 12], [-30, 30, 8], [36, 34, -10]];
    for (let i = 0; i < CRUSH_HITS; i++) {
      setTimeout(() => {   // 한 대 칠 때마다
        if (window.AppSound) {
          AppSound.play(i ? 'pound' : 'smash', i);
          if (!navigator.userActivation || navigator.userActivation.hasBeenActive) AppSound.buzz(i ? [30] : [50, 30, 80]);
        }
        wrap.style.setProperty('--sw', (1 + (i + 1) * 0.06).toFixed(2));   // 맞을수록 부풀고 빨개져요
        wrap.style.setProperty('--red', ((i + 1) / CRUSH_HITS).toFixed(2));
        wrap.classList.remove('crush--hit'); void wrap.offsetWidth; wrap.classList.add('crush--hit');
        if (i === 0) { kangText(wrap, lite); wrap.appendChild(crack); }
        else {
          const [cx, cy] = mid(), [dx, dy, rot] = POPS[(i - 1) % POPS.length];
          const p = fxLayer('crush__pop' + (lite ? ' crush__pop--lite' : ''), cx + dx, cy + dy);
          p.style.setProperty('--rot', rot + 'deg'); p.appendChild(el('b', '', '퍽!'));
          setTimeout(() => p.remove(), 600);
        }
        if (i >= 1) crack.classList.add('crush__crack--2');
        if (i >= 3) crack.classList.add('crush__crack--3');
        if (!lite) { box.classList.remove('duelrv__box--hit'); void box.offsetWidth; box.classList.add('duelrv__box--hit'); }
      }, CRUSH_IN + i * CRUSH_GAP + CRUSH_AT);
    }
    const BOOM = CRUSH_IN + CRUSH_HITS * CRUSH_GAP + 120;
    setTimeout(() => { hm.classList.add('smash__hammer--out'); wrap.classList.remove('crush--hit'); wrap.classList.add('crush--swell'); }, BOOM - 260);   // 망치가 빠지고 마지막으로 부풀어요
    setTimeout(() => {   // 펑!
      if (window.AppSound) { AppSound.play('boom'); if (!navigator.userActivation || navigator.userActivation.hasBeenActive) AppSound.buzz([120, 40, 200]); }
      const [cx, cy] = mid();
      av.style.visibility = 'hidden'; crack.remove(); wrap.classList.remove('crush--swell', 'crush--hit'); wrap.classList.add('crush--done');
      setTimeout(() => host.classList.remove('duelrv__side--crush'), 250);
      (lite ? CRUSH_SHARDS.filter((_, k) => k % 2 === 0) : CRUSH_SHARDS).forEach(([clip, dx, dy, rot]) => {
        const c = av.cloneNode(true); c.style.visibility = 'visible'; c.classList.add('smash__piece', 'crush__piece');
        c.style.clipPath = clip; c.style.setProperty('--dx', dx + 'px'); c.style.setProperty('--dy', dy + 'px'); c.style.setProperty('--rot', rot + 'deg');
        wrap.appendChild(c);
      });
      const boom = fxLayer('crush__boom' + (lite ? ' crush__boom--lite' : ''), cx, cy);
      boom.appendChild(el('i', 'crush__fire')); boom.appendChild(el('i', 'crush__ring'));
      if (!lite) for (let k = 0; k < 6; k++) { const s = el('i', 'crush__smoke'); s.style.setProperty('--a', (k * 60 + 15) + 'deg'); boom.appendChild(s); }
      setTimeout(() => boom.remove(), 1100);
      if (!lite) { const fl = el('div', 'crush__redflash'); document.body.appendChild(fl); setTimeout(() => fl.remove(), 700); }
      box.classList.remove('duelrv__box--hit');
      if (!lite) { box.classList.add('duelrv__box--boom'); setTimeout(() => box.classList.remove('duelrv__box--boom'), 520); }
    }, BOOM);
    setTimeout(() => {   // 빨간 "압살!" 도장 (화면 밖으로 잘리지 않게 가운데 쪽으로 당겨요)
      const [cx, cy] = mid(), W = window.innerWidth || 360;
      const t = fxLayer('crush__stamp' + (lite ? ' crush__stamp--lite' : ''), Math.min(W - 110, Math.max(110, cx)), cy - 4);
      t.appendChild(el('b', '', '압살!'));
      setTimeout(() => t.remove(), still ? 1900 : 2100);
    }, BOOM + 140);
    return BOOM + 1500;
  }

  // 승리 모션(winfx.js): 고른 게 없거나 못 그리면 기본 망치
  const winFxOf = (uid) => (window.WinFx ? window.WinFx.of(uid === C.uid ? G.ownedList() : duUser(uid).owned) : '');
  function playWin(id, host, winHost, box, crush) {
    if (id) { try { const d = window.WinFx.play(id, { host, win: winHost, box, crush, still: motionReduce() }); if (d) return d; } catch (e) { console.warn('승리 모션을 그리지 못했어요', e); } }
    return (crush ? crushAvatar : smashAvatar)(host, box);
  }

  // 실시간 듀얼 구경(duel-watch.js)이 같이 쓰는 것: 결과 화면 프로필 칸, 승리 모션, 선수 카드에 그 사람의 배경·테두리 입히기
  window.AppUI = Object.assign(window.AppUI || {}, {
    duelProfile, playWin,
    dressCard: (card, u) => { card.className += (bgCls(u.bg, u.owned) || ' dw__card--plain') + (window.AppEdges ? window.AppEdges.cls(u.owned || [], u.uid) : ''); MYBG.put(card, u.bg, u.owned); }
  });

  function showReveal(x) {
    return new Promise((resolve) => {
      const me = C.uid, mineA = x.d.a === me;
      const myS = (mineA ? x.d.sa : x.d.sb) || 0, thS = (mineA ? x.d.sb : x.d.sa) || 0;
      const opp = mineA ? x.d.b : x.d.a, draw = x.s.w == null, win = x.s.w === (mineA ? 'a' : 'b');
      const delta = mineA ? x.da : x.db, after = mineA ? x.ra : x.rb;
      const box = $('duelRv'); box.hidden = false;
      const wfx = draw ? '' : winFxOf(win ? me : opp); if (wfx) window.WinFx.preload(wfx);   // 이긴 사람의 승리 모션 (진 쪽 화면에도 같은 게 나와요)
      $('rvHead').textContent = `${duKind(x.d)} 듀얼 결과`;
      const ok = $('rvOk'); ok.classList.remove('show'); let smashDur = 0;
      const sayP = $('rvSay'), form = $('rvSayForm'); sayP.hidden = true; sayP.textContent = ''; sayP.classList.remove('show'); form.hidden = true;
      const dl = $('rvDelta'); dl.className = 'duelrv__delta'; dl.textContent = '';
      const build = (host, uid, cls) => {
        const u = duUser(uid); host.className = 'duelrv__side ' + cls; host.textContent = '';
        duelProfile(host, u);
        const sc = el('div', 'duelrv__sc', '0'), tag = el('div', 'duelrv__tag', '');
        host.appendChild(sc); host.appendChild(tag);
        return { host, sc, tag };
      };
      const L = build($('rvMe'), me, 'duelrv__side--l'), R = build($('rvOpp'), opp, 'duelrv__side--r');
      // 점수가 0 에서 올라가요
      const t0 = performance.now(), DUR = 1200;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / DUR), e = 1 - Math.pow(1 - k, 3);
        L.sc.textContent = nf(Math.round(myS * e)); R.sc.textContent = nf(Math.round(thS * e));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(() => {   // 승패 공개
        L.sc.textContent = nf(myS); R.sc.textContent = nf(thS);
        if (draw) { L.tag.textContent = R.tag.textContent = '무승부'; }
        else {
          const W = win ? L : R, X = win ? R : L;
          W.host.classList.add('duelrv__side--win'); X.host.classList.add('duelrv__side--lose');
          const crush = !!(D.crushed && D.crushed(x));   // 점수 차가 아주 크면 압살
          W.tag.textContent = x.s.k === 'forfeit' ? '기권승' : crush ? '압살승!' : '승리!'; X.tag.textContent = x.s.k === 'forfeit' ? '기권' : '패배';
          if (crush) W.tag.classList.add('duelrv__tag--crush');
          smashDur = playWin(wfx, X.host, W.host, box.querySelector('.duelrv__box'), crush);   // 이긴 사람이 고른 승리 모션 (안 골랐으면 망치로 깡!, 압살이면 연타하다가 펑)
          if (smashDur) setTimeout(() => ok.classList.add('show'), Math.max(0, smashDur - 300));
          setTimeout(() => {   // 승자의 한마디: 진 쪽이면 보여주고, 이긴 쪽이면 남길 수 있게 열어요
            if (!win && x.d.wm) { fillSay(sayP, opp, x.d.wm); sayP.hidden = false; sayP.classList.add('show'); }
            else if (win && D.canSay(x)) openRevealSay(x, opp);
          }, (smashDur || 900) - 200);
        }
      }, 1450);
      setTimeout(() => {   // 레이팅 변화
        dl.textContent = `레이팅 ${delta > 0 ? '+' : ''}${delta}  →  ${after}` + (D.awardOf && D.awardOf(x.d.id) ? `  ·  포인트 +${D.awardOf(x.d.id)}` : '');
        dl.classList.add('show'); dl.classList.add(delta > 0 ? 'duelrv__delta--up' : delta < 0 ? 'duelrv__delta--down' : 'x');
      }, 2000);
      setTimeout(() => { if (!smashDur) ok.classList.add('show'); }, 2400);   // 망치 연출이 있으면 그게 끝난 뒤에 보여요
      ok.onclick = () => { box.hidden = true; ok.onclick = null; form.hidden = true; resolve(); };
    });
  }
  // "누구: “한마디”" 줄을 채워요 (글자는 textContent 로만 넣어요)
  function fillSay(host, uid, text) {
    host.textContent = '';
    host.appendChild(el('span', 'saybub__who', `💬 ${duName(uid)}`));
    host.appendChild(el('span', 'saybub__txt', `“${D.cleanSay(text)}”`));
  }
  const SAY_QUICK = ['GG!', '좋은 승부였어요', '한 판 더?', '다음엔 봐줄게요 😎', '깡! 🔨'];
  // 한마디 입력칸 (결과 화면과 최근 결과 목록에서 같이 써요). 보내면 done(보낸 글) 을 불러요
  function sayForm(x, opp, done) {
    const f = el('div', 'sayform');
    f.appendChild(el('p', 'sayform__hd', `${duName(opp)}님에게 한마디 남길까요? (한 번만, ${D.SAY_MAX}자까지)`));
    const chips = el('div', 'sayform__chips');
    const row = el('div', 'sayform__row');
    const inp = el('input', 'field sayform__in'); inp.type = 'text'; inp.maxLength = D.SAY_MAX; inp.autocomplete = 'off'; inp.placeholder = '예: 다음에 또 붙자!'; inp.setAttribute('enterkeyhint', 'send');
    const btn = el('button', 'btn sayform__btn', '보내기'); btn.type = 'button';
    const send = async () => {
      if (btn.disabled) return;
      const t = D.cleanSay(inp.value);
      if (!t) { inp.focus(); return; }
      btn.disabled = true;
      try { const sent = await D.say(x.d.id, t); toastMsg('한마디를 보냈어요!'); done(sent); }
      catch (e) { btn.disabled = false; showMsg(/permission|insufficient/i.test(String(e && (e.code || e.message))) ? '한마디를 저장하려면 보안 규칙에 한마디(wm) 줄을 먼저 넣어야 해요.' : (e && e.message) || '보내지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
    };
    SAY_QUICK.forEach((q) => { const c = el('button', 'chip', q); c.type = 'button'; c.addEventListener('click', () => { inp.value = q; inp.focus(); }); chips.appendChild(c); });
    btn.addEventListener('click', send);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });
    row.appendChild(inp); row.appendChild(btn);
    f.appendChild(chips); f.appendChild(row);
    return f;
  }
  function openRevealSay(x, opp) {
    const form = $('rvSayForm'), sayP = $('rvSay');
    form.textContent = '';
    form.appendChild(sayForm(x, opp, (t) => {
      form.hidden = true;
      sayP.textContent = ''; sayP.appendChild(el('span', 'saybub__who', '💬 내 한마디')); sayP.appendChild(el('span', 'saybub__txt', `“${t}”`));
      sayP.hidden = false; sayP.classList.add('show');
    }));
    form.hidden = false;
  }
  // 아직 안 읽은, 나에게 온 한마디 (홈 알림에 같이 세요)
  const SAY_SEEN = 'game2048.duelSaySeen';
  const saySeen = () => { try { return new Set(JSON.parse(localStorage.getItem(SAY_SEEN) || '[]')); } catch (e) { return new Set(); } };
  const markSaySeen = (ids) => { if (!ids.length) return; try { localStorage.setItem(SAY_SEEN, JSON.stringify([...saySeen(), ...ids].slice(-80))); } catch (e) { /* 저장 공간 없음 */ } };
  const unseenSays = () => {
    if (!(D.ready && !D.failed)) return [];
    const seen = saySeen(), rv = duelSeen();
    return D.mine().recent.filter((x) => x.d.wm && D.winnerOf(x) && D.winnerOf(x) !== C.uid && !seen.has(x.d.id) && rv.has(x.d.id));   // 결과 화면에서 이미 본 건 빼요
  };
  let rvBusy = false;
  function maybeReveal() {
    if (rvBusy || effective() !== 'duel') return;
    const x = unseenDuels()[0];
    if (!x) return;
    rvBusy = true;
    showReveal(x).then(() => { markDuelSeen(x.d.id); if (x.d.wm) markSaySeen([x.d.id]); rvBusy = false; drawDuel(); renderHomeDuel(); maybeReveal(); });
  }

  // ---------- 승리 모션 고르기 ----------
  // 듀얼 화면 카드: 망치(기본) + 모션 칸. 칸을 누르면 미리 보기 창이 열려 보통 승리·압살을 보고, 거기서 사거나 골라요
  let wtId = '', wtSeq = 0;
  const wtInfo = (id) => window.WinFx.byId(id) || { id: '', name: '망치', price: 0, desc: '기본 모션이에요. 깡! 하고 깨뜨려요' };
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest && ev.target.closest('#winToggle'); if (!t) return;
    const open = t.getAttribute('aria-expanded') !== 'true';
    t.setAttribute('aria-expanded', String(open)); $('winBody').hidden = !open;
  });
  function drawWinShop() {
    const box = $('winGrid'), WF = window.WinFx; if (!box || !WF) return;
    const owned = G.ownedList(), eq = WF.of(owned);
    $('winNow').textContent = wtInfo(eq).name; box.textContent = '';
    [wtInfo('')].concat(WF.LIST).forEach((x) => {
      const on = x.id === eq, has = !x.id || WF.owns(owned, x.id);
      const c = el('button', 'edgecell wfcell' + (has ? ' edgecell--has' : '') + (on ? ' wfcell--on' : '')); c.type = 'button';
      c.setAttribute('aria-label', `${x.name} 미리 보기${on ? ' (쓰는 중)' : ''}`);
      const ic = el('span', 'wfcell__ic'), im = document.createElement('img'); im.src = WF.icon(x.id); im.alt = ''; im.loading = 'lazy'; ic.appendChild(im); c.appendChild(ic);
      c.appendChild(el('b', 'edgecell__nm', x.name));
      c.appendChild(el('small', 'edgecell__tag', on ? '쓰는 중' : has ? '보유' : `${nf(x.price)} 골드`));
      c.addEventListener('click', () => openWinTry(x.id)); box.appendChild(c);
    });
  }
  function openWinTry(id) {
    wtId = id; const x = wtInfo(id); $('winTry').hidden = false;
    $('wtHead').textContent = x.name; $('wtDesc').textContent = x.desc;
    drawWinTry(); if (id) window.WinFx.preload(id); playWinTry(false);
  }
  function drawWinTry() {
    const x = wtInfo(wtId), owned = G.ownedList(), has = !wtId || window.WinFx.owns(owned, wtId), on = window.WinFx.of(owned) === wtId, b = $('wtGet');
    b.disabled = on || (!has && G.gold < x.price);
    b.textContent = on ? '쓰는 중' : has ? '이걸로 쓰기' : G.gold < x.price ? `${nf(x.price)} 골드 (지금 ${nf(G.gold)})` : `${nf(x.price)} 골드로 사기`;
  }
  function playWinTry(crush) {   // 연습 상대에게 한 번 보여 줘요
    const seq = ++wtSeq, L = $('wtMe'), R = $('wtOpp'), btns = [$('wtWin'), $('wtCrush')]; btns.forEach((b) => { b.disabled = true; });
    const fill = (host, u, cls) => { host.className = 'duelrv__side ' + cls; host.textContent = ''; duelProfile(host, u); host.appendChild(el('div', 'duelrv__sc', cls === 'duelrv__side--l' ? (crush ? '9,120' : '7,240') : (crush ? '4,380' : '6,380'))); host.appendChild(el('div', 'duelrv__tag', '')); };
    fill(L, Object.assign({}, duUser(C.uid), { uid: C.uid, nickname: C.nickname || '나', avatar: C.avatar, frame: C.frame, photo: C.photo, nameFx: C.nameFx }), 'duelrv__side--l');
    fill(R, { uid: '', nickname: '연습 상대', avatar: 'murata' }, 'duelrv__side--r');
    setTimeout(() => {
      if (seq !== wtSeq || $('winTry').hidden) return;
      L.classList.add('duelrv__side--win'); R.classList.add('duelrv__side--lose'); L.lastChild.textContent = crush ? '압살승!' : '승리!'; if (crush) L.lastChild.classList.add('duelrv__tag--crush'); R.lastChild.textContent = '패배';
      const d = playWin(wtId, R, L, $('winTry').querySelector('.duelrv__box'), crush);
      setTimeout(() => { if (seq === wtSeq) btns.forEach((b) => { b.disabled = false; }); }, d);
    }, 750);
  }
  const closeWinTry = () => { wtSeq++; $('winTry').hidden = true; document.querySelectorAll('.wf, .wf__cv, .wf__flash, .smash__kang, .crush__pop, .crush__boom, .crush__stamp, .crush__redflash').forEach((e) => e.remove()); };
  if ($('winTry')) {
    $('wtWin').addEventListener('click', () => playWinTry(false)); $('wtCrush').addEventListener('click', () => playWinTry(true));
    $('wtClose').addEventListener('click', closeWinTry); window.addEventListener('hashchange', () => { if (!$('winTry').hidden) closeWinTry(); });
    $('wtGet').addEventListener('click', async () => {
      const id = wtId, x = wtInfo(id), has = !id || window.WinFx.owns(G.ownedList(), id);
      if (!has && !window.confirm(`승리 모션 '${x.name}'을(를) ${nf(x.price)} 골드로 살까요?`)) return;
      $('wtGet').disabled = true;
      try { if (has) await G.setWinFx(id); else await G.buyWinFx(id); toastMsg(`이제 이기면 '${x.name}' 모션이 나와요`); } catch (err) { $('wtDesc').textContent = (err && err.message) || '잠시 뒤에 다시 해 주세요.'; }   // 알림 창은 이 창 뒤에 가려져서 설명 자리에 적어요
      drawWinTry(); drawWinShop();
    });
  }

  // ---------- 듀얼 상점 (카드 테두리) ----------
  let prevChamp = '', prevWait = 0;   // prevWait: 지난 시즌 1위가 아직 확정 전이면 확정되는 시각
  const whenText = (t) => { const d = new Date(t), h = d.getHours(); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시`; };
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest && ev.target.closest('#shopToggle'); if (!t) return;
    const open = t.getAttribute('aria-expanded') !== 'true';
    t.setAttribute('aria-expanded', String(open)); $('shopBody').hidden = !open;
  });
  // 테두리가 많아져서: 위에 크게 보기 한 칸 + 아래 작은 칸(판매 3열 · 특별 2열). 작은 칸을 누르면 위에서 크게 보고 사기·장착해요
  let edgePick = '', tnwAsk = 0;   // tnwAsk: 토너먼트 우승 횟수를 마지막으로 세러 간 시각
  const edgeTag = (e) => (e.gift ? '관리자 지급' : e.champ ? '챔피언 전용' : e.tourney ? '우승 전용' : e.plays ? `${nf(e.plays)}판` : e.tnw ? `우승 ${e.tnw}회` : e.rvw ? `라이벌 ${e.rvw}승` : e.cafe ? `단골 도장 ${e.cafe}` : `⚔${nf(e.price)}`);
  function drawEdgeShop() {
    const box = $('edgeGrid'); if (!box || !window.AppEdges) return;
    const E = window.AppEdges, owned = G.ownedList(), pts = G.dp().bal, eq = E.of(owned);
    $('duelPts').textContent = nf(pts);
    $('duelPtsNote').textContent = `이기면 +${D.PTS.win} · 비기면 +${D.PTS.draw} · 지면 +${D.PTS.lose} (기권승 +${D.PTS.win}). 하루 ${D.DAY_CAP}판까지, 같은 친구와는 하루 ${D.OPP_CAP}판까지 쌓여요. 포인트와 테두리는 시즌이 바뀌어도 그대로예요.`;
    box.textContent = '';
    const me = duUser(C.uid);
    if (!E.byId(edgePick)) edgePick = eq || E.LIST[0].id;
    const e = E.byId(edgePick), has = E.owns(owned, e.id), on = eq === e.id;
    // 크게 보기
    const it = el('div', 'edgeitem edgeitem--big' + (on ? ' edgeitem--on' : ''));
    const pv = el('div', 'edgeprev edge-' + e.id);
    pv.appendChild(avatarEl(me.avatar, me.nickname, me.frame, me.photo));
    const nm = el('div', 'edgeprev__nm'); nm.appendChild(el('b', 'rank__name', me.nickname || '내 프로필')); nm.appendChild(el('small', '', '미리보기'));
    pv.appendChild(nm); it.appendChild(pv);
    const row = el('div', 'edgeitem__row');
    const tx = el('div', ''); tx.appendChild(el('b', '', e.name)); tx.appendChild(el('small', '', e.desc)); row.appendChild(tx);
    const btn = el('button', 'btn btn--sub edgeitem__btn'); btn.type = 'button';
    const run = (fn, ask) => async () => {
      if (ask && !window.confirm(ask)) return;
      btn.disabled = true;
      try { await fn(); } catch (err) { showMsg(DUEL_ERR(err)); }
      drawDuel();
    };
    if (on) { btn.textContent = '해제'; btn.addEventListener('click', run(() => G.setEdge(''))); }
    else if (has) { btn.textContent = '장착'; btn.classList.remove('btn--sub'); btn.addEventListener('click', run(() => G.setEdge(e.id))); }
    else if (e.gift) { btn.textContent = '관리자 지급'; btn.disabled = true; }
    else if (e.tourney) { btn.textContent = '우승 전용'; btn.disabled = true; }
    else if (e.plays) {   // 진흙탕: 판수를 채우면 무료로 받아요 (판수 칭호 최고 단계를 받을 때도 같이 들어와요)
      const n = playsNow(), can = n >= e.plays;
      btn.textContent = can ? '받기' : `${nf(e.plays)}판 플레이`; btn.disabled = !can;
      if (!can) tx.lastChild.textContent = `${e.desc} (지금 ${nf(n)}판)`;
      if (can) { btn.classList.remove('btn--sub'); btn.addEventListener('click', run(async () => { await G.claimEdge(e.id); showMsg('진흙탕 테두리를 받았어요! 장착을 눌러 보세요.'); })); }
    }
    else if (e.rvw) {   // 숙적: 라이벌전 이긴 주 수를 채우면 무료로 받아요 (라이벌전 칭호 10승 단계를 받을 때도 같이 들어와요)
      const n = G.rivalRecord().w, can = n >= e.rvw;
      btn.textContent = can ? '받기' : `라이벌전 ${e.rvw}승`; btn.disabled = !can;
      if (!can) tx.lastChild.textContent = `${e.desc} (지금 ${nf(n)}승)`;
      if (can) { btn.classList.remove('btn--sub'); btn.addEventListener('click', run(async () => { await G.claimEdge(e.id); showMsg(`${e.name} 테두리를 받았어요! 장착을 눌러 보세요.`); })); }
    }
    else if (e.cafe) {   // 골든 크레마: 커피바 단골 도장을 채우면 무료로 받아요 (커피바에서 전설의 단골이 될 때 바로 들어와요)
      const n = G.cafeStamps ? G.cafeStamps().n : 0, can = n >= e.cafe;
      btn.textContent = can ? '받기' : `단골 도장 ${e.cafe}개`; btn.disabled = !can;
      if (!can) tx.lastChild.textContent = `${e.desc} (지금 도장 ${nf(n)}개)`;
      if (can) { btn.classList.remove('btn--sub'); btn.addEventListener('click', run(async () => { await G.claimEdge(e.id); showMsg(`${e.name} 테두리를 받았어요! 장착을 눌러 보세요.`); })); }
    }
    else if (e.tnw) {   // 광란 테두리: 토너먼트 우승 횟수를 채우면 무료로 받아요 (대회 기록에서 세요)
      const n = TN && TN.myWinsNow ? TN.myWinsNow() : null, can = n != null && n >= e.tnw;
      btn.textContent = can ? '받기' : n == null ? '우승 횟수 세는 중' : `우승 ${e.tnw}회`; btn.disabled = !can;
      if (n == null && TN && TN.myWins && Date.now() - tnwAsk > 30000) { tnwAsk = Date.now(); TN.myWins().then(() => drawEdgeShop()).catch(() => {}); }   // 한 번 세고 나면 10분 동안은 저장된 값을 써요
      if (n != null && !can) tx.lastChild.textContent = `${e.desc} (지금 ${nf(n)}회)`;
      if (can) { btn.classList.remove('btn--sub'); btn.addEventListener('click', run(async () => { await G.claimEdge(e.id); showMsg(`${e.name} 테두리를 받았어요! 장착을 눌러 보세요.`); })); }
    }
    else if (e.champ) {
      const can = !prevWait && !!prevChamp && prevChamp === C.uid;
      btn.textContent = prevWait ? '1위 집계 중' : can ? '챔피언 받기' : '챔피언 전용'; btn.disabled = !can;
      if (prevWait) tx.lastChild.textContent = `${e.desc} (${whenText(prevWait)}에 1위가 확정돼요)`;
      if (can) btn.addEventListener('click', run(async () => { await G.claimEdge(e.id); showMsg('챔피언 테두리를 받았어요!'); }));
    } else {
      btn.textContent = `구매 ⚔${nf(e.price)}`; btn.disabled = pts < e.price;
      btn.addEventListener('click', run(async () => { await G.buyEdge(e.id); showMsg(`${e.name} 테두리를 샀어요!`); }, `${e.name} 테두리를 ⚔${nf(e.price)} 포인트로 살까요?`));
    }
    row.appendChild(btn); it.appendChild(row); box.appendChild(it);
    // 작은 칸: 판매 / 특별
    [['판매', E.LIST.filter((x) => !E.special(x)), 3], ['특별', E.LIST.filter(E.special), 2]].forEach(([title, list, cols]) => {
      const mine = list.filter((x) => E.owns(owned, x.id)).length;
      box.appendChild(el('div', 'edgesec', `${title} · ${mine}/${list.length} 보유`));
      const g = el('div', 'edgecells edgecells--' + cols);
      list.forEach((x) => {
        const xon = eq === x.id, xhas = E.owns(owned, x.id);
        const c = el('button', 'edgecell' + (x.id === edgePick ? ' edgecell--pick' : '') + (xhas ? ' edgecell--has' : '')); c.type = 'button';
        c.setAttribute('aria-label', x.name);
        const mini = el('span', 'edgemini edge-' + x.id);
        mini.appendChild(avatarEl(me.avatar, me.nickname, me.frame, me.photo));
        c.appendChild(mini);
        c.appendChild(el('b', 'edgecell__nm', x.name));
        c.appendChild(el('small', 'edgecell__tag', xon ? '장착 중' : xhas ? '✓ 보유' : edgeTag(x)));
        c.addEventListener('click', () => {
          edgePick = x.id; drawEdgeShop();
          const big = box.querySelector('.edgeitem--big');
          if (big && big.getBoundingClientRect().top < 40) big.scrollIntoView({ block: 'start' });   // 크게 보기가 화면 위로 지나갔으면 다시 보여줘요
        });
        g.appendChild(c);
      });
      box.appendChild(g);
    });
  }

  // ---------- 토너먼트 ----------
  // 쓰기가 거부되면 보안 규칙이 최신이 아니라는 뜻이에요 (듀얼 문구와 헷갈리지 않게 따로 안내해요)
  const TN_ERR = (e) => (/permission|insufficient/i.test(String(e && (e.code || e.message))) ? '저장이 거부됐어요. Firestore 규칙에 토너먼트(응원 한마디 포함) 부분이 최신인지 확인해 주세요.' : (e && e.message) || '잠시 뒤에 다시 해 주세요.');
  const isTn = (id) => /^t:/.test(String(id || ''));
  // 대진표(트리): 결승이 맨 위, 1라운드가 맨 아래예요. 이긴 사람이 위로 올라가요
  function tnLine(uid, score, mark) {
    const row = el('div', 'tnt__p' + (mark === 'win' ? ' tnt__p--win' : mark === 'lose' ? ' tnt__p--lose' : ''));
    if (!uid) { row.appendChild(el('span', 'tnt__empty', '?')); row.appendChild(el('b', 'tnt__name tnt__name--wait', '상대 대기')); return row; }
    const u = duUser(uid);
    row.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
    row.appendChild(el('b', 'tnt__name' + (uid === C.uid ? ' tnt__me' : ''))).appendChild(nameLine(u, 'pname--bare', true));
    row.appendChild(el('span', 'tnt__sc', score != null ? nf(score) : ''));
    return row;
  }
  function tnCell(r, cls) {
    const fin = r.state === 'done' || r.state === 'forfeit', rec = r.rec || {};
    const mine = r.state === 'active' && (r.pa === C.uid || r.pb === C.uid);
    const box = el('div', 'tnt__m tnt__m--' + r.state + (mine ? ' tnt__m--mine' : '') + ' ' + cls);
    const mk = (u) => (!fin ? '' : r.win === u ? 'win' : 'lose');
    const shown = (side) => (r.bot.includes(side) ? TN.BOT_SCORE : rec['f' + side] || fin ? (rec['s' + side] || 0) : null);
    box.appendChild(tnLine(r.pa, r.pa ? shown('a') : null, r.pa ? mk(r.pa) : ''));
    box.appendChild(tnLine(r.pb, r.pb ? shown('b') : null, r.pb ? mk(r.pb) : ''));
    const note = el('div', 'tnt__note');
    note.appendChild(el('small', '', TN.LABEL[r.k]));
    note.appendChild(el('small', '', r.state === 'active' ? TN.leftText(r.dl - Date.now()) : r.state === 'forfeit' ? '마감 결정' : r.state === 'done' ? '끝' : ''));
    box.appendChild(note);
    return box;
  }
  function tnTree(v) {
    const eight = TN.fmt8(v.t), wrap = el('div', 'tntree' + (eight ? ' tntree--8' : ''));
    // 선: 가로 300 x 세로 246(예전 방식)·336(봇 방식) 칸에 맞춘 좌표 (칸 모양이 바뀌면 같이 고쳐요)
    wrap.innerHTML = eight
      ? '<svg class="tntree__lines" viewBox="0 0 300 336" preserveAspectRatio="none" aria-hidden="true"><path d="M75 156V270M225 156V270M75 90V78H150V66M225 90V78H150" fill="none" vector-effect="non-scaling-stroke"/></svg>'
      : '<svg class="tntree__lines" viewBox="0 0 300 246" preserveAspectRatio="none" aria-hidden="true"><path d="M75 180V156M225 180V156M75 90V78H150V66M225 90V78H150" fill="none" vector-effect="non-scaling-stroke"/></svg>';
    const cells = eight ? [['f', 'tnt__f'], ['s1', 'tnt__s1'], ['s2', 'tnt__s2'], ['a', 'tnt__a'], ['b', 'tnt__b'], ['c', 'tnt__c'], ['d', 'tnt__d']] : [['f', 'tnt__f'], ['s1', 'tnt__s1'], ['s2', 'tnt__s2'], ['a', 'tnt__a'], ['b', 'tnt__b']];
    cells.forEach(([k, c]) => wrap.appendChild(tnCell(v.ms[k], c)));
    return wrap;
  }
  // 응원 한마디: 입력 중인 글이 지워지지 않게 대진표와 따로 그려요
  const cmTime = (at) => { const d = new Date(at), p2 = (n) => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  function drawChat() {
    const box = $('tnChat'); if (!box) return;
    const v = A.enabled && A.user && C.loaded && !TN.failed && TN.loaded ? TN.view() : null;
    box.hidden = !v; if (!v) return;
    standFeed(v, TN.comments().slice(-30));
  }
  // 관중석: 댓글을 남긴 친구는 자기 아바타로 앉고, 빈자리는 이름 없는 관중이 채워요.
  // 새 댓글이 오면 그 친구가 일어나 뛰고 머리 위에 말풍선이 떠요. 큰 순간에는 관중 전체가 함께 뛰어요
  const SEATS = 22, stand = { key: '', seat: {}, seen: null, q: [], all: [], timer: 0, bubs: [], anon: 0, cheerT: 0 };
  const hash32 = (str) => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h; };
  const calmMotion = () => (window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
  const CROWD = ['#e5484d', '#f0b95a', '#5ac8fa', '#9b8cff', '#6fdc8c', '#ff8fb8'], SKIN = ['#ffd9a8', '#f2c08d', '#d9a066', '#fbe3c4'];
  function buildStand(v, cm) {
    const rows = $('tnStandRows'); rows.textContent = '';
    stand.seat = {};
    const taken = new Array(SEATS).fill(null), authors = [...new Set(cm.map((c) => c.by))].slice(-SEATS);
    authors.forEach((uid) => { let i = hash32(String(uid)) % SEATS; while (taken[i]) i = (i + 1) % SEATS; taken[i] = uid; });
    const tid = String(v.t.id || '');
    for (let i = 0; i < SEATS; i++) {
      const seat = el('div', 'seat'), uid = taken[i];
      seat.style.setProperty('--d', `${(1.3 + (hash32(tid + i) % 9) / 10).toFixed(1)}s`);
      seat.style.setProperty('--dl', `-${((hash32(tid + 'd' + i) % 20) / 10).toFixed(1)}s`);
      if (uid) {
        const u = duUser(uid); seat.classList.add('seat--real'); seat.dataset.uid = uid;
        seat.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
        stand.seat[uid] = seat;
      } else if (hash32(tid + 'a' + i) % 10 < 8) {
        const a = el('span', 'seat__anon'); a.style.setProperty('--c', CROWD[hash32(tid + 'c' + i) % CROWD.length]); a.style.setProperty('--sk', SKIN[hash32(tid + 's' + i) % SKIN.length]);
        seat.appendChild(a);
      }
      rows.appendChild(seat);
    }
  }
  const cmKey = (c) => `${c.by}:${c.at}`;
  function speak(c, long) {
    const box = $('tnStand'), seat = stand.seat[c.by];
    if (!box || !seat || box.hidden || !box.offsetWidth) return;
    seat.classList.remove('seat--jump'); void seat.offsetWidth; seat.classList.add('seat--jump');
    setTimeout(() => seat.classList.remove('seat--jump'), 1500);
    const bub = el('div', 'tnstand__bub', String(c.msg || '')), lane = stand.bubs.length % 2;
    bub.style.top = `${2 + lane * 22}px`; bub.style.visibility = 'hidden';
    box.appendChild(bub); stand.bubs.push(bub);
    const cx = seat.offsetLeft + seat.offsetWidth / 2, w = bub.offsetWidth;
    bub.style.left = `${Math.max(2, Math.min(box.offsetWidth - w - 2, cx - w / 2))}px`; bub.style.visibility = '';
    if (stand.bubs.length > 3) { const o = stand.bubs.shift(); o.remove(); }
    setTimeout(() => { bub.classList.add('tnstand__bub--out'); setTimeout(() => { bub.remove(); stand.bubs = stand.bubs.filter((x) => x !== bub); }, 400); }, long ? 7000 : 4200);
  }
  // 이름 없는 관중의 웅성거림: 작고 흐린 말풍선이 잠깐 떴다 사라져요
  const MURMUR = ['웅성웅성', '오오~', '와아', '헐', '두근두근', '가자!', '누가 이길까?', '꿀잼', '아슬아슬..', '쉿!', '오늘 분위기 좋다', '결승 가자~', '봇 이겨라!',
    '팝콘 가져와', '손에 땀이..', '이거 실화냐', '나도 나가볼걸', '점수 뭐야?', '조용조용', '어어어?', '심장 아파', '다들 긴장했네', '저 사람 요즘 잘하던데', '아 못 보겠다', '잠깐만 방금', '응원합니다!', '오늘 대진 좋다', '떨려 떨려', '화이팅~', '한 판 더!', '느낌 온다', '숨 참는 중'];
  const ROAR = ['와아아!!', '대박!!', '미쳤다!!', '우와~!!', '짝짝짝!', '이변이다!', '가즈아!!', '소름!!', '꺄아악!!', '레전드!!', '앙코르!!', '말도 안 돼!!', '역시!!'];
  const BOO = ['…?', '어…?', '봇이?', '이게 되네', '어색..', '다음엔 이겨요', '허허', '로봇 축하해', '시스템 오류?', '인간 파이팅..'];
  const CHEER = ['우승!!', '챔피언!!', '최고야!!', '와아아아!!', '축하해요!!', '짝짝짝짝!', '올해의 선수!', '인정!!', '멋있다!!', '소리질러~!!', '앙코르!!', '팬 됐어요!!'];
  function murmur(pool) {
    const box = $('tnStand'); if (!box || box.hidden || !box.offsetWidth) return;
    const anon = [...box.querySelectorAll('.seat > .seat__anon')]; if (!anon.length) return;
    const seat = anon[Math.floor(Math.random() * anon.length)].parentNode, list = pool || MURMUR;
    const bub = el('div', 'tnstand__bub tnstand__bub--anon', list[Math.floor(Math.random() * list.length)]);
    bub.style.top = '28px'; bub.style.visibility = 'hidden'; box.appendChild(bub); stand.anon += 1;
    const cx = seat.offsetLeft + seat.offsetWidth / 2, w = bub.offsetWidth;
    bub.style.left = `${Math.max(2, Math.min(box.offsetWidth - w - 2, cx - w / 2))}px`; bub.style.visibility = '';
    if (!calmMotion()) { seat.classList.remove('seat--hop'); void seat.offsetWidth; seat.classList.add('seat--hop'); setTimeout(() => seat.classList.remove('seat--hop'), 600); }
    setTimeout(() => { bub.classList.add('tnstand__bub--out'); setTimeout(() => { bub.remove(); stand.anon -= 1; }, 400); }, 1900);
  }
  function cheerStand(pool, n) {
    const box = $('tnStand'); if (!box || box.hidden || calmMotion()) return;
    box.classList.add('tnstand--cheer'); clearTimeout(stand.cheerT);
    for (let i = 0; i < (n || 5); i++) setTimeout(() => murmur(pool || ROAR), 150 + i * 220);
    stand.cheerT = setTimeout(() => box.classList.remove('tnstand--cheer'), 2000);
  }
  function standFeed(v, cm) {
    const box = $('tnStand'); if (!box) return;
    box.hidden = !v; if (!v) return;
    const key = `${v.t.id}|${[...new Set(cm.map((c) => c.by))].join(',')}|${duelUsers.length}`;
    if (key !== stand.key) { stand.key = key; buildStand(v, cm); }
    const first = !stand.seen; if (first) stand.seen = new Set();
    cm.forEach((c) => { const k = cmKey(c); if (!stand.seen.has(k)) { stand.seen.add(k); if (!first) stand.q.push(c); } });
    stand.all = cm;
    if (stand.timer) return;
    stand.timer = setInterval(() => {
      const card = $('tnCard'), scr = card && card.closest('.screen');
      if (!scr || !scr.classList.contains('active') || document.hidden) return;
      if (stand.q.length) { const c = stand.q.shift(); speak(c, c.by === C.uid); return; }
      if (stand.all.length && stand.bubs.length < 2 && Math.random() < 0.4) { speak(stand.all[Math.floor(Math.random() * Math.min(15, stand.all.length)) + Math.max(0, stand.all.length - 15)]); return; }
      if (stand.anon < 2 && Math.random() < 0.7) murmur();
    }, 1800);
  }
  document.addEventListener('submit', async (ev) => {
    if (!ev.target || ev.target.id !== 'tnChatForm') return;
    ev.preventDefault();
    const inp = $('tnChatIn'), btn = ev.target.querySelector('button'), text = inp.value;
    if (!text.trim() || btn.disabled) return;
    btn.disabled = true;
    try { await TN.comment(text); inp.value = ''; toastMsg('관중석에 올렸어요!'); } catch (e) { showMsg(TN_ERR(e)); }
    setTimeout(() => { btn.disabled = false; }, 1500);   // 연달아 올리는 걸 막아요
  });

  // 시상식: 우승이 정해지고 처음 이 화면을 열면 한 번만 보여줘요 (내가 우승이면 긴 버전, 아니면 짧은 버전)
  let awardWins = {}, awardRun = 0, awardOn = false;
  const awardSeen = (id) => { try { return localStorage.getItem('game2048.tnAwardSeen') === id; } catch (e) { return true; } };
  const awardPending = (v) => !!v && v.phase === 'done' && !awardSeen(v.t.id);
  function awardConfetti(n) {
    const box = $('tnAwardConf'); box.textContent = '';
    const cols = ['#f6c945', '#ff8a7a', '#74c6cb', '#a6dccb', '#b9a2ff', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const c = el('i', ''); c.style.left = `${Math.random() * 100}%`; c.style.background = cols[i % cols.length];
      c.style.setProperty('--d', `${1.6 + Math.random() * 1.8}s`); c.style.setProperty('--w', `${(Math.random() - 0.5) * 120}px`); c.style.animationDelay = `${Math.random() * 0.6}s`;
      box.appendChild(c);
    }
  }
  function playAward(v) {
    const root = $('tnAward'); if (!root) return;
    try { localStorage.setItem('game2048.tnAwardSeen', v.t.id); } catch (e) { /* 무시 */ }
    awardOn = true;
    const run = ++awardRun, bot = TN.isBot(v.champ), mine = !bot && v.champ === C.uid, calm = calmMotion();
    const cu = duUser(v.champ), n = awardWins[v.champ] || 1;
    const ln = TH ? TH.line(v, duName, Date.now()) : null;
    const top = $('tnAwardTop'), who = $('tnAwardWho'), hostP = $('tnAwardHost'), badge = $('tnAwardBadge'), skip = $('tnAwardSkip');
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(() => { if (run === awardRun) fn(); }, calm ? Math.min(ms, 300) : ms));
    root.hidden = false; root.className = 'tnaward' + (bot ? ' tnaward--bot' : ''); who.hidden = true; who.textContent = ''; badge.hidden = true; hostP.textContent = ''; $('tnAwardConf').textContent = '';
    top.textContent = bot ? '…우승자는?' : '…우승자는!'; skip.textContent = '건너뛰기';
    const close = () => {
      if (run !== awardRun) return;
      awardRun += 1; awardOn = false; timers.forEach(clearTimeout); root.hidden = true;
      const inp = $('tnChatIn'); if (mine && inp) inp.placeholder = '우승 소감을 한마디 남겨 보세요!';
      drawTourney();
    };
    skip.onclick = close; root.onclick = (e) => { if (e.target === root || e.target.id === 'tnAwardConf') { if (root.classList.contains('tnaward--done')) close(); } };
    const lead = mine && !calm ? 2000 : bot ? 1200 : 900;
    if (window.AppSound) window.AppSound.play(mine ? 'roll' : 'host');
    at(lead, () => {
      who.hidden = false; root.classList.add('tnaward--rev');
      who.appendChild(avatarEl(cu.avatar, cu.nickname, cu.frame, cu.photo));
      who.appendChild(el('b', '', bot ? duName(v.champ) : (cu.nickname || '이름 없음')));
      if (!bot) who.appendChild(el('small', '', '⭐'.repeat(Math.min(5, n)) + (n > 1 ? ` ${n}번째 우승` : ' 첫 우승')));
      top.textContent = bot ? '🤖 봇!?' : '🏆 우승!';
      if (window.AppSound) window.AppSound.play(bot ? 'boo' : 'win');
      if (!bot) { awardConfetti(mine ? 46 : 22); setTimeout(() => { if (run === awardRun && window.AppSound) window.AppSound.play('hype'); }, 500); }
      let txt = ln ? ln.text : '';
      if (!bot && n >= 2) txt += ` ${n}번째 우승이에요!!! ${mine ? '또 당신이에요!' : '벌써 우승 경력 ' + n + '회!'}`;
      hostP.textContent = txt;
      cheerStand(bot ? BOO : CHEER, mine ? 9 : 5);
    });
    if (mine) at(lead + 2300, () => { badge.hidden = false; badge.textContent = '🏆 우승 트로피 테두리를 받았어요!'; });
    at(lead + 900, () => { root.classList.add('tnaward--done'); skip.textContent = mine ? '받았다!' : '닫기'; });
    at(lead + (mine ? 10000 : 5500), close);
  }
  function maybeAward(v) {
    if (!awardPending(v) || awardOn) return;
    const act = document.querySelector('.screen--tourney.active'); if (!act) return;
    if (awardWins[v.champ] == null && !TN.isBot(v.champ)) {
      awardWins[v.champ] = 0;   // 중복 요청을 막아요
      TN.loadWins().then((m) => { awardWins = Object.assign({}, awardWins, m); if (!awardWins[v.champ]) awardWins[v.champ] = 1; playAward(TN.view() || v); drawTourney(); }).catch(() => { awardWins[v.champ] = 1; playAward(v); });
      return;
    }
    playAward(v);
  }
  // 사회자: 지금 상황을 한 줄로 중계해요. 새 상황이 되면 글자가 한 자씩 나오고 효과음이 한 번 나요
  const TH = window.AppTnHost, host = { key: '', text: '', timer: 0 };
  function drawHost() {
    const box = $('tnHost'); if (!box || !TH) return;
    const v = A.enabled && A.user && C.loaded && !TN.failed && TN.loaded ? TN.view() : null;
    const ln = v ? TH.line(v, duName, Date.now()) : null;
    box.hidden = !ln; if (!ln) { host.key = ''; return; }
    if (ln.key === host.key && ln.text === host.text) return;
    if (ln.key === host.key) {   // 같은 상황인데 글만 달라진 경우(이름이 늦게 불러와짐): 소리·타이핑 없이 글만 바꿔요
      host.text = ln.text; clearInterval(host.timer); const tx2 = $('tnHostTx'); tx2.textContent = ln.text; return;
    }
    host.key = ln.key; host.text = ln.text;
    $('tnHostImg').src = TH.HOST.img; $('tnHostName').textContent = TH.HOST.name;
    const tx = $('tnHostTx'); clearInterval(host.timer); tx.textContent = '';
    const a = el('span', ''), b = el('span', 'tnhost__rest', ln.text); tx.appendChild(a); tx.appendChild(b);
    const calm = (window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
    const active = document.querySelector('.screen--tourney.active');
    let fresh = false; try { fresh = localStorage.getItem('game2048.tnHostSeen') !== ln.key; if (fresh) localStorage.setItem('game2048.tnHostSeen', ln.key); } catch (e) { fresh = true; }
    if (fresh && active && window.AppSound && !awardPending(v)) window.AppSound.play(ln.snd);
    box.classList.toggle('tnhost--hype', fresh && ln.snd === 'hype' && !calm);
    if (fresh && ln.snd === 'hype' && !awardPending(v)) cheerStand();
    if (calm) { a.textContent = ln.text; b.textContent = ''; return; }
    let i = 0;
    host.timer = setInterval(() => { i += 1; a.textContent = ln.text.slice(0, i); b.textContent = ln.text.slice(i); if (i >= ln.text.length) clearInterval(host.timer); }, 28);
  }
  setInterval(() => { if (document.querySelector('.screen--tourney.active') && !document.hidden) drawHost(); }, 60000);   // 마감이 가까워지면 멘트가 바뀌어요
  function drawTourney() {
    const body = $('tnBody'); if (!body) return;
    drawChat(); drawHost();
    body.textContent = '';
    if (!(A.enabled && A.user && C.loaded)) { body.appendChild(el('p', 'dex__note', '로그인한 뒤에 쓸 수 있어요.')); return; }
    if (TN.failed) { body.appendChild(el('p', 'dex__note', '토너먼트를 쓰려면 보안 규칙을 먼저 넣어야 해요.')); return; }
    if (!TN.loaded) { body.appendChild(el('p', 'dex__note', '불러오는 중이에요...')); return; }
    const v = TN.view();
    if (v) maybeAward(v);
    if (!v) {
      body.appendChild(el('p', 'dex__note', '6명이 모이면 대진이 랜덤으로 뽑히고, 일반(끝까지) 듀얼을 단판으로 겨뤄 올라가요. 한 경기는 24시간 안에 각자 한 번씩 해요. 우승하면 한정 테두리를 받아요!'));
      const b = el('button', 'btn btn--wide', '토너먼트 열기'); b.type = 'button';
      b.addEventListener('click', async () => { b.disabled = true; try { await TN.create(); showMsg('모집을 열었어요! 친구들이 들어오면 시작돼요.'); } catch (e) { b.disabled = false; showMsg(TN_ERR(e)); } });
      body.appendChild(b); return;
    }
    const t = v.t, joined = TN.mineIn(t);
    if (v.phase === 'reg') {
      body.appendChild(el('p', 'dex__note', `참가자를 모으는 중이에요 (${(t.pl || []).length}/${TN.SIZE}). 6명이 차면 토너먼트봇 2명이 합류해서 대진이 랜덤으로 뽑히고 바로 시작해요. 봇과 붙는 사람은 ${nf(TN.BOT_SCORE)}점을 넘어야 올라가요.`));
      const grid = el('div', 'tnreg');
      for (let i = 0; i < TN.SIZE; i++) {
        const uid = (t.pl || [])[i], slot = el('div', 'tnreg__slot');
        if (uid) { const u = duUser(uid); slot.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo)); slot.appendChild(nameLine(u, 'pname--slot', true)); }
        else { slot.appendChild(el('span', 'tnm__empty', '?')); slot.appendChild(el('small', '', '빈 자리')); }
        grid.appendChild(slot);
      }
      body.appendChild(grid);
      if (!joined) {
        const b = el('button', 'btn btn--wide', '참가하기'); b.type = 'button';
        b.addEventListener('click', async () => { b.disabled = true; try { await TN.join(); showMsg('참가했어요!'); } catch (e) { b.disabled = false; showMsg(TN_ERR(e)); } });
        body.appendChild(b);
      } else body.appendChild(el('p', 'dex__note', '참가 중이에요. 친구들을 불러 주세요!'));
      if (t.by === C.uid) {
        const c = el('button', 'btn btn--sub btn--wide', '모집 취소'); c.type = 'button';
        c.addEventListener('click', async () => { if (!window.confirm('모집을 취소할까요?')) return; c.disabled = true; try { await TN.cancel(); } catch (e) { c.disabled = false; showMsg(TN_ERR(e)); } });
        body.appendChild(c);
      }
      return;
    }
    // 진행 중 · 끝남
    if (v.phase === 'done') {
      const cu = duUser(v.champ), ban = el('div', 'tnchamp');
      ban.appendChild(avatarEl(cu.avatar, cu.nickname, cu.frame, cu.photo));
      const tx = el('div', ''); tx.appendChild(el('small', '', TN.isBot(v.champ) ? '🤖 봇이 끝까지 올라갔어요 · 우승자 없음' : '🏆 우승')); tx.appendChild(el('b', '', (cu.nickname || '이름 없음') + (!TN.isBot(v.champ) && awardWins[v.champ] ? ` ⭐×${awardWins[v.champ]}` : '')));
      if (!TN.isBot(v.champ)) {   // 우승 소감: 우승이 정해진 뒤에 우승자가 남긴 마지막 응원 한마디
        const fin = (v.ms && v.ms.f && v.ms.f.end) || 0, mine = TN.comments().filter((c) => c.by === v.champ && (c.at || 0) >= fin - 60000);
        if (mine.length) tx.appendChild(el('p', 'tnchamp__say', `“${String(mine[mine.length - 1].msg || '')}”`));
      }
      ban.appendChild(tx); body.appendChild(ban);
      const wait = TN.openWait(v);
      if (wait > 0) {   // 끝난 뒤 24시간은 우승자가 먼저 열 수 있어요
        const who = (cu.nickname || '우승자');
        body.appendChild(el('p', 'dex__note', `다음 토너먼트는 우승자 ${who}님이 먼저 열 수 있어요. ${TN.leftText(wait).replace(' 남음', '')} 뒤에는 누구나 열 수 있어요.`));
      } else {
        const nb = el('button', 'btn btn--wide', '새 토너먼트 열기'); nb.type = 'button';
        nb.addEventListener('click', async () => { nb.disabled = true; try { await TN.create(); showMsg('모집을 열었어요! 친구들에게 알림이 가요.'); } catch (e) { nb.disabled = false; showMsg(TN_ERR(e)); } });
        body.appendChild(nb);
        body.appendChild(el('p', 'dex__note', '다음 토너먼트를 열면 지금 대진표는 사라지고 새 모집이 시작돼요. 6명이 모이면 바로 대진이 뽑혀요.'));
      }
    } else {
      const my = TN.myMatch();
      if (my) {
        const other = my.side === 'a' ? my.r.pb : my.r.pa;
        body.appendChild(el('p', 'dex__note', `내 경기: ${TN.LABEL[my.k]} · vs ${duName(other)} · ${TN.leftText(my.r.dl - Date.now())}`));
        const g = window.Game2048, playing = my.started && g && g.duel && g.duel.id === TN.matchId(my.k), ms = my.r.rec['s' + my.side] || 0;
        const b = el('button', 'btn btn--wide', playing ? '지금 하는 중이에요' : my.started ? `지금 점수로 끝내기 (${nf(ms)}점)` : '내 경기 시작'); b.type = 'button'; b.disabled = playing;
        b.addEventListener('click', async () => {
          if (!my.started) { startTourney(my.k); return; }
          if (!window.confirm(`${nf(ms)}점으로 경기를 끝낼까요?`)) return;
          b.disabled = true; try { await TN.finish(TN.matchId(my.k), ms); } catch (e) { /* finish는 실패해도 기기에 적어 둬요 */ } drawTourney();
        });
        body.appendChild(b);
      } else if (joined) body.appendChild(el('p', 'dex__note', '지금 할 경기가 없어요. 상대가 정해지거나 결과가 나오면 알려 드릴게요.'));
    }
    body.appendChild(tnTree(v));
    body.appendChild(el('p', 'dex__note', TN.fmt8(v.t) ? `위로 올라가는 대진표예요. 1라운드 3·4경기는 토너먼트봇과의 승부예요. 봇은 ${nf(TN.BOT_SCORE)}점이라서 넘어야 올라가고, 같거나 못 넘으면 봇이 올라가요.` : '위로 올라가는 대진표예요. 맨 아래가 1라운드이고, 준결승의 윗줄 한 명은 1라운드를 건너뛴 부전승이에요.'));
  }
  let tnSeq = 0;
  // 토너먼트 화면을 열 때: 친구 목록(이름·아바타)과 듀얼 레이팅(동점 가르기용)을 받고, 못 올린 점수·우승 보상을 챙겨요
  async function refreshTourney() {
    const seq = ++tnSeq;
    drawTourney();
    if (!(A.enabled && A.user && C.loaded)) return;
    try { duelUsers = await C.loadAll(); } catch (e) { /* 이름이 '친구'로 보일 뿐이에요 */ }
    D.load().catch(() => {});
    if (seq !== tnSeq || effective() !== 'tourney') return;
    TN.listen(); TN.flush().catch(() => {}); TN.maybeClaim();
    drawTourney();
  }
  async function startTourney(k) {
    const my = TN.myMatch(); if (!my || my.k !== k) { showMsg('지금 할 수 있는 경기가 아니에요.'); return; }
    try { await TN.begin(k); } catch (e) { showMsg(TN_ERR(e)); return; }
    duelSure = '';
    const other = my.side === 'a' ? my.r.pb : my.r.pa;
    await playVs({ m: 'nm' }, other);
    window.Game2048.setMode('normal', { duel: { id: TN.matchId(k), seed: TN.seedOf(k), label: `토너먼트 · vs ${duName(other)}`, tn: true } });
    go('game');
  }

  function drawDuel() {
    drawEdgeShop(); drawWinShop();
    const me = C.uid, M = D.mine(), st = D.stat(me);
    const fail = D.failed;
    $('duelMsg').textContent = fail ? '듀얼 데이터를 불러오지 못했어요. 보안 규칙(game2048_duels)이 들어갔는지 확인해 주세요.' : '';
    $('duelRating').textContent = st.r;
    $('duelRecord').textContent = st.played ? `${st.rank}위 · ${st.w}승 ${st.l}패${st.d ? ' ' + st.d + '무' : ''}${st.streak >= 2 ? ' · ' + st.streak + '연승' : ''}` : '아직 대결이 없어요';
    $('duelMeNote').textContent = '레이팅은 처음 1000점이에요. 이기면 올라가고 지면 내려가요. 센 친구를 이기면 더 많이 올라요.';

    const show = (id, n) => { $(id).hidden = !n; };
    // 받은 신청
    const inBox = $('duelInList'); inBox.textContent = '';
    M.incoming.forEach(({ d, s }) => {
      const row = el('div', 'duelrow'); row.appendChild(duelWho(d.a, `${duKind(d)} · ${D.leftText(s.left)}`));
      const act = el('div', 'duelrow__act');
      act.appendChild(duBtn('수락', duAct(async () => {
        await D.accept(d.id);
        if (d.rt && RT) { showMsg('수락했어요! 대기실에서 만나 동시에 시작해요.'); openLobby(d); }   // 실시간이면 바로 대기실로 (신청한 친구에게 알림이 가요)
        else showMsg('수락했어요! 48시간 안에 도전하세요.');
      })));
      act.appendChild(duBtn('거절', duAct(() => D.decline(d.id)), true));
      row.appendChild(act); inBox.appendChild(row);
    });
    show('duelIn', M.incoming.length);
    // 진행 중
    const pBox = $('duelPlayList'); pBox.textContent = '';
    M.active.forEach(({ d, s }) => {
      const f = D.sideOf(d), mine = d['s' + f], done = d['f' + f];
      const other = f === 'a' ? d.b : d.a, o = f === 'a' ? 'b' : 'a';
      const row = el('div', 'duelrow'); row.appendChild(duelWho(other, `${duKind(d)} · ${D.leftText(s.left)}`));
      // 상대가 어디까지 했는지도 보여줘요 (상대가 먼저 끝냈으면 그 점수가 목표예요. 알림이 안 와도 여기서 알 수 있어요)
      const oppDone = d['f' + o] === true;
      const oppWait = !!(d.rt && RT && mine == null && d['s' + o] == null && RT.waiting(d.id, o));   // 실시간: 상대가 대기실에서 기다리는 중
      const opp = el('small', 'duelrow__opp' + (oppDone ? ' duelrow__opp--done' : '') + (oppWait ? ' duelrow__opp--wait' : ''), oppDone ? `상대 ${nf(d['s' + o] || 0)}점으로 끝냈어요` : d['s' + o] != null ? '상대가 하는 중이에요' : oppWait ? '⚡ 상대가 대기실에서 기다려요!' : d.rt ? '대기실에서 만나 동시에 시작해요' : '상대는 아직 안 했어요');
      row.querySelector('.duelrow__txt').appendChild(opp);
      const act = el('div', 'duelrow__act');
      if (mine == null && d.rt && RT) {
        // 실시간: 대기실로. 상대가 이미 시작해 버렸으면(드물게 한쪽만 시작) 보통 타임어택처럼 혼자 도전해요
        if (d['s' + o] != null) act.appendChild(duBtn(duelSure === d.id ? '한 번뿐이에요! 시작' : '혼자 도전하기', () => { if (duelSure === d.id) startDuel(d); else { duelSure = d.id; drawDuel(); } }));
        else act.appendChild(duBtn(oppWait ? '⚡ 지금 들어가기' : '⚡ 대기실로', () => openLobby(d)));
      } else if (mine == null) {
        const sure = duelSure === d.id;
        act.appendChild(duBtn(sure ? '한 번뿐이에요! 시작' : '도전하기', () => { if (duelSure === d.id) startDuel(d); else { duelSure = d.id; drawDuel(); } }));
      } else if (done) {
        // 나는 끝냈어요: 오른쪽엔 내 점수만 작은 점수판으로 (상대 상태는 왼쪽 줄에 이미 있어요)
        const sc = el('div', 'duelrow__mine'); sc.appendChild(el('small', '', '내 점수')); sc.appendChild(el('b', '', nf(mine)));
        act.appendChild(sc);
      }
      else {
        const g = window.Game2048, playing = g && g.duel && g.duel.id === d.id;
        if (playing) act.appendChild(el('span', 'duelrow__st', '지금 하는 중이에요'));
        else act.appendChild(duBtn(`지금 점수로 끝내기 (${nf(mine)}점)`, duAct(async () => { if (!window.confirm(`${nf(mine)}점으로 도전을 끝낼까요?`)) return; await D.finish(d.id, mine); drawDuel(); })));
      }
      row.appendChild(act); pBox.appendChild(row);
    });
    show('duelPlay', M.active.length);
    if (RT) RT.watch(M.active.filter((x) => x.d.rt && x.d['s' + D.sideOf(x.d)] == null).map((x) => x.d.id), () => { if (effective() === 'duel' && !rtOpen) drawDuel(); });   // 상대가 대기실에 들어오면 바로 보여요
    // 보낸 신청
    const oBox = $('duelOutList'); oBox.textContent = '';
    M.outgoing.forEach(({ d, s }) => {
      const row = el('div', 'duelrow'); row.appendChild(duelWho(d.b, `${duKind(d)} · 수락을 기다려요 (${D.leftText(s.left)})`));
      const act = el('div', 'duelrow__act'); act.appendChild(duBtn('취소', duAct(() => D.cancel(d.id)), true));
      row.appendChild(act); oBox.appendChild(row);
    });
    show('duelOut', M.outgoing.length);
    // 시즌 랭킹: 한 번이라도 한 사람은 레이팅 순, 아직 안 한 친구는 뒤에 (신청은 여기서도 할 수 있어요)
    const rb = $('duelRankList'); rb.textContent = '';
    const played = D.table().map((p) => p.uid), named = duelUsers.filter((u) => u.nickname);
    const order = played.filter((id) => named.some((u) => u.uid === id)).concat(named.map((u) => u.uid).filter((id) => !played.includes(id)));
    order.forEach((uid, i) => {
      const p = D.stat(uid), u = uid === me ? Object.assign({}, duUser(uid), { owned: G.ownedList() }) : duUser(uid);
      const row = el('div', 'duelrank' + (uid === me ? ' duelrank--me' : '') + (window.AppEdges ? window.AppEdges.cls(u.owned) : ''));
      const line = el('div', 'duelrank__line');
      line.appendChild(el('b', 'duelrank__no', p.played ? (i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)) : '-'));
      line.appendChild(duelWho(uid, p.played ? `${p.w}승 ${p.l}패${p.d ? ' ' + p.d + '무' : ''}${p.streak >= 2 ? ' · ' + p.streak + '연승' : ''}` : '아직 대결이 없어요'));
      line.appendChild(el('b', 'duelrank__r' + (p.played ? '' : ' duelrank__r--dim'), String(p.r)));
      row.appendChild(line);
      if (uid !== me) row.appendChild(duelAsk(u));
      rb.appendChild(row);
    });
    if (!order.length) rb.appendChild(el('p', 'foot', '친구가 아직 없어요.'));
    // 최근 결과
    const cb = $('duelRecentList'); cb.textContent = '';
    M.recent.forEach((x) => {
      const mineA = x.d.a === me, my = mineA ? x.d.sa : x.d.sb, their = mineA ? x.d.sb : x.d.sa, delta = mineA ? x.da : x.db;
      const win = x.s.w === (mineA ? 'a' : 'b'), draw = x.s.w == null;
      const row = el('div', 'duelrow duelres duelres--' + (draw ? 'd' : win ? 'w' : 'l'));
      row.appendChild(el('b', 'duelres__tag', draw ? '무' : win ? '승' : '패'));
      row.appendChild(duelWho(mineA ? x.d.b : x.d.a, `${duKind(x.d)} · ${x.s.k === 'forfeit' ? (win ? '상대 기권' : '기권패') : `${nf(my || 0)} : ${nf(their || 0)}`}`));
      row.appendChild(el('b', 'duelres__d', (delta > 0 ? '+' : '') + delta));
      // 승자의 한마디: 받은 건 보여주고, 내가 이겼는데 아직 안 남겼으면 남기기 버튼
      const opp = mineA ? x.d.b : x.d.a;
      if (x.d.wm) {
        const p = el('p', 'duelres__say saybub' + (win ? ' saybub--mine' : ''));
        if (win) { p.appendChild(el('span', 'saybub__who', '💬 내 한마디')); p.appendChild(el('span', 'saybub__txt', `“${D.cleanSay(x.d.wm)}”`)); } else fillSay(p, opp, x.d.wm);
        row.appendChild(p);
      } else if (D.canSay(x)) {
        const slot = el('div', 'duelres__say');
        const b = el('button', 'btn btn--sub duelres__saybtn', '💬 한마디 남기기'); b.type = 'button';
        b.addEventListener('click', () => { slot.textContent = ''; slot.appendChild(sayForm(x, opp, () => drawDuel())); const i = slot.querySelector('input'); if (i) i.focus(); });
        slot.appendChild(b); row.appendChild(slot);
      }
      cb.appendChild(row);
    });
    show('duelRecent', M.recent.length);
    // 결과 화면을 이미 본 대결에 온 한마디는 여기서 보이니 읽은 걸로 쳐요
    const said = unseenSays().map((x) => x.d.id);
    if (said.length) { markSaySeen(said); renderHomeDuel(); }
  }

  async function refreshDuel() {
    const seq = ++duelSeq;
    $('duelSeason').textContent = `${SE.monthNo(SE.key())}월 시즌 · ${SE.leftText()}`;
    $('duelPrev').textContent = '';
    if (!(A.enabled && A.user)) { $('duelMsg').textContent = '로그인한 뒤에 쓸 수 있어요.'; return; }
    if (!C.loaded) { $('duelMsg').textContent = C.failed ? '기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.' : '불러오는 중이에요...'; return; }   // 불러오면 cloud:ready 로 다시 그려요
    try { duelUsers = await C.loadAll(); } catch (e) { $('duelMsg').textContent = '친구 목록을 불러오지 못했어요.'; return; }
    await D.load(true);   // 화면을 열 때마다 새로 읽어요
    if (seq !== duelSeq || effective() !== 'duel') return;
    D.flush().catch(() => {});   // 못 올린 점수가 있으면 다시 올려요
    try { const r = await D.settle(); if (r && r.add > 0) toastMsg(`듀얼 포인트 +${r.add}`); } catch (e) {}
    if (seq !== duelSeq || effective() !== 'duel') return;
    drawDuel();
    maybeReveal();
    D.loadPrev().then((p) => {
      prevChamp = p && p.uid ? p.uid : ''; prevWait = p && p.wait ? p.at : 0;
      if (seq !== duelSeq) return;
      if (p && p.wait) $('duelPrev').textContent = `지난 ${SE.monthNo(p.k)}월 시즌 1위는 남은 대결이 다 끝난 ${whenText(p.at)}에 확정돼요`;
      else if (p && p.uid) $('duelPrev').textContent = `지난 ${SE.monthNo(p.k)}월 시즌 1위: ${duName(p.uid)} (${p.r}점)`;
      drawEdgeShop(); drawWinShop();
    });
  }

  // ---------- 배팅 이벤트 ----------
  const nf = (n) => Number(n).toLocaleString('ko-KR');
  const toastMsg = (msg) => { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3200); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // 게임 모드 목록의 '이벤트' 줄: 보여줄 이벤트가 있을 때만 나와요 (보상 받을 게 있는지는 기록을 받을 때 알아 둬요)
  let evClaimable = false;
  function refreshEventBtn(list) {
    const ev = B.ready && A.enabled && C.enabled ? B.current() : null;
    if (ev && list) evClaimable = B.phase(ev) === 'ended' && B.mine(ev, list, C.uid).claimable;
    if (effective() === 'modes') refreshModes();
    refreshHomeEvent(ev, list);
    // 지금 보여주는 이벤트가 아닌 앞 이벤트에서 이긴 보상이 남아 있으면 저절로 받아요 (새 이벤트가 시작돼도 놓치지 않게)
    if (list && B.ready && A.enabled && C.enabled) B.claimOld(list, ev && ev.id).then((got) => { if (got.length) toastMsg(`지난 이벤트 보상! 골드 ${got.reduce((n, e) => n + e.reward, 0).toLocaleString('ko-KR')}을 받았어요`); }).catch(() => {});
  }
  // 홈 '게임 시작' 옆 표시: 이벤트 보상이 있거나 편을 아직 안 골랐으면 그걸 먼저, 아니면 오늘의 도전
  let homeEvTag = '';
  function refreshStartTag() {
    const t = homeEvTag || (window.Game2048.challengeState().done ? '' : '오늘의 도전');
    const tag = $('homeChallengeTag');
    tag.hidden = !t; tag.textContent = t;
  }
  function refreshHomeEvent(ev, list) {
    let t = '';
    if (ev && list) {
      const ph = B.phase(ev), my = B.mine(ev, list, C.uid);
      if (my.claimable) t = '이벤트 보상';
      else if (ph === 'live' && !my.side) t = '이벤트 참여';
    }
    homeEvTag = t;
    refreshStartTag();
  }
  const modeEvent = () => (B.ready && A.enabled && C.enabled ? B.current() : null);

  function sideFace(side) {
    const f = el('div', 'evface');
    f.style.setProperty('--c', side.color);
    if (side.image) { const i = document.createElement('img'); i.src = side.image; i.alt = ''; i.draggable = false; f.appendChild(i); }
    else f.textContent = [...side.name][0];
    return f;
  }

    // 대결 바: 처음 들어오면 어느 쪽이 이기는지 바로 안 보이게 왔다 갔다 하다가 진짜 비율에 자리 잡고, 진행 중에는 계속 움찔움찔해요
  let tugged = '';
  window.addEventListener('hashchange', () => { if (location.hash !== '#event') tugged = ''; });
  function barFight(bar, ba, bb, pa, tug, realText, leadEl, live) {
    const reduce = (window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
    const set = (v) => { const x = Math.max(6, Math.min(94, v)); ba.style.width = x + '%'; bb.style.width = (100 - x) + '%'; };
    const sfx = (name, arg) => { if (location.hash === '#event' && !document.hidden && window.AppSound) window.AppSound.play(name, arg); };   // 줄다리기 효과음 (이벤트 화면을 보고 있을 때만)
    let alive = true;
    const later = (fn, ms) => setTimeout(() => { if (alive && bar.isConnected) fn(); else alive = false; }, ms);
    const idle = () => {
      if (!live || reduce) return;
      const d = (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * 1.6);
      set(pa + d); later(() => { set(pa); later(idle, 1400 + Math.random() * 1800); }, 320);
    };
    if (!tug) { later(idle, 1200); return; }
    bar.classList.add('evbar--tug'); set(50);
    const P = [0, .08, .22, .4, .65, 1], A = [17, 15, 11, 8, 5, 0];
    let k = 0;
    const step = () => {
      if (k >= P.length) { bar.classList.remove('evbar--tug'); leadEl.textContent = realText; sfx('tugEnd'); later(idle, 1400); return; }
      set(50 + (pa - 50) * P[k] + (k % 2 ? -1 : 1) * A[k]); sfx('tug', k); k++; later(step, k === P.length ? 700 : 430);
    };
    later(step, 500);
  }

function drawEvent(ev, list, ideaList) {
    const body = $('evBody'); body.textContent = '';
    const ph = B.phase(ev), t = B.tally(ev, list), my = B.mine(ev, list, C.uid), tot = t.a.val + t.b.val;
    const blind = ph !== 'ended' && !my.side;   // 모든 이벤트는 편을 고르기 전까지 편별 점수·인원을 숨겨요 (고른 뒤에는 보여요)
    const card = el('div', 'card evcard');
    if (ev.image) { const i = document.createElement('img'); i.className = 'ev__banner'; i.src = ev.image; i.alt = ''; i.draggable = false; i.addEventListener('error', () => i.remove()); card.appendChild(i); }
    card.appendChild(el('h2', 'ev__title', ev.title));
    if (ev.desc) card.appendChild(el('p', 'ev__desc', ev.desc));
    const left = B.leftText(ev);
    card.appendChild(el('p', 'ev__meta', `${B.period(ev)}${left ? ' · ' + left : ''}${ev.reward ? ' · 이긴 편 골드 ' + nf(ev.reward) : ''}`));
    card.appendChild(el('p', 'ev__rule', `사람이 적은 편 인원만큼${ev.top ? `(최대 ${ev.top}명)` : ''}, 편마다 점수가 높은 사람끼리 더해서 겨뤄요.${blind ? '' : ` 지금은 ${t.k}명 대 ${t.k}명이에요.`} 상대보다 ${B.MAX_GAP}명 이상 많은 편에는 새로 들어갈 수 없어요.`));

    if (t.fixed) card.appendChild(el('p', 'ev__rule', '이 이벤트 결과는 관리자가 확정했어요.'));
    const vs = el('div', 'evvs');
    [t.a, t.b].forEach((x, i) => {
      const s = el('div', 'evside' + (i ? ' evside--r' : '') + (my.side === x.side.id ? ' evside--me' : '') + (ph === 'ended' && t.winners.includes(x.side.id) ? ' evside--win' : ''));
      s.style.setProperty('--c', x.side.color);
      s.appendChild(sideFace(x.side));
      s.appendChild(el('b', 'evside__name', x.side.name));
      const sc = el('span', 'evside__score');
      if (!blind) sc.appendChild(el('small', 'evside__avg', t.k === 1 ? '1등 점수' : `상위 ${t.k}명 합`));
      sc.appendChild(document.createTextNode(blind ? '비공개' : `${nf(x.val)}점`));
      s.appendChild(sc);
      s.appendChild(el('small', 'evside__n', `${blind ? '' : x.members.length + '명'}${!blind && ev.stake ? ' · 건 골드 ' + nf(x.gold) : ''}${my.side === x.side.id ? (blind ? '내 편' : ' · 내 편') : ''}`));
      vs.appendChild(s);
      if (!i) vs.appendChild(el('div', 'evvs__vs', 'VS'));
    });
    card.appendChild(vs);

    const bar = el('div', 'evbar');
    const pa = tot ? Math.max(6, Math.min(94, t.a.val / tot * 100)) : 50;
    const ba = el('i', 'evbar__a'), bb = el('i', 'evbar__b');
    ba.style.width = pa + '%'; ba.style.background = t.a.side.color; bb.style.width = (100 - pa) + '%'; bb.style.background = t.b.side.color;
    bar.appendChild(ba); bar.appendChild(bb); if (!blind) card.appendChild(bar);
    const tug = !blind && tot > 0 && ph !== 'upcoming' && tugged !== ev.id && !(window.AppMotion ? window.AppMotion.reduce() : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
    if (tug) tugged = ev.id;
    const realLead = blind && ph === 'live' ? `블라인드 이벤트예요. 편을 고르면 현재 상황이 보여요`
      : ev.stake && ph === 'ended' && !my.refunded && t.winners.length === 1 && t.a.gold && t.b.gold ? `${t.lead.side.name} 편이 이겼어요! 진 편이 잃은 골드의 절반을 이긴 편이 건 금액대로 나눠 가졌어요`
      : ev.stake && ph === 'ended' && (t.winners.length !== 1 || !t.a.gold || !t.b.gold) ? '무승부이거나 한쪽에만 걸어서, 건 골드를 모두 돌려받아요'
      : ph === 'upcoming' ? '아직 시작 전이에요. 시작하면 점수가 쌓여요'
      : !tot ? '아직 아무도 점수를 모으지 못했어요'
      : !t.lead ? (ph === 'ended' ? '무승부! 두 편 모두 이겼어요' : '똑같아요! 팽팽해요')
      : ph === 'ended' ? `${t.lead.side.name} 편이 이겼어요!`
      : `${t.lead.side.name} 편이 ${nf(Math.abs(t.a.val - t.b.val))}점 앞서고 있어요`;
    const lead = tug ? '팽팽하게 겨루는 중…' : realLead;
    const leadEl = el('p', 'ev__lead', lead); card.appendChild(leadEl);
    if (!blind && tot > 0) barFight(bar, ba, bb, pa, tug, realLead, leadEl, ph === 'live');

    const act = el('div', 'evact');
    if (ph === 'ended') {
      if (my.claimable) {
        const amount = ev.stake ? my.payout : ev.reward;
        const b = el('button', 'btn btn--wide', `${ev.stake ? '정산 받기' : '보상 받기'} · 골드 ${nf(amount)}`); b.type = 'button';
        b.addEventListener('click', async () => {
          b.disabled = true;
          try { await G.claimEvent(ev.id, amount); toastMsg(ev.stake ? `정산 골드 ${nf(amount)}을 받았어요` : `이겼어요! 골드 ${nf(amount)}을 받았어요`); }
          catch (e) { toastMsg(e.user ? e.message : '받지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
          refreshEvent();
        });
        act.appendChild(b);
      } else if (ev.stake && my.side) act.appendChild(el('p', 'ev__state', my.claimed ? `정산을 받았어요 (골드 ${nf(my.payout)})` : '정산할 골드가 없어요'));
      else act.appendChild(el('p', 'ev__state', my.win && my.claimed ? '보상을 받았어요' : my.win ? '이겼어요!' : my.side ? (t.winners.length ? '아쉽게 졌어요' : '결과가 없어요') : '이번 이벤트에는 참가하지 않았어요'));
    } else if (my.side) {
      const mine = ev.sides.find((s) => s.id === my.side);
      act.appendChild(el('p', 'ev__state', `내 편: ${mine.name}${ev.stake ? ` · 건 골드 ${nf(my.stake)}` : ''}${ph === 'live' ? ` · 내 점수 ${nf(my.score)}점` : ''}`));
    } else {
      act.appendChild(el('p', 'ev__ask', ev.stake ? '어느 편이 이길까요? 골드를 걸고 한 번 고르면 바꿀 수 없어요' : '어느 편이 이길까요? 한 번 고르면 바꿀 수 없어요'));
      let amt = null;
      if (ev.stake) {
        const wrap = el('div', 'evstake');
        amt = document.createElement('input'); amt.type = 'number'; amt.className = 'field evstake__in'; amt.inputMode = 'numeric';
        amt.min = ev.stake.min; amt.max = ev.stake.max; amt.step = 1; amt.value = ev.stake.min; amt.setAttribute('aria-label', '걸 골드');
        wrap.appendChild(el('span', null, '걸 골드')); wrap.appendChild(amt);
        wrap.appendChild(el('small', null, `${nf(ev.stake.min)}~${nf(ev.stake.max)} · 보유 ${nf(G.gold)}`));
        act.appendChild(wrap);
        act.appendChild(el('p', 'ev__rule', '이기면 건 골드와 함께 진 편이 잃은 골드의 절반을 나눠 받고, 지면 건 골드의 절반을 돌려받아요. 현재 상황은 편을 고르고 골드를 건 뒤에 볼 수 있어요.'));
      }
      const row = el('div', 'evpick');
      ev.sides.forEach((s) => {
        const why = B.full(ev, list, s.id);   // 상대 편보다 2명 이상 많은 편은 잠가요
        const b = el('button', 'btn evpick__btn' + (why ? ' evpick__btn--full' : ''), why ? `${s.name} 편 · 인원 마감` : `${s.name} 편 들기`); b.type = 'button'; b.style.setProperty('--c', s.color);
        if (why) { b.disabled = true; b.title = why; row.appendChild(b); return; }
        b.addEventListener('click', async () => {
          const stake = amt ? Math.floor(Number(amt.value)) : 0;
          if (amt && !(stake >= ev.stake.min && stake <= ev.stake.max)) { toastMsg(`골드는 ${nf(ev.stake.min)}~${nf(ev.stake.max)} 사이로 걸 수 있어요.`); return; }
          if (!window.confirm(`${s.name} 편에 ${amt ? '골드 ' + nf(stake) + '을 걸고 ' : ''}정할까요?\n한 번 정하면 바꿀 수 없어요.`)) return;
          row.querySelectorAll('button').forEach((x) => { x.disabled = true; });
          try { const got = await B.join(ev, s.id, stake); toastMsg(got && got.length ? `앞 이벤트 보상 골드 ${got.reduce((n, e) => n + e.reward, 0).toLocaleString('ko-KR')}을 받고, ${s.name} 편이 됐어요!` : `${s.name} 편이 됐어요!`); }
          catch (e) { toastMsg(e.user ? e.message : '정하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
          refreshEvent();
        });
        row.appendChild(b);
      });
      act.appendChild(row);
    }
    card.appendChild(act);
    body.appendChild(card);

    // 이벤트 댓글 (점수 카드와 응원단 카드 사이, 블라인드여도 보여요)
    const ideaBox = el('div', 'card evideas'); ideaBox.id = 'evIdeas';
    body.appendChild(ideaBox); drawEvIdeas(ideaBox, ideaList, list);

    // 응원단: 편마다 누가 얼마나 모았는지 (골드 걸기는 끝난 뒤에 공개)
    if (blind) { body.appendChild(el('p', 'ev__rule evblind', (ev.stake ? '편별 점수와 응원단, 건 골드는 편을 고르고 골드를 건 뒤에 보여요.' : '편별 점수와 응원단은 편을 고른 뒤에 보여요.'))); return; }
    const teams = el('div', 'card evteams');
    teams.appendChild(el('h2', null, '응원단'));
    teams.appendChild(el('p', 'evteams__note', `★ 표시한 사람(편마다 ${t.k}명)의 점수가 편 점수에 들어가요`));
    const cols = el('div', 'evteams__cols');
    [t.a, t.b].forEach((x) => {
      const col = el('div', 'evteam'); col.style.setProperty('--c', x.side.color);
      col.appendChild(el('h3', null, x.side.name));
      if (!x.members.length) col.appendChild(el('p', 'evteam__none', '아직 없어요'));
      x.members.forEach((m) => {
        const r = el('div', 'evmem' + (m.user.uid === C.uid ? ' evmem--me' : '') + (m.counted ? ' evmem--top' : ''));
        { const st = el('i', 'evmem__star', m.counted ? '★' : ''); st.setAttribute('aria-hidden', 'true'); r.appendChild(st); }
        r.appendChild(avatarEl(m.user.avatar, m.user.nickname, m.user.frame, m.user.photo));
        // 이름 줄 + 그 아래 골드 줄 (반쪽 칸이 좁아도 이름이 보이게, 긴 이름은 … 로 줄여요)
        const who = el('span', 'evmem__who');
        const nm = el('span', 'evmem__name'); nm.appendChild(nameLine(m.user, 'pname--bare', true)); who.appendChild(nm);
        if (ev.stake) who.appendChild(el('small', 'evmem__gold', `골드 ${nf(m.gold)}`));
        r.appendChild(who); r.appendChild(el('b', null, nf(m.score)));
        col.appendChild(r);
      });
      cols.appendChild(col);
    });
    teams.appendChild(cols); body.appendChild(teams);
  }

  // 이벤트 댓글: 다음 대결 아이디어나 그냥 한마디 (입력 한 칸 + 정해진 높이 안에서 스크롤되는 한 줄 댓글, 최근 30개)
  function drawEvIdeas(box, ideaList, users) {
    box.textContent = '';
    const day = G.dayKey(), mineToday = ideaList ? ideaList.filter((i) => i.uid === C.uid && i.id.includes('_' + day + '_')).length : 0;
    const head = el('div', 'evideas__head');
    head.appendChild(el('h2', null, '댓글'));
    if (ideaList) head.appendChild(el('small', 'evideas__cnt', `오늘 ${mineToday} / ${B.ideaPerDay}`));
    box.appendChild(head);
    if (!ideaList) { box.appendChild(el('p', 'idea__none', '댓글을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요')); return; }
    const form = el('form', 'ideaform evideas__form'); form.noValidate = true;
    const inp = el('input', 'field'); inp.type = 'text'; inp.maxLength = B.ideaMax; inp.placeholder = '한마디나 다음 대결 아이디어'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', '댓글');
    const btn = el('button', 'btn', '남기기'); btn.type = 'submit';
    form.appendChild(inp); form.appendChild(btn); box.appendChild(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); btn.disabled = true;
      try { await B.addIdea(inp.value, day, ideaList); inp.value = ''; toastMsg('남겼어요!'); await refreshEvIdeas(); }
      catch (err) { toastMsg(err.user ? err.message : '올리지 못했어요.'); btn.disabled = false; }
    });
    const listEl = el('div', 'evideas__list');
    if (!ideaList.length) listEl.appendChild(el('p', 'idea__none', '아직 조용해요. 첫 댓글을 남겨 보세요!'));
    const admin = !!(window.AppAdmin && window.AppAdmin.isAdmin());
    ideaList.forEach((i) => {
      const u = (users || []).find((x) => x.uid === i.uid) || {};
      const row = el('div', 'evcmt' + (i.uid === C.uid ? ' evcmt--me' : ''));
      row.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
      const tx = el('p', 'evcmt__txt');
      const who = el('b', 'evcmt__who'); who.appendChild(nameLine(u, 'pname--bare', true)); tx.appendChild(who);
      tx.appendChild(el('span', null, i.text));
      tx.appendChild(el('small', 'evcmt__ago', ago(i.at)));
      row.appendChild(tx);
      if (i.uid === C.uid || admin) {
        const d = el('button', 'evcmt__del', '✕'); d.type = 'button'; d.setAttribute('aria-label', i.uid === C.uid ? '내 댓글 지우기' : '댓글 지우기(관리자)');
        d.addEventListener('click', async () => {
          if (!window.confirm(i.uid === C.uid ? '이 댓글을 지울까요?' : '관리자로 이 댓글을 지울까요?')) return;
          d.disabled = true;
          try { await C.removeEvIdea(i.id); } catch (e) { toastMsg('지우지 못했어요.'); }
          refreshEvIdeas();
        });
        row.appendChild(d);
      }
      listEl.appendChild(row);
    });
    box.appendChild(listEl);
  }
  async function refreshEvIdeas() {
    const box = $('evIdeas'); if (!box) return;
    const [ideaList, users] = await Promise.all([B.ideas().catch((e) => { console.warn('이벤트 아이디어 불러오기 실패', e); return null; }), C.loadAll()]);
    if ($('evIdeas') === box) drawEvIdeas(box, ideaList, users);
  }

  let evSeq = 0;
  async function refreshEvent() {
    const seq = ++evSeq, note = $('evNote'), body = $('evBody');
    const say = (m) => { body.textContent = ''; note.hidden = !m; note.textContent = m || ''; };
    if (!(A.enabled && C.enabled)) { say('로그인하면 이벤트에 참가할 수 있어요'); return; }
    if (!C.loaded) { say(C.failed ? '기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요' : '불러오는 중이에요'); return; }
    try {
      await B.load(true);
      if (seq !== evSeq || effective() !== 'event') return;
      const ev = B.current();
      if (!ev) { say('지금은 열린 이벤트가 없어요'); return; }
      await B.flush();   // 방금 얻은 점수까지 올린 뒤에 불러와요
      const [list, ideaList] = await Promise.all([C.loadAll(), B.ideas().catch((e) => { console.warn('이벤트 아이디어 불러오기 실패', e); return null; })]);
      if (seq !== evSeq || effective() !== 'event') return;
      note.hidden = true; drawEvent(ev, list, ideaList); refreshEventBtn(list);
    } catch (e) { console.warn('이벤트 불러오기 실패', e); if (seq === evSeq) say('이벤트를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요'); }
  }
  window.addEventListener('events:ready', () => { const n = effective(); if (n === 'home') refreshHomeRank(); if (n === 'modes') refreshModes(); if (n === 'profile' || n === 'board') refreshProfile(); });


  // ---------- 테마 투표 ----------
  const V = window.AppVote;
  // 진행 중인 투표가 있는데 아직 안 했으면 게임 모드 목록에 표시
  const voteInfo = { sub: '', tag: false };   // 게임 모드 목록의 '테마 투표' 줄에 쓸 값
  function refreshVoteTag(list) {
    const p = V.ready && A.enabled && C.enabled ? V.current() : null;
    voteInfo.sub = p ? p.title : '';
    voteInfo.tag = !!(p && list && V.phase(p) === 'live' && !V.mineOf(p, list, C.uid));
    if (effective() === 'modes') refreshModes();
  }

  function drawVote(poll, users, ideaList) {
    const body = $('voteBody'); body.textContent = '';
    if (poll) {
      const ph = V.phase(poll), t = V.tally(poll, users), my = V.mineOf(poll, users, C.uid);
      const card = el('div', 'card votecard');
      card.appendChild(el('h2', null, poll.title));
      const left = V.leftText(poll);
      card.appendChild(el('p', 'vote__meta', `${V.period(poll)}${left ? ' · ' + left : ''}${ph === 'live' ? ` · ${nf(t.total)}명 투표` : ''}`));
      if (ph === 'ended') card.appendChild(el('p', 'vote__lead', t.winners.length ? `뽑힌 테마: ${poll.options.filter((o) => t.winners.includes(o.id)).map((o) => o.name).join(', ')}` : '투표한 사람이 없어요'));
      if (ph === 'upcoming') card.appendChild(el('p', 'vote__lead', '아직 시작 전이에요'));
      t.rows.forEach((r) => {
        const o = r.option, win = ph === 'ended' && t.winners.includes(o.id), pct = t.total ? Math.round(r.votes / t.total * 100) : 0;
        const row = el('div', 'vopt' + (my === o.id ? ' vopt--me' : '') + (win ? ' vopt--win' : ''));
        if (o.image) { const i = document.createElement('img'); i.className = 'vopt__img'; i.src = o.image; i.alt = ''; i.draggable = false; i.addEventListener('error', () => i.remove()); row.appendChild(i); }
        const info = el('div', 'vopt__info');
        const nm = el('b', null, o.name); if (win) nm.appendChild(el('small', 'vopt__crown', '1위')); info.appendChild(nm);
        if (o.desc) info.appendChild(el('span', 'vopt__desc', o.desc));
        const bar = el('div', 'vbar'), fill = el('i'); fill.style.width = pct + '%'; bar.appendChild(fill); info.appendChild(bar);
        info.appendChild(el('small', 'vopt__n', `${nf(r.votes)}표 · ${pct}%`));
        row.appendChild(info);
        if (ph === 'live') {
          const b = el('button', 'btn btn--sub vopt__btn', my === o.id ? '내 선택' : my ? '바꾸기' : '투표'); b.type = 'button'; b.disabled = my === o.id;
          b.addEventListener('click', async () => {
            if (my && !window.confirm(`${o.name} 로 바꿔서 투표할까요?`)) return;
            b.disabled = true;
            try { await V.vote(poll, o.id); toastMsg(`${o.name} 에 투표했어요!`); } catch (e) { toastMsg(e.user ? e.message : '투표하지 못했어요.'); }
            refreshVote();
          });
          row.appendChild(b);
        }
        card.appendChild(row);
      });
      body.appendChild(card);
    }
    // 아이디어 게시판
    const day = G.dayKey(), mine = ideaList.filter((i) => i.uid === C.uid && i.id.includes('_' + day + '_')), box = el('div', 'card ideas');
    box.appendChild(el('h2', null, '이런 테마 어때요?'));
    box.appendChild(el('p', null, `다음에 만들었으면 하는 타일 테마를 적어 주세요 (하루 ${V.perDay}개까지). 좋은 아이디어는 투표로 올라가요.`));
    const form = el('form', 'ideaform'); form.noValidate = true;
    const inp = el('input', 'field'); inp.type = 'text'; inp.maxLength = V.ideaMax; inp.placeholder = '예) 귀여운 고양이 / 우주 / 한복'; inp.autocomplete = 'off';
    const btn = el('button', 'btn', '올리기'); btn.type = 'submit';
    form.appendChild(inp); form.appendChild(btn); box.appendChild(form);
    box.appendChild(el('p', 'idea__cnt', `오늘 ${mine.length} / ${V.perDay}`));
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); btn.disabled = true;
      try { await V.addIdea(inp.value, day, mine); inp.value = ''; toastMsg('올렸어요!'); } catch (err) { toastMsg(err.user ? err.message : '올리지 못했어요.'); }
      btn.disabled = false; refreshVote();
    });
    const listEl = el('div', 'ideas__list');
    if (!ideaList.length) listEl.appendChild(el('p', 'idea__none', '아직 아이디어가 없어요. 첫 번째로 올려 보세요!'));
    ideaList.forEach((i) => {
      const u = users.find((x) => x.uid === i.uid) || {};
      const row = el('div', 'idea' + (i.uid === C.uid ? ' idea--me' : ''));
      row.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
      const tx = el('div', 'idea__txt');
      const who = el('b', null); who.appendChild(nameLine(u, 'pname--bare', true)); who.appendChild(el('small', null, ago(i.at))); tx.appendChild(who);
      tx.appendChild(el('span', null, i.text)); row.appendChild(tx);
      if (i.uid === C.uid) {
        const d = el('button', 'idea__del', '삭제'); d.type = 'button'; d.setAttribute('aria-label', '내 아이디어 지우기');
        d.addEventListener('click', async () => { if (!window.confirm('이 아이디어를 지울까요?')) return; try { await C.removeIdea(i.id); } catch (e) { toastMsg('지우지 못했어요.'); } refreshVote(); });
        row.appendChild(d);
      }
      listEl.appendChild(row);
    });
    box.appendChild(listEl); body.appendChild(box);
  }

  let voteSeq = 0;
  async function refreshVote() {
    const seq = ++voteSeq, note = $('voteNote'), body = $('voteBody');
    const say = (m) => { body.textContent = ''; note.hidden = !m; note.textContent = m || ''; };
    if (!(A.enabled && C.enabled)) { say('로그인하면 투표하고 아이디어를 올릴 수 있어요'); return; }
    if (!C.loaded) { say(C.failed ? '기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요' : '불러오는 중이에요'); return; }
    try {
      await V.load(true);
      const [users, ideaList] = await Promise.all([C.loadAll(), V.ideas()]);
      if (seq !== voteSeq || effective() !== 'vote') return;
      note.hidden = true; drawVote(V.current(), users, ideaList); refreshVoteTag(users);
    } catch (e) { console.warn('투표 불러오기 실패', e); if (seq === voteSeq) say('불러오지 못했어요. 잠시 뒤에 다시 열어 주세요'); }
  }
  window.addEventListener('polls:ready', () => { if (effective() === 'home') refreshHomeRank(); });

  // ---------- 도감 (만든 타일 모으기) ----------
  let dexThemeId = null;   // 도감에서 보고 있는 테마 (지금 쓰는 테마가 기본)
  let dexCat = null, dexCatAuto = true;   // 도감 분류 칩 (처음엔 보고 있는 테마의 분류, 직접 고르면 그대로 유지)

  function refreshDex() {
    const th = T.byId(dexThemeId || T.dexTheme().id);
    const best = readSaved().bestTile || 0;
    const got = T.discovered(best, th);
    const chips = $('dexThemes');
    chips.textContent = '';
    if (dexCat === null || themeCat(th.id) !== dexCat && dexCatAuto) dexCat = themeCat(th.id);
    const cats = THEME_CATS.filter((c) => c !== '기본' && (c === '전체' || c === '귀멸' || T.list.some((t) => !t.plain && themeCat(t.id) === c)));   // 도감에는 그림 없는 기본 타일(기본 숫자·한자 숫자)이 없어요 (12귀월은 '귀멸')
    const catOf = (id) => (themeCat(id) === '기본' ? '귀멸' : themeCat(id));
    const row1 = document.createElement('div'); row1.className = 'chips dexcats';
    cats.forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (c === (dexCat === '기본' ? '귀멸' : dexCat) ? ' on' : ''); b.textContent = c;
      b.addEventListener('click', () => { dexCat = c; dexCatAuto = false; refreshDex(); });
      row1.appendChild(b);
    });
    // 분류(위 알약 칩)와 테마(아래 상자 안 그림 달린 칸)가 한눈에 다르게 보이도록: 테마는 고른 분류 이름이 붙은 상자 안에 넣어요
    const tray = document.createElement('div'); tray.className = 'dextray';
    const row2 = document.createElement('div'); row2.className = 'dexthemes';
    const curCat = dexCat === '기본' ? '귀멸' : dexCat;
    const items = T.list.filter((t) => !t.plain && (curCat === '전체' || catOf(t.id) === curCat));
    const head = document.createElement('div'); head.className = 'dextray__head';
    const hb = document.createElement('b'); hb.textContent = curCat === '전체' ? '모든 테마' : `${curCat} 테마`;
    const hn = document.createElement('span'); hn.textContent = `${items.length}개`;
    head.appendChild(hb); head.appendChild(hn); tray.appendChild(head);
    items.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'dexth' + (t.id === th.id ? ' on' : '') + (t.id === T.get().id ? ' cur' : '');
      const src = T.imgOf(t.values.includes(2048) ? 2048 : t.values[t.values.length - 1], t);
      if (src) { const i = document.createElement('img'); lazySrc(i, src); i.alt = ''; i.draggable = false; b.appendChild(i); }
      const nm = document.createElement('span'); nm.textContent = t.name; b.appendChild(nm);
      if (t.id === T.get().id) b.title = '지금 쓰는 타일';
      b.addEventListener('click', () => { dexThemeId = t.id; refreshDex(); });
      row2.appendChild(b);
    });
    tray.appendChild(row2);
    chips.appendChild(row1); chips.appendChild(tray);
    $('dexCount').textContent = `${got.length} / ${th.values.length}`;
    // 보고 있는 테마로 바로 바꾸기 (가진 테마면 버튼, 아니면 상점 안내)
    const use = $('dexUse'); use.textContent = '';
    if (th.id === T.get().id) {
      const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = '지금 쓰는 타일'; use.appendChild(tag);
    } else if (ownsTheme(th)) {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn dexuse__btn'; btn.textContent = `'${th.name}' 타일로 바꾸기`;
      btn.addEventListener('click', () => { useTileTheme(th.id, 'dex'); refreshDex(); });
      use.appendChild(btn);
    } else {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn--sub dexuse__btn'; btn.textContent = `상점에서 '${th.name}' 보기`;
      btn.addEventListener('click', () => { shopTab = 'theme'; themeFilter = '전체'; go('shop'); });
      use.appendChild(btn);
    }
    const grid = $('dexGrid'), canPhoto = A.enabled && !!A.user && C.enabled;
    grid.textContent = '';
    const cells = th.values.map((v) => ({ v, label: th.names[v] || '', img: T.imgOf(v, th), on: v <= best }));
    const bigFrom = th.values[th.values.length - 1] * 2;
    cells.push({ v: bigFrom + '+', label: th.bigName, img: T.imgOf(bigFrom, th), on: best >= bigFrom });
    cells.forEach((c) => {
      const f = document.createElement('figure');
      f.className = 'dex__cell' + (c.on ? '' : ' locked');
      const img = document.createElement('img');
      img.src = c.img; img.alt = ''; img.draggable = false;
      const cap = document.createElement('figcaption');
      const num = document.createElement('b'); num.textContent = c.v;
      cap.appendChild(num); cap.appendChild(document.createTextNode(c.on ? c.label : '???'));
      f.appendChild(img); f.appendChild(cap);
      // 해금한 타일을 누르면 그 그림을 프로필 사진으로 쓸 수 있어요 (로그인했을 때만)
      if (c.on && canPhoto) {
        f.classList.add('pickable'); f.tabIndex = 0; f.setAttribute('role', 'button'); f.setAttribute('aria-label', `${c.label || c.v} 타일을 프로필 사진으로`);
        const go = () => cropOpen(null, c.img);
        f.addEventListener('click', go);
        f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      }
      grid.appendChild(f);
    });
    $('dexNote').textContent = canPhoto ? '처음 만든 타일이 여기에 등록돼요. 해금한 타일을 누르면 프로필 사진으로 쓸 수 있어요.' : '처음 만든 타일이 여기에 등록돼요.';
  }

  // ---------- 상점 (미션 · 테마) ----------
  let shopTab = 'mission';
  const TABS = [{ id: 'mission', name: '미션' }, { id: 'deco', name: '꾸미기' }, { id: 'joker', name: '조커카드' }, { id: 'theme', name: '타일 테마' }];
  let decoTab = 'avatar';
  const DECO = [{ id: 'avatar', name: '사진' }, { id: 'set', name: '세트' }, { id: 'frame', name: '프레임' }, { id: 'title', name: '칭호' }, { id: 'bg', name: '배경' }, { id: 'name', name: '이름' }];

  function showMsg(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(showMsg.t); showMsg.t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // 연속 출석 카드 (하루에 한 판 이상 끝내면 출석)
  function renderStreak() {
    const st = G.streak();
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = '연속 출석'; card.appendChild(h);
    const big = document.createElement('p'); big.className = 'streak__n';
    big.textContent = st.n > 0 ? `${st.n}일째` : '아직 이어진 출석이 없어요';
    const sub = document.createElement('span'); sub.className = 'streak__sub'; sub.textContent = st.today ? '오늘 출석 완료' : '오늘 한 판을 끝내면 출석돼요';
    big.appendChild(sub); card.appendChild(big);
    Object.keys(st.rewards).map(Number).forEach((m) => {
      const state = m <= st.claimed ? 'claimed' : (st.n >= m && m === st.next ? 'ready' : 'doing');
      const row = document.createElement('div'); row.className = 'mission mission--' + state;
      const txt = document.createElement('div'); txt.className = 'mission__txt';
      const nm = document.createElement('b'); nm.textContent = `${m}일 연속`;
      const rw = document.createElement('span'); rw.className = 'gold gold--sm'; rw.textContent = '+' + st.rewards[m];
      txt.appendChild(nm); txt.appendChild(rw); row.appendChild(txt);
      if (state === 'ready') {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn mission__btn'; b.textContent = '받기';
        b.addEventListener('click', async () => {
          b.disabled = true;
          try { const got = await G.claimStreak(); showMsg(`골드 ${got}을 받았어요!`); }
          catch (err) { showMsg(err.user ? err.message : '받지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
          if (effective() === 'shop') refreshShop();
        });
        row.appendChild(b);
      } else {
        const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = state === 'claimed' ? '받음' : `${Math.max(0, m - st.n)}일 남음`;
        row.appendChild(tag);
      }
      card.appendChild(row);
    });
    const note = document.createElement('p'); note.className = 'dex__note'; note.textContent = '하루라도 건너뛰면 1일부터 다시 시작해요.';
    card.appendChild(note);
    return card;
  }

  function renderMissions() {
    const box = $('missionList');
    box.textContent = '';
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = '오늘 미션'; card.appendChild(h);
    G.missions().forEach((m) => {
      const row = document.createElement('div'); row.className = 'mission mission--' + m.state + ' mission--k-' + (m.kind || 'base');
      const txt = document.createElement('div'); txt.className = 'mission__txt';
      const nm = document.createElement('b'); nm.textContent = m.name;
      const rw = document.createElement('span'); rw.className = 'gold gold--sm'; rw.textContent = '+' + m.reward;
      txt.appendChild(nm); txt.appendChild(rw);
      if (m.hint && m.state === 'doing') { const hi = document.createElement('small'); hi.className = 'mission__hint'; hi.textContent = m.hint; txt.appendChild(hi); }
      row.appendChild(txt);
      if (m.state === 'ready') {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn mission__btn'; b.textContent = '받기';
        b.addEventListener('click', async () => {
          b.disabled = true;
          try { const got = await G.claim(m.id); showMsg(`골드 ${got}을 받았어요!`); }
          catch (err) { showMsg(err.user ? err.message : '받지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
          if (effective() === 'shop') refreshShop();
        });
        row.appendChild(b);
      } else if (m.state === 'doing' && m.go) {   // 하러 가기: 그 기능이 있는 화면으로 바로 가요
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--sub mission__btn mission__go'; b.textContent = '하러 가기';
        b.addEventListener('click', () => { if (m.go === 'shop:deco') { shopTab = 'deco'; refreshShop(); window.scrollTo(0, 0); } else go(m.go); });
        row.appendChild(b);
      } else {
        const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = m.state === 'claimed' ? '받음' : '진행 중';
        row.appendChild(tag);
      }
      card.appendChild(row);
    });
    const note = document.createElement('p'); note.className = 'dex__note'; note.textContent = '미션은 매일 오전 6시에 새로 바뀌어요. 친구와 하는 미션·놀거리 미션은 날마다 돌아가며 나오고, 이벤트나 토너먼트가 열려 있으면 보너스 미션이 붙어요.';
    card.appendChild(note);
    box.appendChild(card);
    box.appendChild(renderStreak());
  }

  async function buy(label, price, itemId, doneMsg) {
    if (!window.confirm(`${label} — ${price}골드에 살까요?`)) return;
    try { await G.spend(price, itemId); showMsg(`${label} 구매 완료! ${doneMsg || '프로필에서 고를 수 있어요.'}`); }
    catch (err) { showMsg(err.user ? err.message : '사지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
    if (effective() === 'shop') refreshShop();
  }
  function buyTag(own, price, onBuy) {
    const frag = document.createDocumentFragment();
    if (own) { const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = '보유'; frag.appendChild(tag); return frag; }
    const pr = document.createElement('span'); pr.className = 'gold gold--sm' + (G.gold < price ? ' gold--short' : ''); pr.textContent = price;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn buy__btn'; btn.textContent = '구매';
    btn.addEventListener('click', () => { btn.disabled = true; onBuy(); });
    frag.appendChild(pr); frag.appendChild(btn);
    return frag;
  }

  // ---------- 꾸미기 상점: 작은 칸 + 묶음(1차·2차…) 접기 + 눌러서 미리보기 ----------
  // 묶음: shopdata.js 는 나온 순서대로 쌓여 있어서, 묶음마다 '처음 들어온 물건'부터 그 묶음이에요.
  // 물건에 pack: 9 처럼 숫자가 적혀 있으면 그 숫자가 먼저예요. 새 묶음을 넣을 땐 여기에 첫 물건 id 를 한 줄 더하거나
  // 스크립트에서 pack 을 같이 적어 주세요 (안 적으면 바로 앞 묶음에 붙어요)
  const PACK_START = {
    frame: { 2: 'stitch', 3: 'gilded', 4: 'round', 5: 'film', 6: 'gem', 7: 'puff', 8: 'memorial' },
    bg: { 2: 'deep', 3: 'cloud', 4: 'polar', 5: 'blueprint', 6: 'latte', 7: 'plaid', 8: 'gukhwa' },
    fx: { 2: 'mint', 3: 'pink', 4: 'lavender', 5: 'retro3d', 6: 'cherry', 8: 'soul' }
  };
  const PACK_NAME = { 1: '1차 · 처음 나온 것', 8: '8차 · 개그', 9: '9차 · 겨울·연말', 10: '10차 · 해적 대모험', 11: '11차 · 음식', 12: '12차 · 웃긴 꾸미기', 13: '13차 · 몬스터 결투장', 14: '14차 · 새해 맞이', 15: '15차 · 추억의 문방구' };
  function packsOf(kind, all) {
    const start = {};
    Object.keys(PACK_START[kind] || {}).forEach((n) => { start[PACK_START[kind][n]] = +n; });
    const out = [];
    let cur = 1;
    all.forEach((x) => {
      cur = +x.pack || start[x.id] || cur;
      if (x.off || !x.price) return;
      let p = out.find((g) => g.n === cur);
      if (!p) { p = { n: cur, items: [] }; out.push(p); }
      p.items.push(x);
    });
    return out.sort((a, b) => b.n - a.n);   // 최신 묶음이 맨 위
  }
  // 펼침 상태는 이 기기에 기억해요. 한 번도 안 건드린 묶음은 '최신 묶음만 펼침'
  const PACK_KEY = 'game2048.shopPacks';
  const packOpen = (kind, n, newest) => { const v = lsGet(PACK_KEY, {})[kind + n]; return v === undefined ? n === newest : !!v; };
  const setPackOpen = (kind, n, v) => { const s = lsGet(PACK_KEY, {}); s[kind + n] = v; lsSet(PACK_KEY, s); };

  // 상점 칸 하나: 미리보기 + 이름 + 가격(또는 보유/장착 중). 누르면 내 카드에 입혀 본 창이 떠요
  function shopCell(kind, x, pv) {
    const k = TRY[kind], own = k.owns(x), on = k.on(x);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'buy buy--cell' + (own ? ' own' : '') + (on ? ' on' : '');
    b.dataset.try = kind + ':' + x.id;
    b.setAttribute('aria-label', `${x.name} 미리보기`);
    b.appendChild(pv);
    const nm = document.createElement('b'); nm.textContent = x.name; b.appendChild(nm);
    if (own) { const tag = document.createElement('em'); tag.className = 'tag' + (on ? ' tag--on' : ''); tag.textContent = on ? '장착 중' : '보유'; b.appendChild(tag); }
    else { const pr = document.createElement('span'); pr.className = 'gold gold--sm' + (G.gold < x.price ? ' gold--short' : ''); pr.textContent = x.price; b.appendChild(pr); }
    b.addEventListener('click', () => openTry(kind, x));
    return b;
  }

  function renderPackGrid(kind, title, all, preview, cols) {
    const box = $('decoShop');
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = title; card.appendChild(h);
    const tip = document.createElement('p'); tip.className = 'dex__note shop__tip'; tip.textContent = '누르면 내 카드에 입혀 본 모습을 크게 볼 수 있어요.'; card.appendChild(tip);
    const packs = packsOf(kind, all), newest = packs.length ? packs[0].n : 0;
    packs.forEach((p) => {
      const d = document.createElement('details'); d.className = 'pack'; d.open = packOpen(kind, p.n, newest);
      d.dataset.pack = p.n;
      const s = document.createElement('summary'); s.className = 'pack__head';
      const nm = document.createElement('b'); nm.textContent = PACK_NAME[p.n] || `${p.n}차`; s.appendChild(nm);
      if (p.n === newest && p.n > 1) { const nw = document.createElement('em'); nw.className = 'pack__new'; nw.textContent = '새로 나옴'; s.appendChild(nw); }
      const own = p.items.filter(TRY[kind].owns).length;
      const cnt = document.createElement('small'); cnt.textContent = own === p.items.length ? `${p.items.length}개 · 다 모음` : `${p.items.length}개 · 보유 ${own}`; s.appendChild(cnt);
      d.appendChild(s);
      d.addEventListener('toggle', () => setPackOpen(kind, p.n, d.open));
      const grid = document.createElement('div'); grid.className = 'buys buys--' + cols;
      p.items.forEach((x) => grid.appendChild(shopCell(kind, x, preview(x))));
      d.appendChild(grid);
      card.appendChild(d);
    });
    box.appendChild(card);
  }

  function renderFrames() {
    renderPackGrid('frame', '프레임', FRAMES, (f) => avatarEl(C.avatar, C.nickname, f.id, C.photo), 3);
  }

  // 배경·이름 꾸미기 미리보기 한 칸
  function bgPreview(bgId, fxId) {
    const d = document.createElement('div');
    d.className = 'bgpv' + (bgOf(bgId) ? ' bg-' + bgId : '');
    const n = document.createElement('span');
    n.className = fxOf(fxId) ? 'nm-' + fxId : '';
    n.textContent = C.nickname || '닉네임';
    d.appendChild(n);
    return d;
  }

  // 입혀 보기 창: 지금 내 카드에서 고른 물건 하나만 바꿔서 보여줘요
  const TRY = {
    avatar: { label: '사진', key: 'avatar:', owns: (x) => ownsAvatar(x), on: (x) => x.id === C.avatar && !C.photo, save: (id) => C.saveAvatar(id) },
    frame: { label: '프레임', key: 'frame:', owns: (x) => ownsFrame(x), on: (x) => x.id === C.frame, save: (id) => C.saveFrame(id) },
    bg: { label: '카드 배경', key: 'bg:', owns: (x) => ownsBg(x), on: (x) => x.id === C.bg, save: (id) => C.saveBg(id) },
    fx: { label: '이름 꾸미기', key: 'name:', owns: (x) => ownsFx(x), on: (x) => x.id === C.nameFx, save: (id) => C.saveNameFx(id) },
    title: { label: '칭호', key: 'title:', owns: (x) => ownsTitle(x), on: (x) => x.id === C.title, save: (id) => C.saveTitle(id) }
  };
  let tryCur = null;
  function openTry(kind, x) {
    tryCur = { kind, x };
    G.mission('try');   // 오늘 미션: 꾸미기 입혀 보기
    drawTry('');
    $('tryModal').classList.add('show');
    $('tryAct').hidden ? $('tryClose').focus() : $('tryAct').focus();
  }
  function closeTry() { $('tryModal').classList.remove('show'); tryCur = null; }
  function drawTry(msg) {
    if (!tryCur) return;
    if (tryCur.kind === 'set') { drawTrySet(msg); return; }
    const { kind, x } = tryCur, k = TRY[kind];
    const pick = (mine, it) => (kind === it ? x.id : mine);
    $('tryTitle').textContent = `${x.name} ${k.label}`;
    const av = $('tryAv'); av.textContent = '';
    av.appendChild(avatarEl(pick(C.avatar, 'avatar'), C.nickname, pick(C.frame, 'frame'), kind === 'avatar' ? '' : C.photo));
    const fx = pick(C.nameFx, 'fx'), bg = pick(C.bg, 'bg');
    $('tryName').textContent = C.nickname || '닉네임';
    $('tryName').className = 'me__name' + (fxOf(fx) ? ' nm-' + fx : '');
    const t = kind === 'title' ? x : titleOf(C.title);
    $('tryTtl').textContent = t ? t.name : ''; $('tryTtl').hidden = !t;
    $('tryBio').textContent = C.bio || ''; $('tryBio').hidden = !C.bio; BUB.paint($('tryBio'), G.ownedList());
    $('tryCard').className = 'card trycard__me' + bgCls(bg, G.ownedList()) + (window.AppEdges ? window.AppEdges.cls(G.ownedList()) : '');
    MYBG.put($('tryCard'), bg, G.ownedList()); if (SETS) SETS.decoUser($('tryCard'), { frame: pick(C.frame, 'frame'), bg, nameFx: fx });

    const own = k.owns(x), on = k.on(x), online = A.enabled && !!A.user && C.loaded;
    const act = $('tryAct'); act.hidden = false; act.disabled = false;
    let note = '';
    if (on) { act.textContent = '장착 중'; act.disabled = true; }
    else if (own) {
      if (online) { act.textContent = '장착하기'; if (kind === 'avatar' && C.photo) note = '장착하면 직접 올린 사진 대신 이 사진이 보여요.'; }
      else { act.hidden = true; note = '로그인하면 프로필에 달 수 있어요.'; }
    } else if (x.price) {
      act.textContent = `${x.price}골드로 사기`;
      if (G.gold < x.price) { act.disabled = true; note = `골드가 ${x.price - G.gold} 모자라요. (지금 ${G.gold}골드)`; }
    } else { act.hidden = true; note = x.how ? '얻는 법 · ' + x.how : '상점에서 살 수 없어요.'; }
    const n = $('tryNote'); n.textContent = msg || note; n.className = 'modal__note' + (msg ? ' trycard__ok' : '');
  }
  async function tryAct() {
    if (!tryCur) return;
    if (tryCur.kind === 'set') { trySetAct(); return; }
    const { kind, x } = tryCur, k = TRY[kind], act = $('tryAct');
    act.disabled = true;
    let msg = '';
    try {
      if (!k.owns(x)) { await G.spend(x.price, k.key + x.id); msg = A.enabled && A.user ? '샀어요! 장착하기를 누르면 프로필에 바로 달려요.' : '샀어요!'; }
      else { await k.save(x.id); msg = '장착했어요!'; }
    } catch (err) { msg = err && err.user ? err.message : '잘 안 됐어요. 잠시 뒤에 다시 눌러 주세요.'; }
    drawTry(msg);
    if (effective() === 'shop') refreshShop();
  }
  $('tryAct').addEventListener('click', tryAct);
  $('tryClose').addEventListener('click', closeTry);
  $('tryModal').addEventListener('click', (e) => { if (e.target === $('tryModal')) closeTry(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tryCur) closeTry(); });
  window.addEventListener('hashchange', () => { if (tryCur) closeTry(); });

  // ---------- 꾸미기 세트: 프레임 · 카드 배경 · 이름 꾸미기 한 벌 ----------
  // 세트 목록은 js/sets.js. 세트를 누르면 입혀 보기 창에서 셋을 한꺼번에 입혀 보고, 없는 것만 사거나 한 벌로 장착해요
  const SET_TRY = { frame: TRY.frame, bg: TRY.bg, fx: TRY.fx };
  const setParts = (s) => SETS.items(s).map((p) => Object.assign(p, { own: !!p.x && SET_TRY[p.kind].owns(p.x) }));
  const setWorn = (s) => C.frame === s.frame && C.bg === s.bg && C.nameFx === s.fx;
  // 세트 칸 미리보기: 내 사진 + 프레임, 배경 위에 이름 효과, 오른쪽 위 세트 문양
  function setPreview(s) {
    const d = document.createElement('div'); d.className = 'setpv bg-' + s.bg;
    d.appendChild(avatarEl(C.avatar, C.nickname, s.frame, C.photo));
    const n = document.createElement('span'); n.className = 'nm-' + s.fx; n.textContent = C.nickname || '닉네임'; d.appendChild(n);
    SETS.deco(d, s);
    return d;
  }
  function renderSets() {
    const box = $('decoShop');
    const card = document.createElement('div'); card.className = 'card';
    const list = SETS.list.filter((s) => !s.pyr || PYR_OPEN() || setParts(s).some((p) => p.own));   // 피라미드 세트는 공개 전엔 관리자·받은 사람만
    const done = list.filter((s) => setParts(s).every((p) => p.own)).length;
    const h = document.createElement('h2'); h.textContent = `꾸미기 세트 · 모음 ${done}/${list.length}`; card.appendChild(h);
    const tip = document.createElement('p'); tip.className = 'dex__note shop__tip';
    tip.textContent = '프레임 · 카드 배경 · 이름 꾸미기를 한 벌로 다 입으면 카드에 세트 문양이 붙고 세트 효과가 켜져요. 누르면 입혀 본 모습을 크게 볼 수 있어요.';
    card.appendChild(tip);
    const grid = document.createElement('div'); grid.className = 'buys buys--2 sets';
    list.forEach((s) => {
      const parts = setParts(s), own = parts.filter((p) => p.own).length, worn = setWorn(s);
      const left = parts.filter((p) => !p.own).reduce((a, p) => a + (p.x.price || 0), 0);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'buy buy--cell setcell' + (own === 3 ? ' own' : '') + (worn ? ' on' : '');
      b.dataset.try = 'set:' + s.id;
      b.setAttribute('aria-label', `${s.name} 세트 미리보기`);
      b.appendChild(setPreview(s));
      const nm = document.createElement('b'); nm.textContent = s.name; b.appendChild(nm);
      const cnt = document.createElement('small'); cnt.className = 'setcell__cnt';
      cnt.textContent = parts.map((p) => (p.own ? '●' : '○')).join('') + ` ${own}/3`; b.appendChild(cnt);
      if (own === 3) { const tag = document.createElement('em'); tag.className = 'tag' + (worn ? ' tag--on' : ''); tag.textContent = worn ? '입는 중' : '다 모음'; b.appendChild(tag); }
      else if (s.pyr) { const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = `피라미드 ${s.pyr}층`; b.appendChild(tag); }
      else { const pr = document.createElement('span'); pr.className = 'gold gold--sm' + (G.gold < left ? ' gold--short' : ''); pr.textContent = left; b.appendChild(pr); }
      b.addEventListener('click', () => openTry('set', s));
      grid.appendChild(b);
    });
    card.appendChild(grid);
    box.appendChild(card);
  }
  function drawTrySet(msg) {
    const s = tryCur.x, parts = setParts(s), missing = parts.filter((p) => !p.own);
    const cost = missing.reduce((a, p) => a + (p.x.price || 0), 0), worn = setWorn(s);
    $('tryTitle').textContent = `${s.name} 세트`;
    const av = $('tryAv'); av.textContent = '';
    av.appendChild(avatarEl(C.avatar, C.nickname, s.frame, C.photo));
    $('tryName').textContent = C.nickname || '닉네임';
    $('tryName').className = 'me__name nm-' + s.fx;
    const t = titleOf(C.title); $('tryTtl').textContent = t ? t.name : ''; $('tryTtl').hidden = !t;
    $('tryBio').textContent = C.bio || ''; $('tryBio').hidden = !C.bio; BUB.paint($('tryBio'), G.ownedList());
    $('tryCard').className = 'card trycard__me bg-' + s.bg + (window.AppEdges ? window.AppEdges.cls(G.ownedList()) : '');
    MYBG.put($('tryCard'), s.bg, []);
    SETS.deco($('tryCard'), s);
    const online = A.enabled && !!A.user && C.loaded;
    const act = $('tryAct'); act.hidden = false; act.disabled = false;
    let note = parts.map((p) => `${p.own ? '✔' : '·'} ${SET_TRY[p.kind].label} ${p.x.name}${p.own || s.pyr ? '' : ` ${p.x.price}골드`}`).join('\n') + `\n세트 효과 · ${s.fxName}`;
    if (worn) { act.textContent = '입는 중'; act.disabled = true; }
    else if (!missing.length) {
      if (online) act.textContent = '한 벌 입기';
      else { act.hidden = true; note += '\n로그인하면 프로필에 한 벌로 입을 수 있어요.'; }
    } else if (s.pyr) { act.hidden = true; note += `\n무한의 피라미드 ${s.pyr}층을 깨면 한 벌을 받아요.`; }
    else if (missing.some((p) => p.x.off || !p.x.price)) { act.hidden = true; note += '\n지금은 살 수 없는 물건이 들어 있어요.'; }
    else {
      act.textContent = missing.length === 3 ? `세트 사기 ${cost}골드` : `남은 ${missing.length}개 사기 ${cost}골드`;
      if (G.gold < cost) { act.disabled = true; note += `\n골드가 ${cost - G.gold} 모자라요. (지금 ${G.gold}골드)`; }
    }
    const n = $('tryNote'); n.textContent = msg || note; n.className = 'modal__note trycard__setnote' + (msg ? ' trycard__ok' : '');
  }
  async function trySetAct() {
    const s = tryCur.x, act = $('tryAct');
    act.disabled = true;
    let msg = '';
    try {
      const missing = setParts(s).filter((p) => !p.own);
      if (missing.length && s.pyr) throw Object.assign(new Error(`무한의 피라미드 ${s.pyr}층을 깨면 받아요.`), { user: true });
      if (missing.length) {
        await G.spendMany(missing.map((p) => ({ price: p.x.price, itemId: p.key + p.x.id })));
        msg = A.enabled && A.user ? '세트를 샀어요! 한 벌 입기를 누르면 프로필에 바로 입혀져요.' : '세트를 샀어요!';
      } else {
        await C.saveSet(s.frame, s.bg, s.fx);
        msg = `${s.name} 한 벌 완성! ${s.em}`;
      }
    } catch (err) { msg = err && err.user ? err.message : '잘 안 됐어요. 잠시 뒤에 다시 눌러 주세요.'; }
    drawTry(msg);
    if (effective() === 'shop') refreshShop();
  }

  function renderTitles() {
    const box = $('decoShop');
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = '칭호'; card.appendChild(h);
    let grp = null;
    const on = TITLES.filter((t) => !t.off && (!t.pyr || PYR_OPEN() || ownsTitle(t)));   // 피라미드 칭호는 공개 전엔 관리자·받은 사람만. 순서: 골드로 사는 칭호 → 업적 칭호 → 노력(판수) 칭호 → 후원자 칭호
    on.filter((t) => t.price).concat(on.filter((t) => !t.price && !t.sponsor && !t.plays && !t.rvw), on.filter((t) => t.plays).sort((a, b) => a.plays - b.plays), on.filter((t) => t.rvw).sort((a, b) => a.rvw - b.rvw), on.filter((t) => t.sponsor)).forEach((t) => {
      const goal = titleGoal(t), n = goal ? goal.n : 0;
      const g = t.group || '업적';
      if (g !== grp) { grp = g; const hh = document.createElement('h3'); hh.className = 'shop__group'; hh.textContent = g; card.appendChild(hh); }
      const own = ownsTitle(t);
      const row = document.createElement('div'); row.className = 'mission titlerow titlerow--try';
      row.addEventListener('click', (e) => { if (!e.target.closest('button')) openTry('title', t); });   // 줄을 누르면 내 카드에 달아 본 모습
      const txt = document.createElement('div'); txt.className = 'mission__txt';
      const nm = document.createElement('b'); nm.textContent = t.name; txt.appendChild(nm);
      if (!t.price) { const how = document.createElement('span'); how.className = 'dex__note'; how.textContent = '얻는 법 · ' + t.how + (t.plays && playEdge(t) ? ' · 진흙탕 테두리도 함께' : '') + (t.rvw && rvEdge(t) ? ` · ${rvEdge(t).name} 테두리도 함께` : ''); txt.appendChild(how); }
      if (goal && !own) {   // 판수·라이벌전 칭호: 지금 얼마나 채웠는지 막대로 보여줘요
        const bar = document.createElement('span'); bar.className = 'playbar';
        const fill = document.createElement('i'); fill.style.width = Math.min(100, Math.floor(n / goal.need * 100)) + '%'; bar.appendChild(fill);
        const cnt = document.createElement('small'); cnt.textContent = `${nf(Math.min(n, goal.need))} / ${nf(goal.need)}${goal.unit}`; bar.appendChild(cnt);
        txt.appendChild(bar);
      }
      row.appendChild(txt);
      if (goal && !own && n >= goal.need) {   // 판수·승수를 채웠으면 받기 (골드로는 못 사요)
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn mission__btn'; b.textContent = '받기';
        b.addEventListener('click', async () => {
          b.disabled = true;
          try {
            const got = t.rvw ? await G.claimRivalTitle(t.id) : await G.claimPlays(t.id);
            const ed = got.find((k) => /^ed:/.test(k)), en = ed && window.AppEdges ? (window.AppEdges.byId(ed.slice(3)) || {}).name : '';
            showMsg(`'${t.name}' 칭호를 받았어요!${en ? ` ${en} 테두리도 들어왔어요 (듀얼 상점에서 장착).` : ''} 프로필에서 달 수 있어요.`);
          } catch (err) { showMsg(err.user ? err.message : '받지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
          if (effective() === 'shop') refreshShop();
        });
        row.appendChild(b);
      } else if (t.price) row.appendChild(buyTag(own, t.price, () => buy(`${t.name} 칭호`, t.price, 'title:' + t.id)));
      else { const tag = document.createElement('em'); tag.className = 'tag' + (t.sponsor && !own ? ' tag--sponsor' : ''); tag.textContent = own ? '보유' : t.sponsor ? '후원하기' : t.pyr ? `피라미드 ${t.pyr}층` : goal ? `${nf(goal.need)}${goal.unit}` : '잠김'; row.appendChild(tag); }   // 후원자 칭호는 골드로 못 사요 (관리자가 선물로 보내요)
      card.appendChild(row);
    });
    box.appendChild(card);
  }

  // 조커카드 상점
  const JOKER_INFO = [
    { id: 'undo', name: '되돌리기', desc: '직전에 움직인 한 수를 되돌려요' },
    { id: 'erase', name: '지우기', desc: '고른 타일 하나를 없애요' },
    { id: 'shuffle', name: '섞기', desc: '보드 위 타일 위치를 무작위로 섞어요' },
    { id: 'upgrade', name: '올리기', desc: '고른 타일을 한 단계 올려요 (2는 4가 돼요)' }
  ];
  async function buyJokerCard(x) {
    const price = G.JOKER_PRICE[x.id];
    if (!window.confirm(`${x.name} 조커카드 1장 — ${price}골드에 살까요?`)) return;
    try { await G.buyJoker(x.id); showMsg(`${x.name} 조커카드를 샀어요!`); }
    catch (err) { showMsg(err.user ? err.message : '사지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
    if (effective() === 'shop') refreshShop();
  }
  function renderJokerShop() {
    const box = $('jokerShop');
    box.textContent = '';
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = '조커카드'; card.appendChild(h);
    const have = G.jokers();
    JOKER_INFO.forEach((x) => {
      const price = G.JOKER_PRICE[x.id];
      const row = document.createElement('div'); row.className = 'mission jkrow';
      const img = document.createElement('img'); img.src = `./images/jokers/${x.id}.webp`; img.alt = ''; img.draggable = false; img.className = 'jkrow__img';
      const txt = document.createElement('div'); txt.className = 'mission__txt';
      const nm = document.createElement('b'); nm.textContent = `${x.name} · 보유 ${have[x.id]}장`;
      const ds = document.createElement('span'); ds.className = 'dex__note'; ds.textContent = x.desc;
      txt.appendChild(nm); txt.appendChild(ds);
      const pr = document.createElement('span'); pr.className = 'gold gold--sm' + (G.gold < price ? ' gold--short' : ''); pr.textContent = price;
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn buy__btn'; btn.textContent = '구매';
      btn.addEventListener('click', () => { btn.disabled = true; buyJokerCard(x); });
      row.appendChild(img); row.appendChild(txt); row.appendChild(pr); row.appendChild(btn);
      card.appendChild(row);
    });
    const note = document.createElement('p'); note.className = 'dex__note';
    note.textContent = '조커카드는 일반 모드에서만 쓸 수 있고, 한 판에 3장까지예요. 쓴 판의 기록에는 (조커사용) 표시가 붙어요.';
    card.appendChild(note); box.appendChild(card);
  }

  function renderDeco() {
    const tabs = $('decoTabs');
    tabs.textContent = '';
    DECO.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (t.id === decoTab ? ' on' : ''); b.textContent = t.name;
      b.addEventListener('click', () => { decoTab = t.id; refreshShop(); });
      tabs.appendChild(b);
    });
    $('decoShop').textContent = '';
    if (decoTab === 'avatar') renderAvatars();
    else if (decoTab === 'frame') renderFrames();
    else if (decoTab === 'set') renderSets();
    else if (decoTab === 'bg') renderPackGrid('bg', '카드 배경', BGS, (x) => bgPreview(x.id, ''), 3);
    else if (decoTab === 'name') renderPackGrid('fx', '이름 꾸미기', NAMEFX, (x) => bgPreview('', x.id), 2);   // 이름 효과는 글씨가 보여야 해서 2칸
    else renderTitles();
  }

  function renderAvatars() {
    const box = $('decoShop');
    box.textContent = '';
    const card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = '프로필 사진'; card.appendChild(h);
    const tip = document.createElement('p'); tip.className = 'dex__note shop__tip'; tip.textContent = '누르면 내 카드에 입혀 본 모습을 크게 볼 수 있어요.'; card.appendChild(tip);
    const grid = document.createElement('div'); grid.className = 'buys buys--3';
    AVATARS.filter((a) => a.price && !a.off).forEach((a) => {
      const img = document.createElement('img'); lazySrc(img, avatarSrc(a.id)); img.alt = ''; img.draggable = false;
      grid.appendChild(shopCell('avatar', a, img));
    });
    card.appendChild(grid);
    box.appendChild(card);
  }

  // 테마 분류 (상점 테마 탭·프로필 타일 탭·도감의 칩)
  // 분류는 shopdata.js 한 곳에서 정해요: 테마마다 cat, 칩 순서는 SHOP.themeCats (관리 프로그램에서 고르거나 새로 적으면 바로 여기 반영).
  // themeCats 에 없는 분류가 테마에 적혀 있으면 뒤에 붙이고, '기본'(그림 없는 숫자 타일)은 늘 맨 끝이에요. 테마가 없는 칩은 안 보여요.
  const themeCat = (id) => T.byId(id).cat || '기타';
  const THEME_CATS = (() => {
    const out = [];
    ((window.SHOP && window.SHOP.themeCats) || []).concat(T.list.map((t) => t.cat || '기타')).forEach((c) => { if (c && !out.includes(c)) out.push(c); });
    const i = out.indexOf('기본'); if (i >= 0) { out.splice(i, 1); out.push('기본'); }
    return ['전체'].concat(out);
  })();
  let themeFilter = '전체';

  // 그림이 많은 목록용: 화면 가까이(300px) 왔을 때 받아요. 브라우저의 loading=lazy 는 몇 화면 아래까지 미리 받아서 상점을 열면 100장 넘게 받았어요
  // 받기 전에는 투명한 정사각형이 자리를 지키고, 한 번 받은 그림은 다음부터 바로 보여요
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', lazySeen = new Set();
  const lazyIO = window.IntersectionObserver ? new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const i = e.target; lazyIO.unobserve(i); lazySeen.add(i._src); i.src = i._src;
  }), { rootMargin: '300px 0px', scrollMargin: '300px 0px' }) : null;
  function lazySrc(img, src) {
    if (!lazyIO || lazySeen.has(src)) { img.src = src; return; }
    img._src = src; img.src = BLANK; lazyIO.observe(img);
  }

  function themePreview(t, vals, lazy) {
    const prev = document.createElement('div'); prev.className = 'theme-card__prev';
    vals.forEach((v) => {
      if (t.plain) {   // 그림이 없는 테마는 실제 게임과 같은 색깔 타일로 미리보기
        const n = document.createElement('div'); n.className = 'tile tilepv'; n.dataset.v = v;
        T.face(n.appendChild(document.createElement('span')), v, t);
        prev.appendChild(n);
      } else {
        const i = document.createElement('img'); if (lazy) lazySrc(i, T.imgOf(v, t)); else i.src = T.imgOf(v, t); i.alt = ''; i.draggable = false; prev.appendChild(i);
      }
    });
    return prev;
  }
  // 쓸 수 있는 테마: 무료이거나, 샀거나, 지금 쓰고 있는 테마 (가격이 새로 붙어도 쓰던 사람은 계속 써요)
  const ownsTheme = (t) => !t.price || G.owns('theme:' + t.id) || t.id === T.get().id;
  function useTheme(id) { const t = T.byId(id); if (!ownsTheme(t)) return; T.set(id); dexThemeId = null; refreshShop(); }

  function renderThemes() {
    const box = $('themeList');
    box.textContent = '';
    const cur = T.get();
    // 1) 지금 쓰는 테마는 맨 위에 크게
    const top = document.createElement('div'); top.className = 'card theme-card on';
    const head = document.createElement('div'); head.className = 'theme-card__head';
    const h = document.createElement('h2'); h.textContent = cur.name; head.appendChild(h);
    const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = '사용 중'; head.appendChild(tag);
    const desc = document.createElement('p'); desc.className = 'theme-card__desc'; desc.textContent = cur.desc;
    top.appendChild(head); top.appendChild(desc); top.appendChild(themePreview(cur, [2, 32, 512, 2048]));
    box.appendChild(top);
    // 3) 분류 칩
    const chips = document.createElement('div'); chips.className = 'chips themechips';
    THEME_CATS.filter((c) => c === '전체' || T.list.some((t) => !t.off && themeCat(t.id) === c)).forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (c === themeFilter ? ' on' : ''); b.textContent = c;
      b.addEventListener('click', () => { themeFilter = c; renderThemes(); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    // 2) 나머지는 두 줄 격자 (미리보기 2장)
    const grid = document.createElement('div'); grid.className = 'themegrid';
    T.list.filter((t) => t.id !== cur.id && !t.off && (themeFilter === '전체' || themeCat(t.id) === themeFilter)).forEach((t) => {
      const card = document.createElement('div'); card.className = 'card themecell';
      const nm = document.createElement('b'); nm.textContent = t.name;
      card.appendChild(themePreview(t, [2, 512], true)); card.appendChild(nm);
      if (ownsTheme(t)) {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn themecell__btn'; btn.textContent = '바꾸기';
        btn.addEventListener('click', () => useTheme(t.id));
        card.appendChild(btn);
      } else {
        const row = document.createElement('div'); row.className = 'themecell__buy';
        row.appendChild(buyTag(false, t.price, () => buy(`${t.name} 테마`, t.price, 'theme:' + t.id, '아래 목록에서 "바꾸기"를 누르면 써요.')));
        card.appendChild(row);
      }
      grid.appendChild(card);
    });
    if (!grid.children.length) { const e = document.createElement('p'); e.className = 'dex__note'; e.textContent = '이 분류에는 바꿀 수 있는 테마가 없어요.'; grid.appendChild(e); }
    box.appendChild(grid);
  }

  function refreshShop() {
    $('shopGold').textContent = G.gold;
    const tabs = $('shopTabs');
    tabs.textContent = '';
    TABS.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (t.id === shopTab ? ' on' : ''); b.textContent = t.name;
      b.addEventListener('click', () => { shopTab = t.id; refreshShop(); });
      tabs.appendChild(b);
    });
    $('missionList').hidden = shopTab !== 'mission';
    $('decoPane').hidden = shopTab !== 'deco';
    $('jokerShop').hidden = shopTab !== 'joker';
    $('themeList').hidden = shopTab !== 'theme';
    if (shopTab === 'mission') renderMissions(); else if (shopTab === 'deco') renderDeco(); else if (shopTab === 'joker') renderJokerShop(); else renderThemes();
  }

  // ---------- 프로필 사진 ----------
  // 직접 올린 사진(data URL)이 있으면 그걸 먼저 보여줘요. 형식을 확인해서 이상한 값은 무시해요
  const PHOTO_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
  // 모자이크 프레임(12차): 사진을 8×8 칸으로 줄였다가 칸이 보이게 키워서 진짜 모자이크처럼 보여요 (CSS만으로는 안 돼요)
  // 사진은 같은 주소(data URL·images/)라 캔버스가 막히지 않아요. 혹시 막히면 원래 사진 그대로 둬요
  function mosaicImg(img) {
    const go = () => {
      if (img.dataset.mz) return;
      img.dataset.mz = '1';
      try {
        const n = 8, c = document.createElement('canvas'); c.width = c.height = n;
        const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h);
        c.getContext('2d').drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, n, n);
        img.src = c.toDataURL(); img.classList.add('mosaic');
      } catch (e) { /* 그대로 둬요 */ }
    };
    if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
  }
  // 프레임 두께 맞추기: 프레임 무늬(테두리 6~11px)는 큰 사진(약 72px) 기준이라 38px 같은 중간 크기에선 사진을 거의 덮어요.
  // 그래서 사진이 64px 보다 작으면 72px 로 그린 뒤 zoom 으로 통째로 줄여, 어느 크기든 사진 대비 테두리 비율이 같게 보이게 해요.
  // FR_TINY 자리(대진표·관중석 등)는 app.css 의 '작은 사진' 규칙(대표 색 한 줄)이, 64px 이상은 원래 모양 그대로예요.
  const FR_BASE = 72, FR_TINY = '.tnt__p, .seat, .tnchat__row, .evmem, .edgemini';   // FR_TINY = app.css '작은 사진' 규칙과 같은 목록
  const frWatch = new Set();
  const frFit = typeof ResizeObserver === 'function' ? new ResizeObserver((ents) => {
    ents.forEach((e) => {
      const box = e.target, w = box.offsetWidth;   // 테두리까지 포함한 크기 (border-box 라 테두리가 두꺼울수록 사진이 작아져요)
      if (!w) { if (!box.isConnected) { frFit.unobserve(box); frWatch.delete(box); } return; }   // 아직 안 보이는 화면이면 보일 때 다시 와요
      frFit.unobserve(box); frWatch.delete(box);
      if (w >= 64 || w - box.clientWidth < 8 || box.style.zoom || box.closest(FR_TINY)) return;   // 테두리가 한쪽 4px 미만인 얇은 프레임(금·은 등)은 그대로
      const k = w / FR_BASE, fs = parseFloat(getComputedStyle(box).fontSize) || 16;
      box.style.width = box.style.height = FR_BASE + 'px';
      box.style.fontSize = (fs / k).toFixed(1) + 'px';
      box.style.zoom = k.toFixed(4);
    });
  }) : null;
  const frSweep = () => frWatch.forEach((b) => { if (!b.isConnected) { frFit.unobserve(b); frWatch.delete(b); } });

  function avatarEl(id, nickname, frame, photo) {
    const box = document.createElement('div');
    box.className = 'avatar' + (frameOf(frame) ? ' fr-' + frame : '');
    if (frameOf(frame) && frFit) { frFit.observe(box); frWatch.add(box); if (frWatch.size > 300) frSweep(); }
    const mz = frame === 'mosaic' && frameOf(frame);
    if (photo && (PHOTO_RE.test(photo) || /^images\/tn-[\w-]+\.(svg|png|webp)$/.test(photo))) {
      const img = document.createElement('img');
      img.src = photo; img.alt = ''; img.draggable = false;
      box.appendChild(img);
      if (mz) mosaicImg(img);
    } else if (knownAvatar(id)) {
      const img = document.createElement('img');
      img.src = avatarSrc(id); img.alt = ''; img.draggable = false;
      box.appendChild(img);
      if (mz) mosaicImg(img);
    } else {
      box.textContent = [...String(nickname || '?')][0];   // 사진을 안 골랐으면 닉네임 첫 글자
    }
    return box;
  }
  window.AppUI = Object.assign(window.AppUI || {}, { avatarEl, nameLine });   // 커피바(cafe.js)에서 친구 사진·이름을 그릴 때 써요

  // 프로필 사진 고르는 창: 분류 칩 + 이름 찾기 + 작은 칸 (사진이 많아도 한눈에)
  // 분류는 shopdata 의 avatars 항목에 group 을 적으면 그 이름으로, 없으면 "기본" / "상점에서 산 것" 으로 나뉘어요
  let avGroup = 'all', avQuery = '', avScrolled = false;
  const avGroupOf = (a) => a.group || (a.price ? '상점에서 산 것' : '기본');

  function renderAvatarPicker() {
    const pick = $('avatarPick');
    pick.textContent = '';
    const prev = $('photoPrev'); prev.textContent = '';
    prev.appendChild(avatarEl(C.avatar, C.nickname, C.frame, C.photo));
    $('photoClear').hidden = !C.photo;

    const owned = AVATARS.filter(ownsAvatar);
    const groups = [];
    owned.forEach((a) => { const g = avGroupOf(a); if (groups.indexOf(g) < 0) groups.push(g); });
    if (avGroup !== 'all' && groups.indexOf(avGroup) < 0) avGroup = 'all';

    const manyGroups = groups.length > 1, manyItems = owned.length >= 10;
    $('avatarBar').hidden = !(manyGroups || manyItems);
    const chips = $('avatarChips');
    chips.textContent = '';
    chips.hidden = !manyGroups;
    [['all', '전체', owned.length]].concat(groups.map((g) => [g, g, owned.filter((a) => avGroupOf(a) === g).length])).forEach(([id, name, n]) => {
      const c = document.createElement('button');
      c.type = 'button'; c.dataset.avgroup = id; c.className = 'chip' + (id === avGroup ? ' on' : '');
      c.setAttribute('role', 'tab'); c.setAttribute('aria-selected', id === avGroup ? 'true' : 'false');
      c.textContent = `${name} ${n}`;
      chips.appendChild(c);
    });
    const find = $('avatarFind');
    find.hidden = !manyItems;
    if (document.activeElement !== find) find.value = avQuery;

    const q = avQuery.trim().toLowerCase();
    const list = owned.filter((a) => (avGroup === 'all' || avGroupOf(a) === avGroup) && (!q || a.name.toLowerCase().indexOf(q) >= 0));
    list.forEach((a) => {
      const sel = a.id === C.avatar && !C.photo;   // 내 사진이 설정돼 있으면 상점 사진은 선택 표시를 빼요
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.avatar = a.id;
      b.className = sel ? 'on' : '';
      b.setAttribute('aria-label', a.name);
      b.setAttribute('aria-pressed', sel ? 'true' : 'false');
      const img = document.createElement('img');
      lazySrc(img, avatarSrc(a.id)); img.alt = ''; img.draggable = false;
      const label = document.createElement('span');
      label.textContent = a.name;
      b.appendChild(img); b.appendChild(label);
      pick.appendChild(b);
    });
    if (!list.length) { const e = document.createElement('p'); e.className = 'pickempty'; e.textContent = '찾는 사진이 없어요.'; pick.appendChild(e); }
    $('avatarCount').textContent = owned.length > list.length ? `${owned.length}장 중 ${list.length}장 보는 중` : `${owned.length}장`;
    if (!avScrolled) {   // 처음 열 때만 지금 쓰는 사진이 보이는 곳으로
      const on = pick.querySelector('button.on');
      if (on) { avScrolled = true; pick.scrollTop = Math.max(0, on.offsetTop - pick.offsetTop - 8); }
    }
  }

  document.addEventListener('click', (e) => {
    const c = e.target.closest && e.target.closest('#avatarChips .chip');
    if (!c) return;
    avGroup = c.dataset.avgroup; renderAvatarPicker(); $('avatarPick').scrollTop = 0;
  });
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'avatarFind') { avQuery = e.target.value; renderAvatarPicker(); }
  });

  function renderFramePicker() {
    const pick = $('framePick');
    pick.textContent = '';
    const none = document.createElement('button');
    none.type = 'button'; none.dataset.frame = ''; none.className = C.frame ? '' : 'on';
    none.setAttribute('aria-pressed', C.frame ? 'false' : 'true');
    none.appendChild(avatarEl(C.avatar, C.nickname, '', C.photo)); none.appendChild(document.createElement('span')).textContent = '없음';
    pick.appendChild(none);
    styleFilter('framePick', 'frame', FRAMES.filter(ownsFrame)).forEach((f) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.frame = f.id; b.className = f.id === C.frame ? 'on' : '';
      b.setAttribute('aria-pressed', f.id === C.frame ? 'true' : 'false');
      b.appendChild(avatarEl(C.avatar, C.nickname, f.id, C.photo)); b.appendChild(document.createElement('span')).textContent = f.name;
      pick.appendChild(b);
    });
  }

  function renderTitlePicker() {
    const pick = $('titlePick');
    pick.textContent = '';
    const opts = [{ id: '', name: '없음' }].concat(TITLES.filter(ownsTitle));
    opts.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.title = t.id; b.className = 'chip' + (t.id === C.title ? ' on' : '');
      b.setAttribute('aria-pressed', t.id === C.title ? 'true' : 'false'); b.textContent = t.name;
      pick.appendChild(b);
    });
  }

  // 프레임·카드 배경·이름 꾸미기 분류 (목록에 없는 새 물건은 '기타'. 관리 도구에서 물건에 group 을 적으면 그 이름으로 나뉘어요)
  const STYLE_GROUPS = {
    frame: { '기본': 'silver gold gilded steel round scroll royal ink stitch', '자연': 'sakura wave ice wisteria bamboo leaf vine aurora sunset moon', '불·번개': 'flame thunder ember blood sun spark', '네온·빛': 'neon starlight glass prism rainbow circuit glitch ghost', '귀여움': 'candy heart choco cane squish pixel' },
    bg: { '귀멸': 'check asanoha sakura butterfly water flame thunder infinity moon blood sun seigaiha hanji', '자연': 'dusk snow grove deep autumn cloud sunrise rain mist dune tidal firefly lava', '밤·우주': 'galaxy meteor polar crystal', '도시·무늬': 'neon lantern circuit synth berry bubble kraft' },
    fx: { '색': 'gold sakura water wisteria red mint orange silver pink sky lime lavender peach emerald coral lemon ice violet', '그라데이션': 'dusk candy ocean twilight boreal chrome duo', '불·번개': 'flame thunder ember', '움직임·특수': 'rainbow moon sun neon gilt holo glitchfx outline popfx twinkle' }
  };
  const styleGroupOf = (kind, x) => x.group || Object.keys(STYLE_GROUPS[kind]).find((g) => STYLE_GROUPS[kind][g].split(' ').includes(x.id)) || '기타';
  const styleSel = { frame: '전체', bg: '전체', fx: '전체' };
  const STYLE_MIN = 9;   // 이만큼 이상 가졌을 때만 분류 칩을 보여줘요
  // 칩 줄을 목록 위에 만들고, 지금 고른 분류에 맞는 물건만 돌려줘요
  function styleFilter(boxId, kind, owned) {
    const box = $(boxId);
    let bar = box.previousElementSibling && box.previousElementSibling.classList.contains('stylebar') ? box.previousElementSibling : null;
    if (!bar) { bar = document.createElement('div'); bar.className = 'stylebar chips'; box.parentNode.insertBefore(bar, box); }
    const groups = [];
    owned.forEach((x) => { const g = styleGroupOf(kind, x); if (!groups.includes(g)) groups.push(g); });
    const order = Object.keys(STYLE_GROUPS[kind]);
    groups.sort((x, y) => (order.indexOf(x) + 1 || 99) - (order.indexOf(y) + 1 || 99));
    if (!groups.includes(styleSel[kind])) styleSel[kind] = '전체';
    bar.textContent = '';
    bar.hidden = owned.length < STYLE_MIN;
    box.classList.toggle('stylepick--scroll', owned.length >= STYLE_MIN);
    ['전체'].concat(groups).forEach((g) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (g === styleSel[kind] ? ' on' : '');
      b.textContent = g === '전체' ? `전체 ${owned.length}` : `${g} ${owned.filter((x) => styleGroupOf(kind, x) === g).length}`;
      b.addEventListener('click', () => { styleSel[kind] = g; refreshProfile(); });
      bar.appendChild(b);
    });
    return styleSel[kind] === '전체' || bar.hidden ? owned : owned.filter((x) => styleGroupOf(kind, x) === styleSel[kind]);
  }

  function renderStylePicker(boxId, list, own, cur, attr, usesBg) {
    const pick = $(boxId);
    pick.textContent = '';
    const mk = (id, name) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset[attr] = id; b.className = id === cur ? 'on' : '';
      b.setAttribute('aria-pressed', id === cur ? 'true' : 'false');
      b.appendChild(bgPreview(usesBg ? id : '', usesBg ? '' : id));
      b.appendChild(document.createElement('span')).textContent = name;
      pick.appendChild(b);
    };
    mk('', '없음');
    styleFilter(boxId, usesBg ? 'bg' : 'fx', list.filter(own)).forEach((x) => mk(x.id, x.name));
  }

  function renderMe() {
    const av = $('meAvatar'); av.textContent = ''; av.appendChild(avatarEl(C.avatar, C.nickname, C.frame, C.photo));
    $('meName').textContent = C.nickname || '이름 없음';
    $('meName').className = 'me__name' + (fxOf(C.nameFx) ? ' nm-' + C.nameFx : '');
    $('meCard').className = 'card' + bgCls(C.bg, G.ownedList()) + (window.AppEdges ? window.AppEdges.cls(G.ownedList()) : '');
    MYBG.put($('meCard'), C.bg, G.ownedList()); if (SETS) SETS.decoUser($('meCard'), { frame: C.frame, bg: C.bg, nameFx: C.nameFx });
    const t = titleOf(C.title); $('meTitle').textContent = t ? t.name : ''; $('meTitle').hidden = !t;
    $('meBio').textContent = C.bio; $('meBio').hidden = !C.bio; BUB.paint($('meBio'), G.ownedList());
    renderMeRank(); renderMeEv(); renderMeDuel();
  }

  // 프로필 카드의 이벤트 전적 (참가한 적이 없으면 숨겨요)
  function renderMeEv() {
    const es = evStat(), box = $('meEv');
    box.hidden = !(es.w + es.l);
    box.textContent = `이벤트 ${es.w}승 ${es.l}패` + (es.streak >= 2 ? ` · ${es.streak}연승 중` : '');
  }

  // 프로필의 랭크 줄: 뱃지 + 다음 랭크까지 남은 점수
  function renderMeRank() {
    const box = $('meRank'); if (!box) return;
    const sc = readSaved().best || 0, r = rankOf(sc), next = RANKS.find((x) => x.min > sc);
    box.textContent = '';
    box.appendChild(rankBadge(sc));
    const info = document.createElement('span'); info.className = 'rkinfo';
    info.textContent = next ? `${next.name}까지 ${(next.min - sc).toLocaleString('ko-KR')}점` : '최고 랭크예요!';
    box.appendChild(info);
    const bar = document.createElement('div'); bar.className = 'rkprog';
    const fill = document.createElement('i');
    const lo = r ? r.min : 0;
    fill.style.width = (next ? Math.max(4, Math.min(100, Math.round((sc - lo) / (next.min - lo) * 100))) : 100) + '%';
    bar.appendChild(fill); box.appendChild(bar);
    // 랭크 모아보기: 누르면 모든 랭크 배지·기준 점수·시즌 보상을 펼쳐 보여요
    const more = document.createElement('button'); more.type = 'button'; more.className = 'rkmore';
    more.textContent = meRankOpen ? '랭크 모아보기 ▴' : '랭크 모아보기 ▾';
    more.setAttribute('aria-expanded', meRankOpen ? 'true' : 'false');
    more.addEventListener('click', () => { meRankOpen = !meRankOpen; renderMeRank(); });
    box.appendChild(more);
    const list = $('meRankAll'); if (!list) return;   // 모아보기는 카드 전체 폭으로 (프로필 사진 아래)
    list.textContent = ''; list.hidden = !meRankOpen;
    if (!meRankOpen) return;
    RANKS.slice().reverse().forEach((x) => {
      const row = document.createElement('div');
      row.className = 'rkall__row' + (r && r.id === x.id ? ' is-now' : '') + (sc >= x.min ? ' is-got' : '');
      const b = rankBadge(x.min); row.appendChild(b);
      const t = document.createElement('span'); t.className = 'rkall__min'; t.textContent = `${x.min.toLocaleString('ko-KR')}점부터`;
      const g = document.createElement('span'); g.className = 'rkall__gold'; g.textContent = `시즌 보상 ${x.reward.toLocaleString('ko-KR')}골드`;
      const tx = document.createElement('span'); tx.className = 'rkall__txt'; tx.append(t, g); row.appendChild(tx);
      const m = document.createElement('span'); m.className = 'rkall__mark';
      m.textContent = r && r.id === x.id ? '지금' : sc >= x.min ? '✓' : '';
      row.appendChild(m);
      list.appendChild(row);
    });
    const note = document.createElement('p'); note.className = 'rkall__note';
    note.textContent = '랭크는 이번 달 시즌 최고 점수로 정해지고, 시즌이 끝나면 마친 랭크의 골드를 받아요.';
    list.appendChild(note);
  }
  let meRankOpen = false;

  // ---------- 우리 기록 (닉네임·점수 목록) ----------
  function ago(ts) {
    try {
      const sec = Math.max(0, (Date.now() - ts.toDate().getTime()) / 1000);
      if (sec < 60) return '방금 전';
      if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
      if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
      return `${Math.floor(sec / 86400)}일 전`;
    } catch (e) { return ''; }
  }

  // 다른 사람 줄 밑의 응원 버튼 (누르면 한마디를 골라요, 하루에 한 사람에게 한 번)
  // inRoom: 친구 방 대문에서 쓸 때는 '방 구경' 버튼을 빼요
  function cheerRow(u, inRoom) {
    const row = document.createElement('div'); row.className = 'cheerrow' + (inRoom ? ' cheerrow--room' : '');
    if (!inRoom) {   // 친구 방(홈페이지) 구경
      const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'btn cheerrow__btn cheerrow__room';
      rb.textContent = `🏠 ${u.nickname || '친구'}님 방 구경`;
      rb.addEventListener('click', () => openRoom(u.uid));
      row.appendChild(rb);
    }
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn--sub cheerrow__btn';
    const opts = document.createElement('div'); opts.className = 'cheerrow__opts'; opts.hidden = true;
    const sent = () => { btn.textContent = '오늘 응원했어요'; btn.disabled = true; opts.hidden = true; };
    if (sentToday().includes(u.uid)) sent(); else btn.textContent = '응원 보내기';
    btn.addEventListener('click', () => { opts.hidden = !opts.hidden; });
    CHEER_MSGS.forEach((m) => {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.textContent = m;
      c.addEventListener('click', async () => {
        opts.hidden = true; btn.disabled = true;
        try { await C.sendCheer(u.uid, m, G.dayKey()); markSent(u.uid); sent(); showMsg('응원을 보냈어요!'); G.mission('cheer'); }
        catch (err) {
          if (/permission|insufficient|already/i.test(String(err && (err.code || err.message)))) { markSent(u.uid); sent(); showMsg('오늘은 이미 응원을 보냈어요.'); }
          else { btn.disabled = false; showMsg('보내지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
        }
      });
      opts.appendChild(c);
    });
    row.appendChild(btn); row.appendChild(opts);
    row.appendChild(duelAsk(u));
    if (window.AppRival && flagOn('rival')) row.appendChild(rivalAsk(u));
    return row;
  }

  // ---------- 친구 방(홈페이지) 1단계: 대문 + 기록 진열장(자동) + 꾸미기 옷장 ----------
  // - 모두 친구 문서(game2048_users)와 듀얼 기록에서 읽어요. 규칙 변경 없음
  // - 진열장 큰 칸 4개 = 최고 점수·최고 타일(고정) + 나머지 후보 중 자랑 점수(ROOM_PICKS 의 v)가 높은 2개, 남은 건 아래 작은 배지
  // - 누구 방인지는 sessionStorage 에 기억해서 새로고침해도 같은 방이 열려요 (없으면 내 방)
  const ROOM_KEY = 'game2048.roomUid';
  const roomUid = () => { try { return sessionStorage.getItem(ROOM_KEY) || C.uid; } catch (e) { return C.uid; } };
  function openRoom(uid) {
    try { sessionStorage.setItem(ROOM_KEY, uid || C.uid); } catch (e) { /* 저장 공간 없음 */ }
    if (current() === 'room') refreshRoom(); else go('room');
  }
  const nfmt = (n) => Number(n || 0).toLocaleString('ko-KR');
  const ownedOf = (u) => (Array.isArray(u.owned) ? u.owned : []);
  // 진열 후보: 없으면 null. v = 자랑 점수(클수록 큰 칸에), em = 아이콘, t = 제목, b = 큰 글씨, s = 작은 글씨, chip = 작은 배지 글
  const ROOM_PICKS = [
    (u) => { if (!PYR_OPEN()) return null; const n = G.pyramidTop(ownedOf(u)); if (!n) return null;
      const tre = ownedOf(u).filter((x) => /^pyr:/.test(String(x))).length;
      return { id: 'pyr', v: n * 2, em: '🔺', t: '무한의 피라미드', b: `${n}층`, s: `보물 ${tre}/5`, chip: `🔺 피라미드 ${n}층` }; },
    (u) => { if (!flagOn('duel') || !(D.ready && !D.failed)) return null; const st = D.stat(u.uid); if (!st.played) return null;
      return { id: 'duel', v: st.rank === 1 ? 90 : 40 + st.w * 2, em: '⚔', t: '듀얼', b: nfmt(st.r), s: `${st.w}승 ${st.l}패${st.d ? ' ' + st.d + '무' : ''} · ${st.rank}위`, chip: `⚔ 듀얼 ${st.w}승 ${st.l}패` }; },
    (u) => { if (!flagOn('rival')) return null; const r = G.rivalRecord(ownedOf(u)); if (!(r.w + r.l + r.d)) return null;
      return { id: 'rival', v: r.w ? 30 + r.w * 5 : 10, em: '🔥', t: '라이벌전', b: `${r.w}승`, s: `${r.l}패${r.d ? ' ' + r.d + '무' : ''}`, chip: `🔥 라이벌전 ${r.w}승 ${r.l}패` }; },
    (u) => { if (!flagOn('cafe') || !window.AppCafe || !G.cafeStampsOf) return null; const n = G.cafeStampsOf(ownedOf(u)), lv = window.AppCafe.level(n);
      const i = window.AppCafe.LEVELS.indexOf(lv); if (i < 1) return null;
      return { id: 'cafe', v: [0, 25, 45, 70, 95][i] || 25, em: lv.icon, t: '커피바', b: lv.name, s: `도장 ${n}개`, chip: `${lv.icon} 커피바 ${lv.name}` }; },
    (u) => { const es = B && B.stats ? B.stats(ownedOf(u)) : null; if (!es || !es.w) return null;
      return { id: 'ev', v: 30 + es.w * 4, em: '🎲', t: '배팅 이벤트', b: `${es.w}승`, s: `${es.l}패${es.best >= 2 ? ' · 최고 ' + es.best + '연승' : ''}`, chip: `🎲 이벤트 ${es.w}승 ${es.l}패` }; }
  ];
  function roomPlaque(p) {
    const box = el('div', 'roomplq roomplq--' + p.id);
    box.appendChild(el('small', '', p.t));
    if (p.node) box.appendChild(p.node); else if (p.em) box.appendChild(el('div', 'roomplq__em', p.em));
    if (p.b) box.appendChild(el('b', '', p.b));
    if (p.badge) box.appendChild(p.badge);
    if (p.s) box.appendChild(el('em', '', p.s));
    return box;
  }
  function renderRoomGate(u, mine) {
    const gate = $('roomGate'); gate.textContent = '';
    gate.className = 'card roomgate' + bgCls(u.bg, u.owned) + (window.AppEdges ? window.AppEdges.cls(u.owned, u.uid) : '');
    const av = el('div', 'roomgate__av'); av.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo)); gate.appendChild(av);
    gate.appendChild(nameLine(u, 'pname--room'));
    const t = titleOf(u.title); if (t) gate.appendChild(el('div', 'roomgate__title', t.name));
    if (u.bio) gate.appendChild(BUB.paint(el('div', 'roomgate__bio', u.bio), u.owned));
    const seen = u.updatedAt && !mine ? ago(u.updatedAt) : '';
    gate.appendChild(el('div', 'roomgate__meta', `플레이 ${nfmt(u.plays)}회${seen ? ' · 마지막 접속 ' + seen : ''}`));
    const set = SETS ? SETS.match(u.frame, u.bg, u.nameFx) : null;
    if (set) gate.appendChild(el('div', 'roomgate__set', `세트 ${set.em} ${set.name}`));
    if (mine) {
      const b = el('button', 'btn btn--sub btn--wide roomgate__edit', '✏ 프로필에서 꾸미기 바꾸기'); b.type = 'button';
      b.addEventListener('click', () => back());
      gate.appendChild(b);
      gate.appendChild(el('p', 'roomgate__hint', '친구들은 랭킹에서 내 줄을 눌러 이 방을 구경해요'));
    } else gate.appendChild(cheerRow(u, true));
    MYBG.put(gate, u.bg, u.owned); if (SETS) SETS.decoUser(gate, u);
    gate.hidden = false;
  }
  function renderRoomShelf(u) {
    const shelf = $('roomShelf'), tro = $('roomTro'); shelf.textContent = ''; tro.textContent = '';
    const best = SE.bestOf(u), big = [];
    big.push({ id: 'best', t: '시즌 최고 점수', b: best ? nfmt(best) : '-', badge: rankBadge(best), s: best && u.bestJk ? '조커 사용' : '' });
    const ttId = G.tileThemeOf ? G.tileThemeOf(ownedOf(u)) : '', tt = !ttId ? null : ttId === 'mon' && window.AppMonTile ? window.AppMonTile.ofFriend(ownedOf(u)) : T.byId(ttId), tv = tt || T.get();   // 친구가 쓰는 타일 테마 (아직 모르면 보는 사람 테마)
    big.push({ id: 'tile', t: '최고 타일', node: u.bestTile ? themePreview(tv, [u.bestTile]) : el('div', 'roomplq__em', '🧩'), s: !u.bestTile ? '아직 없어요' : tv.plain ? '' : String(u.bestTile) });
    const more = ROOM_PICKS.map((f) => { try { return f(u); } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b.v - a.v);
    more.slice(0, 2).forEach((p) => big.push(p));
    big.forEach((p) => shelf.appendChild(roomPlaque(p)));
    renderRoomTile(u, tt);
    const chips = more.slice(2).map((p) => p.chip);
    const past = SE.pastOf(u); if (past && past.s) chips.push(`📅 ${SE.monthNo(past.k)}월 시즌 ${nfmt(past.s)}`);
    chips.forEach((c) => tro.appendChild(el('span', '', c)));
    tro.hidden = !chips.length;
    $('roomShelfCard').hidden = false;
  }
  // 쓰는 타일: 친구가 지금 쓰는 타일 테마 이름 + 2·8·64·512·2048 미리보기 (계정 owned 'tt:<id>', gold.js tileThemeOf)
  function renderRoomTile(u, tt) {
    const box = $('roomTile'), mine = u.uid === C.uid; box.textContent = '';
    const head = el('div', 'roomtile__head');
    head.appendChild(el('small', '', mine ? '내가 쓰는 타일' : '쓰는 타일'));
    if (!tt) {
      head.appendChild(el('b', 'roomtile__none', '아직 몰라요'));
      box.appendChild(head);
      box.appendChild(el('p', 'roomtile__hint', '친구가 새 버전 앱을 한 번 열면 여기에 보여요'));
      return;
    }
    head.appendChild(el('b', '', tt.name));
    const cat = themeCat(tt.id); if (cat) head.appendChild(el('span', 'roomtile__cat', cat));
    box.appendChild(head);
    const pv = themePreview(tt, [2, 8, 64, 512, 2048]); pv.classList.add('roomtile__prev'); box.appendChild(pv);
    if (mine) return;
    if (tt.mon) {   // 내 몬스터 타일은 친구마다 배치가 달라요
      const b = el('button', 'btn btn--sub btn--wide roomtile__use', '나도 내 몬스터 타일 만들기'); b.type = 'button';
      b.addEventListener('click', () => window.AppMonTile.open()); box.appendChild(b); return;
    }
    if (tt.id === T.get().id) { box.appendChild(el('p', 'roomtile__same', '나랑 같은 타일을 쓰고 있어요')); return; }
    if (!ownsTheme(tt)) return;
    const b = el('button', 'btn btn--sub btn--wide roomtile__use', '나도 이 타일 쓰기'); b.type = 'button';
    b.addEventListener('click', () => { useTileTheme(tt.id); renderRoomShelf(u); });
    box.appendChild(b);
  }
  function renderRoomCloset(u) {
    const own = ownedOf(u), cnt = (pre, cur) => new Set(own.filter((x) => String(x).startsWith(pre)).map((x) => String(x).slice(pre.length)).concat(cur ? [cur] : [])).size;
    const rows = [['프레임', cnt('frame:', frameOf(u.frame) ? u.frame : '')], ['배경', cnt('bg:', bgOf(u.bg) ? u.bg : '')], ['이름 효과', cnt('name:', fxOf(u.nameFx) ? u.nameFx : '')],
      ['테두리', cnt('ed:', '')], ['칭호', cnt('title:', titleOf(u.title) ? u.title : '')],
      ['세트', SETS ? SETS.list.filter((s) => own.includes('frame:' + s.frame) && own.includes('bg:' + s.bg) && own.includes('name:' + s.fx)).length : 0]];
    const box = $('roomCloset'); box.textContent = '';
    rows.forEach(([k, n]) => { const d = el('div'); d.appendChild(el('b', '', String(n))); d.appendChild(document.createTextNode(k)); box.appendChild(d); });
    const tb = $('roomTtl'); tb.textContent = '';
    const ids = [...new Set((titleOf(u.title) ? [u.title] : []).concat(own.filter((x) => /^title:/.test(String(x))).map((x) => String(x).slice(6))))];
    const names = ids.map((id) => titleOf(id)).filter(Boolean).map((t) => t.name);
    names.slice(0, 8).forEach((n, i) => tb.appendChild(el('span', i === 0 && titleOf(u.title) ? 'on' : '', n)));
    if (names.length > 8) tb.appendChild(el('span', 'more', `외 ${names.length - 8}개`));
    tb.hidden = !names.length;
    $('roomClosetCard').hidden = false;
  }
  // 몬스터 방 (js/monster.js 2단계): 대문과 진열장 사이. 공개 전에는 관리자가 볼 때만 (MON_OPEN)
  function renderRoomMon(u, mine) {
    const box = $('roomMonCard'); box.textContent = '';
    if (!MON_OPEN()) return;
    const card = window.AppMonster.roomCard(u, mine, () => go('mon'));
    card.classList.remove('card'); box.appendChild(card);
    if (!MON_PUBLIC) box.appendChild(el('p', 'mroom__adm', '관리자 미리보기 · 친구들에게는 아직 안 보여요'));
    box.hidden = false;
  }
  let roomSeq = 0;
  async function refreshRoom() {
    const seq = ++roomSeq, msg = $('roomMsg');
    ['roomGate', 'roomMonCard', 'roomShelfCard', 'roomClosetCard'].forEach((id) => { $(id).hidden = true; });
    if (C.failed) { msg.textContent = '기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; return; }
    if (!C.loaded) { msg.textContent = '불러오는 중이에요...'; return; }
    msg.textContent = '';
    try {
      const list = await C.loadAll();
      try { await D.load(); } catch (e) { /* 듀얼을 못 읽어도 방은 보여요 */ }
      if (seq !== roomSeq || effective() !== 'room') return;
      const uid = roomUid(), u = list.find((x) => x.uid === uid) || list.find((x) => x.uid === C.uid);
      if (!u) { msg.textContent = '이 친구의 방을 찾지 못했어요.'; return; }
      const mine = u.uid === C.uid;
      $('roomTitle').textContent = mine ? '내 방' : `${u.nickname || '친구'}님의 방`;
      renderRoomGate(u, mine); renderRoomMon(u, mine); renderRoomShelf(u); renderRoomCloset(u);
    } catch (e) { if (seq === roomSeq) msg.textContent = '방을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.'; }
  }
  $('meRoomBtn').addEventListener('click', () => openRoom(C.uid));

  // 몬스터 광장 (js/monster.js plaza): 친구들의 함께하는 몬스터가 한곳에. 홈 메뉴 게임 시작 바로 아래 버튼
  let plazaSeq = 0;
  // 광장의 교환소 버튼 아래 줄 (받은 신청·교환 완료). 홈 버튼 줄은 monster.js homeLine
  function tradeBadge() { const b = window.AppTrade.badge(), t = $('plazaTradeBtn'); window.AppWorld.badge(t, b.hot ? (b.n ? `신청 ${b.n}` : '교환 완료!') : ''); }   // 섬 지도의 시장 골목
  window.addEventListener('trade:change', () => { tradeBadge(); if (effective() === 'home') refreshHome(); });
  $('plazaHomeBtn').addEventListener('click', () => openRoom(C.uid));
  async function refreshPlaza() {
    const seq = ++plazaSeq, msg = $('plazaMsg'), box = $('plazaBox'), nav = $('plazaNav');
    box.after(nav);   // 다시 그리기 전에 버튼 줄을 밖으로 빼 둬요 (그림 아래로 다시 넣어요)
    box.textContent = '';
    $('plazaDunBtn').hidden = !DUN_OPEN();   // 미로 탐험 (공개 전엔 관리자만)
    $('plazaArenaBtn').hidden = !ARENA_OPEN();   // 몬스터 결투장 (공개 전엔 관리자만)
    if (!MON_OPEN()) return;
    // 첫 알 무료·미션 보상처럼 몬스터 화면에서 할 일이 있으면 섬 지도의 알 둥지에 표시해요 (무엇인지는 들어가면 맨 위에 있어요)
    const hl = window.AppMonster && window.AppMonster.homeLine ? window.AppMonster.homeLine(true) : null, hot = !!(hl && hl.hot);
    window.AppWorld.badge($('plazaMonBtn'), hot ? '받을 것!' : '');
    tradeBadge(); window.AppTrade.peek();
    window.AppDispatch.badge($('plazaTripBtn'));
    if (ARENA_OPEN()) window.AppArena.loadRank();   // 게시판 '⚔️ 결투왕' 탭용 (불러오면 탭이 다시 그려져요)
    if (C.failed) { msg.textContent = '기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; return; }
    if (!C.loaded) { msg.textContent = '불러오는 중이에요...'; return; }
    msg.textContent = '';
    try {
      const wx = window.AppWorld.weather.load();   // 서울 날씨: 1.2초까지만 기다리고, 늦게 오면 광장을 한 번 다시 그려요
      const [list] = await Promise.all([C.loadAll(), Promise.race([wx, new Promise((r) => setTimeout(r, 1200))])]);
      if (seq !== plazaSeq || effective() !== 'plaza') return;
      box.appendChild(window.AppMonster.plaza(list, C.uid, openRoom, (u) => avatarEl(u.avatar, u.nickname, u.frame, u.photo)));
      const vp = box.querySelector('.mplaza-vp'); if (vp) vp.after(nav);   // 섬 지도는 광장 그림 바로 아래
      const k = (window.AppWorld.weather.now() || {}).k;
      wx.then(() => { if (seq === plazaSeq && effective() === 'plaza' && (window.AppWorld.weather.now() || {}).k !== k) window.AppMonster.plazaTown(); });
      if (!MON_PUBLIC) box.appendChild(el('p', 'mroom__adm', '관리자 미리보기 · 친구들에게는 아직 안 보여요'));
    } catch (e) { if (seq === plazaSeq) msg.textContent = '광장을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.'; }
  }

  // mode: 'best'(최고 점수) | 'week'(이번 주 누적 점수)
  function renderRank(list, box, compact, mode) {
    box = box || $('rankList');
    box.textContent = '';
    const week = mode === 'week', wk = week ? W.key() : '', chal = mode === 'ch', cd = chal ? window.AppChallenge.day() : '';
    const val = (u) => (week ? W.scoreOf(u, wk) : chal ? window.AppChallenge.scoreOf(u, cd) : SE.bestOf(u));
    list.sort((a, b) => val(b) - val(a)).forEach((u, i) => {
      const item = document.createElement('div');
      item.className = 'rank__item' + (u.uid === C.uid ? ' rank__item--me' : '') + bgCls(u.bg, u.owned) + (window.AppEdges ? window.AppEdges.cls(u.owned) : '');
      const left = document.createElement('div');
      left.className = 'rank__who';
      const king = i === 0 && val(u) > 0;
      if (king) {
        item.classList.add('rank__item--king');
        const fw = document.createElement('div'); fw.className = 'kingflames';
        for (let k = 0; k < 9; k++) fw.appendChild(document.createElement('i'));
        item.appendChild(fw);
        // 불타는 테두리 줄은 ::after 대신 따로 그려요. 카드 테두리(진정한 챔피언 왕관 등)도 ::after 를 써서, 같이 쓰면 테두리 장식이 불꽃 애니메이션을 따라 미끄러져 왔다 갔다 했어요
        const ring = document.createElement('i'); ring.className = 'kingring'; item.appendChild(ring);
        const glow = document.createElement('i'); glow.className = 'kingglow'; item.appendChild(glow);
      }
      left.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
      const txt = document.createElement('div');
      txt.className = 'rank__txt';
      const nm = document.createElement('div');
      nm.className = 'rank__name';
      const nmt = document.createElement('span');
      nmt.className = fxOf(u.nameFx) ? 'nm-' + u.nameFx : '';
      nmt.textContent = u.nickname || '이름 없음'; nm.appendChild(nmt);
      if (rankOf(SE.bestOf(u))) nm.appendChild(rankBadge(SE.bestOf(u)));
      if (u.uid === C.uid) { const t = document.createElement('small'); t.textContent = '나'; nm.appendChild(t); }
      if (king) { const t = document.createElement('small'); t.className = 'rank__king'; t.textContent = '패왕'; nm.appendChild(t); }
      if (u.uid !== C.uid && RV && flagOn('rival')) {   // 라이벌 표시: 내 라이벌 · 신청 옴 · 신청 보냄
        const tx = RV.partner === u.uid ? '라이벌' : RV.incoming.includes(u.uid) ? '신청 옴' : RV.outgoing === u.uid ? '신청 보냄' : '';
        if (tx) { const t = document.createElement('small'); t.className = 'rank__rv' + (tx === '라이벌' ? ' rank__rv--mutual' : ''); t.textContent = tx; nm.appendChild(t); }
      }
      if ((week || chal) && i === 0 && val(u) > 0) { const t = document.createElement('small'); t.className = 'rank__first'; t.textContent = '1등'; nm.appendChild(t); }
      const sub = document.createElement('span');
      sub.className = 'rank__sub';
      sub.textContent = `플레이 ${u.plays || 0}회${u.updatedAt ? ' · ' + ago(u.updatedAt) : ''}`;
      txt.appendChild(nm);
      const tt = titleOf(u.title);
      if (tt) { const e = document.createElement('span'); e.className = 'rank__title'; e.textContent = tt.name; txt.appendChild(e); }
      if (u.bio) { const e = document.createElement('span'); e.className = 'rank__bio'; e.textContent = u.bio; BUB.paint(e, u.owned); txt.appendChild(e); }
      const es = window.AppBetting && window.AppBetting.stats ? window.AppBetting.stats(u.owned || []) : null;
      if (es && es.w + es.l) { const e = document.createElement('span'); e.className = 'rank__ev'; e.textContent = `이벤트 ${es.w}승 ${es.l}패` + (es.streak >= 2 ? ` · ${es.streak}연승` : ''); txt.appendChild(e); }
      const ds = !compact && D.ready && !D.failed ? D.stat(u.uid) : null;
      if (ds && ds.played) { const e = document.createElement('span'); e.className = 'rank__ev rank__duel'; e.textContent = `듀얼 ${ds.r} · ${ds.w}승 ${ds.l}패`; txt.appendChild(e); }
      if (!compact) txt.appendChild(sub);
      left.appendChild(txt);
      const right = document.createElement('div');
      right.className = 'rank__score';
      const b = document.createElement('b'); b.textContent = val(u);
      right.appendChild(b); right.appendChild(document.createTextNode(week ? '이번 주' : chal ? (val(u) > 0 ? '오늘' : '아직 안 했어요') : `최고 타일 ${u.bestTile || '-'}`));
      if (!week && !chal && u.bestJk && SE.bestOf(u)) { const jm = document.createElement('small'); jm.className = 'jkmark'; jm.textContent = '조커 사용'; right.appendChild(jm); }
      item.appendChild(left); item.appendChild(right);
      MYBG.put(item, u.bg, u.owned); if (SETS) SETS.decoUser(item, u);
      box.appendChild(item);
      if (!compact && u.uid !== C.uid) {   // 응원·듀얼 신청은 평소엔 접어 두고, 친구 줄을 누르면 펼쳐져요
        const panel = cheerRow(u); panel.hidden = true;
        item.classList.add('rank__item--tap');
        item.addEventListener('click', () => {
          const open = panel.hidden;
          box.querySelectorAll('.cheerrow').forEach((p) => { p.hidden = true; });
          box.querySelectorAll('.rank__item--open').forEach((i) => i.classList.remove('rank__item--open'));
          panel.hidden = !open; item.classList.toggle('rank__item--open', open);
        });
        box.appendChild(panel);
      }
    });
  }

  let rankTab = 'best';
  function renderRankTabs() {
    const box = $('rankTabs');
    box.textContent = '';
    [{ id: 'best', name: '최고 점수' }, { id: 'week', name: '주간 순위' }, { id: 'ch', name: '오늘의 도전' }].forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (t.id === rankTab ? ' on' : ''); b.textContent = t.name;
      b.addEventListener('click', () => { rankTab = t.id; refreshRank(); });
      box.appendChild(b);
    });
  }

  async function refreshRank() {
    const msg = $('rankMsg');
    if (C.failed) { msg.textContent = '기록을 불러오지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'; return; }
    if (!C.loaded) { msg.textContent = '기록을 불러오는 중이에요...'; return; }
    renderRankTabs();
    const note = $('weekNote');
    try {
      if (rankTab === 'week') await W.flush();   // 방금 얻은 점수까지 올린 뒤에 불러와요
      const list = await C.loadAll();
      await D.load();   // 줄마다 듀얼 레이팅을 붙여요 (못 읽어도 순위는 그대로 보여요)
      renderRank(list, $('rankList'), false, rankTab);
      msg.textContent = '';
      note.hidden = rankTab === 'best';
      if (rankTab === 'ch') note.textContent = `하루 한 판, 모두 같은 시작 배치예요. 끝내면 ${window.AppChallenge.rewardDone}골드, 전날 1등은 다음 날 ${window.AppChallenge.rewardWin}골드를 받아요.`;
      if (rankTab === 'week') {
        const last = W.prevKey();
        const top = list.map((u) => ({ n: u.nickname || '이름 없음', s: W.scoreOf(u, last) })).sort((a, b) => b.s - a.s)[0];
        note.textContent = `매주 월요일 오전 6시에 새로 시작해요. 한 주 동안 일반·오늘의 도전·듀얼·토너먼트에서 모은 점수가 가장 높은 사람이 다음 주에 ${W.reward}골드를 받아요 (${W.minScore}점 이상).` +
          (top && top.s >= W.minScore ? ` 지난주 1등: ${top.n} (${top.s}점)` : '');
      }
    } catch (e) { msg.textContent = '기록을 불러오지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'; }
  }

  function refreshProfile() {
    const s = readSaved();
    $('seasonLine').textContent = `${SE.monthNo(SE.key())}월 시즌 · ${SE.leftText()}\n매달 1일 오전 6시에 점수와 랭크가 새로 시작해요`;
    $('boardSeason').textContent = `${SE.monthNo(SE.key())}월 시즌 · ${SE.leftText()}`;
    $('pfPastRow').hidden = !(s.pseason && s.pbest);
    if (s.pseason && s.pbest) {   // 점수는 크게 오른쪽에, 몇 월·랭크는 이름 아래 작은 글씨로
      $('pfPast').textContent = s.pbest.toLocaleString('ko-KR');
      $('pfPastNote').textContent = `${SE.monthNo(s.pseason)}월${rankOf(s.pbest) ? ' · ' + rankOf(s.pbest).name : ''}`;
    }
    $('pfBest').textContent = s.best || '-';
    if (s.best && s.bestJk) { const jm = document.createElement('small'); jm.className = 'jkmark'; jm.textContent = '(조커사용)'; $('pfBest').appendChild(jm); }
    $('pfTile').textContent = s.bestTile || '-';
    $('pfPlays').textContent = s.plays || '-';
    const online = A.enabled && !!A.user;
    if (online && C.loaded && effective() === 'profile') D.load();   // 프로필의 듀얼 레이팅
    $('nickCard').hidden = !online;
    $('avatarCard').hidden = !online;
    $('boardCard').hidden = !online;
    ['meCard', 'frameCard', 'titleCard', 'bioCard', 'bgCard', 'nameCard', 'tileCard', 'edgeCard'].forEach((id) => { $(id).hidden = !online; });
    $('rivalTab').hidden = !online;
    rvMenu();
    if (online) {
      renderMe(); renderFramePicker(); renderTitlePicker(); renderTilePicker(); renderEdgePicker();
      MYBG.entry($('myBg'), refreshProfile);
      renderStylePicker('bgPick', BGS, ownsBg, C.bg, 'bg', true); renderStylePicker('namePick', NAMEFX, ownsFx, C.nameFx, 'fx', false);
      if (document.activeElement !== $('bioInput')) $('bioInput').value = C.bio;
      BUB.render();
      renderAvatarPicker();
      if (document.activeElement !== $('nickInput')) $('nickInput').value = C.nickname;
      refreshRank();
    }
    $('guestCard').hidden = online;   // 로그인 없이 쓰는 중일 때만 안내 문구
    $('boardGuest').hidden = online;
    $('pfTabs').hidden = !online;
    applyPfTab();
  }

  // 프로필의 '타일' 탭: 가진 타일 테마를 작은 칸 격자로 보고, 누르면 바로 바꿔요 (사는 건 상점)
  // - 맨 위에 지금 쓰는 테마 한 줄, 그 아래 분류 칩 + 이름 찾기, 칸은 3열·높이 제한 스크롤
  let tileCat = '전체', tileQuery = '', tileScrolled = false;
  function useTileTheme(id, from) {
    const t = T.byId(id);
    if (!ownsTheme(t) || t.id === T.get().id) return;
    T.set(t.id);
    if (from === 'dex') dexThemeId = t.id; else dexThemeId = null;
    toastMsg(`타일 테마를 '${t.name}'(으)로 바꿨어요`);
  }
  function renderTilePicker() {
    const cur = T.get();
    $('tileMon').hidden = !MON_OPEN() || !window.AppMonTile;
    if (!$('tileMon').hidden) window.AppMonTile.entry($('tileMon'), () => refreshProfile());
    // 1) 지금 쓰는 테마
    const top = $('tileCur'); top.textContent = '';
    const info = document.createElement('div'); info.className = 'tilecur__info';
    const tag = document.createElement('em'); tag.className = 'tag'; tag.textContent = '사용 중';
    const nm = document.createElement('b'); nm.textContent = cur.name;
    info.appendChild(tag); info.appendChild(nm);
    top.appendChild(info); top.appendChild(themePreview(cur, [2, 32, 512, 2048]));
    // 2) 분류 칩 + 찾기
    const owned = T.list.filter((t) => !t.off && ownsTheme(t));
    const cats = THEME_CATS.filter((c) => c === '전체' || owned.some((t) => themeCat(t.id) === c));
    if (cats.indexOf(tileCat) < 0) tileCat = '전체';
    const chips = $('tileChips'); chips.textContent = '';
    chips.hidden = cats.length <= 2;
    cats.forEach((c) => {
      const n = c === '전체' ? owned.length : owned.filter((t) => themeCat(t.id) === c).length;
      const b = document.createElement('button'); b.type = 'button'; b.dataset.tilecat = c;
      b.className = 'chip' + (c === tileCat ? ' on' : ''); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', c === tileCat ? 'true' : 'false');
      b.textContent = `${c} ${n}`;
      chips.appendChild(b);
    });
    const find = $('tileFind');
    find.hidden = owned.length < 8;
    $('tileBar').hidden = chips.hidden && find.hidden;
    if (document.activeElement !== find) find.value = tileQuery;
    // 3) 작은 칸 격자 (미리보기 2장 + 이름), 누르면 바로 바꿈
    const q = tileQuery.trim().toLowerCase().replace(/\s+/g, '');
    const list = owned.filter((t) => (tileCat === '전체' || themeCat(t.id) === tileCat) && (!q || t.name.toLowerCase().replace(/\s+/g, '').indexOf(q) >= 0));
    const box = $('tilePick'); box.textContent = '';
    list.forEach((t) => {
      const on = t.id === cur.id;
      const b = document.createElement('button'); b.type = 'button'; b.dataset.tile = t.id;
      b.className = 'tilecell' + (on ? ' on' : '');
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', on ? `${t.name} (사용 중)` : `${t.name}로 바꾸기`);
      const pv = themePreview(t, [2, 512], true);
      const label = document.createElement('span'); label.textContent = t.name;
      b.appendChild(pv); b.appendChild(label);
      if (on) { const ck = document.createElement('i'); ck.className = 'tilecell__on'; ck.textContent = '사용 중'; b.appendChild(ck); }
      box.appendChild(b);
    });
    if (!list.length) { const e = document.createElement('p'); e.className = 'pickempty'; e.textContent = '찾는 테마가 없어요.'; box.appendChild(e); }
    $('tileCount').textContent = owned.length > list.length ? `${owned.length}개 중 ${list.length}개 보는 중` : `${owned.length}개`;
    if (!tileScrolled) {   // 처음 열 때만 지금 쓰는 테마가 보이는 곳으로
      const on = box.querySelector('.tilecell.on');
      if (on && box.offsetParent) { tileScrolled = true; box.scrollTop = Math.max(0, on.offsetTop - box.offsetTop - 8); }
    }
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest) return;
    const c = e.target.closest('#tileChips .chip');
    if (c) { tileCat = c.dataset.tilecat; renderTilePicker(); $('tilePick').scrollTop = 0; return; }
    const cell = e.target.closest('#tilePick .tilecell');
    if (cell && !cell.classList.contains('on')) {
      const keep = $('tilePick').scrollTop;
      useTileTheme(cell.dataset.tile, 'profile'); refreshProfile(); $('tilePick').scrollTop = keep;
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'tileFind') { tileQuery = e.target.value; renderTilePicker(); }
  });

  // 프로필의 '테두리' 탭: 가진 카드 테두리(듀얼 상점·특별 테두리)를 작은 칸으로 보고, 누르면 바로 장착해요 (사는 건 듀얼 상점)
  // - 맨 위에 지금 장착한 테두리를 낀 내 카드 한 줄, 아래 '없음' + 가진 테두리 3열. 주의: 클래스 이름에 'edge-' 를 넣으면 테두리 CSS 가 붙어요
  let edgeBusy = false;
  function renderEdgePicker() {
    const E = window.AppEdges, top = $('edgeCur'), box = $('edgePick');
    if (!E || !top || !box) return;
    const owned = G.ownedList(), eq = E.of(owned), cur = E.byId(eq);
    const mine = E.LIST.filter((x) => E.owns(owned, x.id));
    const card = (id, small) => {   // 내 카드 미리보기 (작은 칸은 사진만)
      const pv = el('span', (small ? 'edgemini' : 'edgeprev') + (id ? ' edge-' + id : ''));
      pv.appendChild(avatarEl(C.avatar, C.nickname, C.frame, C.photo));
      if (!small) { const nm = el('b', 'rank__name' + (fxOf(C.nameFx) ? ' nm-' + C.nameFx : ''), C.nickname || '내 프로필'); pv.appendChild(nm); }
      return pv;
    };
    // 1) 지금 장착
    top.textContent = '';
    const info = el('div', 'edgecur__info');
    info.appendChild(el('em', 'tag', cur ? '장착 중' : '장착 안 함'));
    info.appendChild(el('b', '', cur ? cur.name : '테두리 없음'));
    info.appendChild(el('small', '', cur ? cur.desc : mine.length ? '아래에서 고르면 바로 장착돼요' : '듀얼 상점에서 듀얼 포인트로 살 수 있어요'));
    top.appendChild(info); top.appendChild(card(eq, false));
    // 2) 없음 + 가진 테두리
    box.textContent = '';
    [{ id: '', name: '없음' }].concat(mine).forEach((x) => {
      const on = x.id === eq;
      const c = el('button', 'edgecell pfedgecell' + (on ? ' edgecell--pick' : '')); c.type = 'button'; c.dataset.edge = x.id;
      c.setAttribute('aria-pressed', on ? 'true' : 'false'); c.setAttribute('aria-label', on ? `${x.name} (장착 중)` : x.id ? `${x.name} 장착` : '테두리 빼기');
      c.appendChild(card(x.id, true));
      c.appendChild(el('b', 'edgecell__nm', x.name));
      c.appendChild(el('small', 'edgecell__tag' + (on ? ' pfedgecell__on' : ''), on ? '장착 중' : x.id && E.special(x) ? '특별' : ''));
      box.appendChild(c);
    });
    $('edgeCount').textContent = mine.length ? `${mine.length}개 가지고 있어요` : '아직 가진 테두리가 없어요';
  }
  document.addEventListener('click', async (e) => {
    if (!e.target.closest) return;
    if (e.target.closest('#edgeShopGo')) {   // 듀얼 상점을 펼친 채로 열어요
      const t = $('shopToggle'); if (t) { t.setAttribute('aria-expanded', 'true'); $('shopBody').hidden = false; }
      go('duel'); return;
    }
    const cell = e.target.closest('#edgePick .pfedgecell');
    if (!cell || cell.classList.contains('edgecell--pick') || edgeBusy) return;
    const id = cell.dataset.edge || '', E = window.AppEdges;
    edgeBusy = true; cell.disabled = true;
    try {
      await G.setEdge(id);
      toastMsg(id ? `카드 테두리를 '${E.byId(id).name}'(으)로 바꿨어요` : '카드 테두리를 뺐어요');
    } catch (err) { toastMsg((err && err.message) || '잠시 뒤에 다시 해 주세요.'); }
    edgeBusy = false;
    refreshProfile();
  });

  // 프로필 꾸미기 탭 (사진 / 프레임 / 칭호 / 타일 / 배경 / 테두리 / 이름 / 정보 / 라이벌). 카드의 hidden 은 로그인 여부로 따로 정해져요
  // pfTab 은 위 '라이벌' 부분에서 선언해요 (#rival 로 들어오면 'rival')
  function applyPfTab() {
    if (pfTab === 'rival' && !(RV && flagOn('rival'))) pfTab = 'avatar';   // 관리자가 라이벌을 껐으면 첫 탭으로
    document.querySelectorAll('#pfTabs .chip').forEach((b) => b.classList.toggle('on', b.dataset.tab === pfTab));
    document.querySelectorAll('.screen--profile .deco').forEach((c) => c.classList.toggle('on', c.dataset.tab === pfTab));
  }
  document.querySelectorAll('#pfTabs .chip').forEach((b) => b.addEventListener('click', () => { pfTab = b.dataset.tab; applyPfTab(); if (pfTab === 'tile') { tileScrolled = false; renderTilePicker(); } if (pfTab === 'edge') renderEdgePicker(); if (pfTab === 'rival') refreshRival(); }));

  // 게임 모드 목록 — 새 모드는 여기에 { id, name, sub(), tag(), start() } 한 덩어리만 추가하면 돼요
  // (start 에서 window.Game2048.setMode('모드 id') 를 부르고 go('game') 으로 게임 화면으로 가요. 모드 규칙은 game.js 의 setMode 쪽에 추가해요)
  const MODES = [
    {
      id: 'normal', name: '일반', cls: 'menu__btn--nm',
      sub: () => { const g = readSaved().game; return g && g.score > 0 ? `진행 중인 판 이어하기 · ${g.score}점` : '끝없이 이어서 즐겨요'; },
      tag: () => '',
      start: () => { window.Game2048.setMode('normal'); go('game'); }
    },
    {
      id: 'challenge', name: '오늘의 도전', cls: 'menu__btn--ch',
      sub: () => { const c = window.Game2048.challengeState(); return c.done ? `완료 · ${c.score}점` : c.started ? `진행 중 · ${c.score}점` : '하루 한 판 · 모두 같은 판'; },
      tag: () => (window.Game2048.challengeState().done ? '' : '도전 가능'),
      start: () => { window.Game2048.setMode('challenge'); go('game'); }
    },
    {
      id: 'pyramid', name: '무한의 피라미드', cls: 'menu__btn--pyr', show: () => PYR_OPEN(),   // 층을 깨며 올라가는 혼자 하는 도전 (js/pyramid.js). 공개 전에는 관리자만 보여요
      sub: () => { const p = window.AppPyramid.state(); return p.cur ? `${p.cur}층 진행 중 · 최고 ${p.top}층` : p.top ? `최고 ${p.top}층 · 다음은 ${Math.min(p.top + 1, p.total)}층` : '층을 깨며 꼭대기까지 올라가요'; },
      tag: () => (window.AppPyramid.state().top ? '' : 'NEW'),
      start: () => go('pyramid')
    },
    {
      id: 'duel', name: '듀얼', cls: 'menu__btn--duel', show: () => !!(A.enabled && A.user && C.enabled) && flagOn('duel'),
      sub: () => { const t = D.todo(), st = D.stat(C.uid); return t.total ? `받은 신청 ${t.incoming}건 · 도전할 대결 ${t.play}건` : st.played ? `레이팅 ${st.r} · ${st.w}승 ${st.l}패` : '친구와 같은 판으로 1:1 대결'; },
      tag: () => (D.todo().total || unseenDuels().length ? '할 일' : ''),
      start: () => go('duel')
    },
    {
      id: 'coop', name: '둘이서 한 판', cls: 'menu__btn--co', show: () => !!(A.enabled && A.user && C.enabled) && flagOn('coop'),   // 친구와 한 보드를 번갈아 둬요 (js/coop.js)
      sub: () => { const b = window.AppCoop.best; return b ? `${window.AppCoop.nameOf(window.AppCoop.mateOf(b))}님과 ${b.mt}까지 만듦` : '친구와 한 보드로 같이 2048 만들기'; },
      tag: () => { const t = window.AppCoop.todo(); return t.turn ? '내 차례' : t.invite ? '초대' : t.done ? '결과' : ''; },
      start: () => go('coop')
    },
    {
      id: 'spear', name: '창 던지기', cls: 'menu__btn--sp', show: () => !!(A.enabled && A.user && C.enabled) && flagOn('spear'),   // 내 몬스터로 마주 보고 창 던지기 (js/spear.js)
      sub: () => { const n = window.AppSpearLive.waiting(); return n ? `${n}님이 기다리고 있어요` : '내 몬스터로 친구와 실시간 1:1'; },
      tag: () => (window.AppSpearLive.waiting() ? '신청' : ''),
      start: () => go('spear')
    },
    {
      id: 'tourney', name: '토너먼트', cls: 'menu__btn--tn', show: () => !!(A.enabled && A.user && C.enabled) && flagOn('tourney'),
      sub: () => {
        const v = TN.failed ? null : TN.view();
        if (!v) return '6명이 올라가는 단판 승부 · 우승하면 한정 테두리';
        if (v.phase === 'reg') return `참가자 모집 중 ${(v.t.pl || []).length}/${TN.SIZE}`;
        if (v.phase === 'done') return '대회 끝 · 우승자 확인하기';
        const my = TN.myMatch();
        return my ? `내 경기: ${TN.LABEL[my.k]} · ${TN.leftText(my.r.dl - Date.now())}` : '대회 진행 중';
      },
      tag: () => {
        const v = TN.failed ? null : TN.view();
        if (!v) return '';
        if (v.phase === 'reg') return TN.mineIn(v.t) ? '' : '참가 모집';
        const my = v.phase === 'run' ? TN.myMatch() : null;
        return my && !my.started ? '내 경기' : '';
      },
      start: () => go('tourney')
    },
    {
      id: 'event', name: '배팅 이벤트', cls: 'menu__btn--ev', show: () => !!modeEvent(),
      sub: () => { const ev = modeEvent(); return ev ? `${ev.title} · ${B.period(ev)}` : ''; },
      tag: () => { const ev = modeEvent(); if (!ev) return ''; const ph = B.phase(ev); return ph === 'ended' ? (evClaimable ? '보상 받기' : '결과') : ph === 'live' ? '진행 중' : '곧 시작'; },
      start: () => go('event')
    },
    {
      id: 'pvote', name: '프로필 투표', show: () => false,   // 12/11 메뉴에서 숨김 (화면·코드는 남겨 둬서 다시 켜려면 원래 조건 !!(A.enabled && A.user && C.enabled) 로)
      sub: () => (PV.mine(G.ownedList(), G.dayKey()) ? '오늘 투표했어요 · 내일 아침 6시에 결과' : '가장 잘 꾸민 프로필에 한 표'),
      tag: () => (PV.mine(G.ownedList(), G.dayKey()) ? '' : '투표하세요'),
      start: () => go('pvote')
    },
    {
      id: 'tilevote', name: '테마 투표', cls: 'menu__btn--vt',
      sub: () => voteInfo.sub || '다음 타일 테마를 투표로 정해요',
      tag: () => (voteInfo.tag ? '투표하세요' : ''),
      start: () => go('vote')
    },
    {
      id: 'tips', name: '게임 잘하는 법', cls: 'menu__btn--tip',
      sub: () => `2048 꿀팁 ${window.AppTips.TIPS.length}가지`,
      tag: () => '',
      start: () => go('tips')
    }
  ];

  // ============ 프로필 투표 (매일 가장 잘 꾸민 프로필에 한 표) ============
  const PV = window.AppPVote;
  const pvCache = { t: 0, list: null };
  async function pvUsers(force) {
    if (!force && pvCache.list && Date.now() - pvCache.t < 60e3) return pvCache.list;   // 1분 안에는 다시 읽지 않아요
    pvCache.list = await C.loadAll(); pvCache.t = Date.now();
    return pvCache.list;
  }
  // 꾸몄는지 (프레임·배경·이름 효과·칭호·내 사진 중 하나라도 바꿨으면). 후보 순서를 정할 때만 써요
  const pvDecorated = (u) => !!(u.photo || fxOf(u.nameFx) || bgCls(u.bg, u.owned) || titleOf(u.title) || (frameOf(u.frame) && frameOf(u.frame).price));

  function pvCard(u, votes) {
    const item = document.createElement('div');
    item.className = 'rank__item' + bgCls(u.bg, u.owned) + (window.AppEdges ? window.AppEdges.cls(u.owned) : '');
    const left = document.createElement('div'); left.className = 'rank__who';
    left.appendChild(avatarEl(u.avatar, u.nickname, u.frame, u.photo));
    const txt = document.createElement('div'); txt.className = 'rank__txt';
    const nm = document.createElement('div'); nm.className = 'rank__name';
    const nmt = document.createElement('span'); nmt.className = fxOf(u.nameFx) ? 'nm-' + u.nameFx : ''; nmt.textContent = u.nickname || '이름 없음'; nm.appendChild(nmt);
    if (rankOf(SE.bestOf(u))) nm.appendChild(rankBadge(SE.bestOf(u)));
    txt.appendChild(nm);
    const tt = titleOf(u.title);
    if (tt) { const e = document.createElement('span'); e.className = 'rank__title'; e.textContent = tt.name; txt.appendChild(e); }
    if (u.bio) { const e = document.createElement('span'); e.className = 'rank__bio'; e.textContent = u.bio; BUB.paint(e, u.owned); txt.appendChild(e); }
    left.appendChild(txt); item.appendChild(left);
    if (votes != null) { const r = document.createElement('div'); r.className = 'rank__score'; const b = document.createElement('b'); b.textContent = votes; r.appendChild(b); r.appendChild(document.createTextNode('표')); item.appendChild(r); }
    MYBG.put(item, u.bg, u.owned); if (SETS) SETS.decoUser(item, u);
    return item;
  }

  async function refreshPVote() {
    const body = $('pvBody'), note = $('pvNote');
    body.textContent = '';
    if (!(A.enabled && A.user && C.enabled)) { note.textContent = '로그인하면 투표할 수 있어요.'; return; }
    note.textContent = `가장 잘 꾸민 프로필에 하루 한 표! 내일 아침 6시에 결과가 나와요. 1등은 골드 ${PV.GOLD} + '베스트 프로필' 칭호를 받아요. 마감 전에는 다른 사람으로 바꿀 수 있어요.`;
    const loading = document.createElement('p'); loading.className = 'foot'; loading.textContent = '불러오는 중…'; body.appendChild(loading);
    let users;
    try { users = await pvUsers(); } catch (e) { loading.textContent = '불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.'; return; }
    if (current() !== 'pvote') return;
    body.textContent = '';
    const today = G.dayKey(), byUid = new Map(users.map((u) => [u.uid, u]));

    // 지난 결과 (어제)와 보상
    const yday = PV.shift(today, -1), yw = PV.winners(users, yday);
    const res = document.createElement('div'); res.className = 'card pvres';
    const rh = document.createElement('h2'); rh.textContent = '어제의 베스트 프로필'; res.appendChild(rh);
    if (yw.uids.length) {
      yw.uids.forEach((id) => { const u = byUid.get(id); if (u) res.appendChild(pvCard(u, yw.count)); });
    } else {
      const p = document.createElement('p'); p.className = 'foot'; p.textContent = yw.total ? '표가 모자라서 1등이 없었어요.' : '어제는 투표가 없었어요.'; res.appendChild(p);
    }
    const claim = PV.claimable(users, C.uid, G.ownedList(), today);
    if (claim) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn';
      b.textContent = `베스트 프로필 보상 · 골드 ${PV.GOLD} 받기`;
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { await G.claimBest(claim, PV.GOLD); toastMsg(`베스트 프로필! 골드 ${PV.GOLD}을 받았어요`); refreshPVote(); }
        catch (e) { b.disabled = false; showMsg(e && e.user ? e.message : '받지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
      });
      res.appendChild(b);
    }
    body.appendChild(res);

    // 오늘 후보: 나만 빼고 모두예요. 아직 안 꾸민 사람(새로 들어온 친구)도 보이고, 꾸민 사람이 앞에 와요
    const cand = users.filter((u) => u.uid !== C.uid && u.nickname)
      .map((u, i) => ({ u, i, d: pvDecorated(u) ? 0 : 1 })).sort((a, b) => a.d - b.d || a.i - b.i).map((x) => x.u);
    const mineId = PV.mine(G.ownedList(), today);
    const h = document.createElement('h2'); h.className = 'pvhead'; h.textContent = '오늘의 후보'; body.appendChild(h);
    if (!cand.length) { const p = document.createElement('p'); p.className = 'foot'; p.textContent = '아직 투표할 친구가 없어요.'; body.appendChild(p); return; }
    cand.forEach((u) => {
      body.appendChild(pvCard(u, null));
      const row = document.createElement('div'); row.className = 'cheerrow';
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn btn--sub cheerrow__btn';
      const picked = mineId === u.uid;
      btn.textContent = picked ? '✓ 내가 고른 프로필' : (mineId ? '이 프로필로 바꾸기' : '이 프로필에 투표');
      btn.disabled = picked;
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try { await G.castProfileVote(today, u.uid, PV.keepDays(today)); pvCache.list = null; showMsg(`${u.nickname || '이름 없음'}님에게 투표했어요!`); refreshPVote(); }
        catch (e) { btn.disabled = false; showMsg(e && e.user ? e.message : '투표하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
      });
      row.appendChild(btn); body.appendChild(row);
    });
  }

  // 일반 버튼 아래: 어떤 화면으로 둘지 고르기 (규칙·기록은 똑같고 화면만 달라요. game.js setSkin)
  function skinPick() {
    const w = document.createElement('div'); w.className = 'skinpick'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', '일반 화면 고르기');
    [['now', '지금 화면'], ['classic', '처음의 2048']].forEach(([id, name]) => {
      const on = window.Game2048.skin === id, b = document.createElement('button');
      b.type = 'button'; b.className = `skinpick__b skinpick__b--${id}` + (on ? ' on' : ''); b.setAttribute('aria-pressed', String(on));
      const i = document.createElement('i'), t = document.createElement('span'); t.textContent = name;
      b.append(i, t);
      b.addEventListener('click', () => { window.Game2048.setSkin(id); refreshModes(); });
      w.appendChild(b);
    });
    return w;
  }

  function refreshModes() {
    const box = $('modeList');
    box.textContent = '';
    MODES.filter((m) => !m.show || m.show()).forEach((m, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'menu__btn' + (i === 0 ? ' menu__btn--main' : '') + (m.cls ? ' ' + m.cls : '');
      const sp = document.createElement('span'); sp.textContent = m.name;
      const sub = document.createElement('small'); sub.className = 'menu__sub'; sub.textContent = m.sub();
      sp.appendChild(sub); b.appendChild(sp);
      const t = m.tag();
      if (t) { const e = document.createElement('em'); e.className = 'tag tag--alert'; e.textContent = t; b.appendChild(e); }
      b.addEventListener('click', m.start);
      box.appendChild(b);
      if (m.id === 'normal') box.appendChild(skinPick());
    });
  }

  // 게임 잘하는 법: 꿀팁을 한 장씩 넘겨 봐요 (카드마다 작은 보드가 움직여요)
  let tipIdx = 0, tipStop = null;
  function showTip(i) {
    const TP = window.AppTips.TIPS;
    tipIdx = (i + TP.length) % TP.length;
    const t = TP[tipIdx];
    if (tipStop) { tipStop(); tipStop = null; }
    $('tipStep').textContent = `꿀팁 ${tipIdx + 1} / ${TP.length}`;
    $('tipTitle').textContent = t.title;
    $('tipDesc').textContent = t.desc;
    $('tipCap').textContent = '';
    $('tipBoard').hidden = !!t.jokers;
    const jk = $('tipJokers'); jk.hidden = !t.jokers; jk.textContent = '';
    if (t.jokers) {
      JOKER_INFO.forEach((x, n) => {
        const d = document.createElement('div'); d.className = 'tipjk'; d.style.animationDelay = `${n * 120}ms`;
        const im = document.createElement('img'); im.src = `./images/jokers/${x.id}.webp`; im.alt = ''; im.draggable = false;
        const b = document.createElement('b'); b.textContent = x.name;
        const sm = document.createElement('small'); sm.textContent = x.desc;
        d.appendChild(im); d.appendChild(b); d.appendChild(sm); jk.appendChild(d);
      });
    } else {
      $('tipBoard').textContent = '';
      const inner = document.createElement('div'); inner.className = 'board__inner'; $('tipBoard').appendChild(inner);
      tipStop = window.AppTips.play(inner, t.frames, $('tipCap'));
    }
    const dots = $('tipDots'); dots.textContent = '';
    TP.forEach((_, n) => { const d = document.createElement('i'); if (n === tipIdx) d.className = 'on'; dots.appendChild(d); });
    const card = $('tipCard'); card.classList.remove('tipcard--in'); void card.offsetWidth; card.classList.add('tipcard--in');
  }
  $('tipPrev').addEventListener('click', () => showTip(tipIdx - 1));
  $('tipNext').addEventListener('click', () => showTip(tipIdx + 1));
  (function () {
    let x0 = null;
    const card = $('tipCard');
    card.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    card.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) showTip(tipIdx + (dx < 0 ? 1 : -1)); }, { passive: true });
  })();

  // 알림 카드 (설정): 켜기/끄기와 종류별 스위치
  const PUSH_NOTE = {
    'ios-install': '아이폰은 사파리에서 "홈 화면에 추가"를 한 뒤, 홈 화면에 생긴 앱에서 열어야 알림을 켤 수 있어요. 하는 법은 홈 > 앱 설치에 그림으로 있어요.',
    unsupported: '이 브라우저는 알림을 지원하지 않아요. 크롬이나 삼성 인터넷, 사파리(홈 화면 앱)에서 열어 주세요.',
    denied: '알림이 막혀 있어요. 아래 순서대로 풀면 다시 켤 수 있어요.',
    off: '듀얼 신청이 오거나 결과가 났을 때, 토너먼트가 열리거나 내 차례가 됐을 때, 업데이트 소식이 있을 때, 그리고 저녁에 한 판 하라고 알려 줘요.',
    on: '알림이 켜져 있어요. 이 기기에서만 적용돼요.'
  };
  function drawPush() {
    const P = window.AppPush, card = $('pushCard'); if (!P || !card) return;
    const st = P.state();
    card.hidden = st === 'hidden';
    if (st === 'hidden') return;
    $('pushNote').textContent = PUSH_NOTE[st] || '';
    $('pushBtn').hidden = st === 'ios-install' || st === 'unsupported' || st === 'denied';
    $('pushHow').hidden = st !== 'ios-install';   // 아이폰 사파리면 앱 설치 안내로
    $('pushBtn').disabled = false;
    const N = window.AppNag;
    $('pushFix').hidden = st !== 'denied' || !N;
    if (st === 'denied' && N) $('pushFix').innerHTML = N.howHtml();
    $('pushBtn').textContent = st === 'on' ? '알림 끄기' : N && N.giftLeft() ? `알림 켜고 ${N.GIFT_GOLD}골드 받기` : '알림 켜기';
    $('pushBtn').classList.toggle('btn--sub', st === 'on');
    $('pushOpts').hidden = st !== 'on';
    if (st === 'on') P.prefs().then((p) => { $('optPushDuel').checked = p.duel; $('optPushDaily').checked = p.daily; $('optPushTn').checked = p.tn; $('optPushAn').checked = p.an; $('optPushTr').checked = p.tr; $('optPushRd').checked = p.rd; $('optPushRv').checked = p.rv; });
    $('optPushRvRow').hidden = !flagOn('rival');
  }
  $('pushBtn').addEventListener('click', async () => {
    const P = window.AppPush, N = window.AppNag; if (!P) return;
    const on = P.state() === 'on';
    $('pushBtn').disabled = true;
    try {
      if (on) { await P.disable(); if (N) N.turnedOff(); showMsg('알림을 껐어요.'); }
      else if (N) showMsg(await N.turnOn());
      else { await P.enable(); showMsg('알림을 켰어요!'); }
    } catch (e) { showMsg(e && e.message ? e.message : '알림을 바꾸지 못했어요.'); }
    drawPush();
  });
  [['optPushDuel', 'duel'], ['optPushTn', 'tn'], ['optPushRv', 'rv'], ['optPushTr', 'tr'], ['optPushRd', 'rd'], ['optPushAn', 'an'], ['optPushDaily', 'daily']].forEach(([id, k]) => {
    $(id).addEventListener('change', () => { window.AppPush.setPref(k, $(id).checked).catch(() => { showMsg('저장하지 못했어요.'); drawPush(); }); });
  });

  function refreshSettings() {
    drawPush();
    const online = A.enabled && !!A.user;
    $('stAccount').textContent = online ? `로그인: ${A.user.email}` : '로그인 없이 이 기기에서만 쓰는 중이에요.';
    $('logoutBtn').hidden = !online;
    $('adminCard').hidden = !(window.AppAdmin && window.AppAdmin.isAdmin());
  }

  function render() {
    if (current() === 'rival' && flagOn('rival')) pfTab = 'rival';   // 예전 #rival 링크·라이벌 알림 → 프로필 라이벌 탭
    const name = effective();
    if (name !== 'boot' && name !== current()) history.replaceState({}, '', '#' + name);
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.dataset.screen === (name === 'dungeon2' ? 'dungeon' : name)));
    window.scrollTo(0, 0);
    document.documentElement.classList.toggle('lock-scroll', name === 'game' || name === 'pyrplay' || name === 'coopplay');   // 피라미드 층 판도 게임 화면과 같아요   // 게임 중에는 페이지가 스크롤되지 않게 잠가요 (game.css)
    if (name === 'home') refreshHome();
    if (name === 'modes') { if (A.enabled && A.user && C.loaded) TN.listen(); refreshModes(); if (A.enabled && A.user) D.load().then(() => { if (effective() === 'modes') refreshModes(); }); }
    if (name !== 'game') { const lv = window.Game2048.leaveDuel(); if (lv) (isTn(lv.id) ? TN : D).finish(lv.id, lv.score).then((ok) => showMsg(ok ? '지금까지의 점수로 마쳤어요.' : '점수를 아직 못 올렸어요. 듀얼 화면에서 다시 올려요.')); }   // 듀얼 도중에 나가면 그 점수로 끝나요
    if (name === 'duel') refreshDuel();
    if (name !== 'duel') { if (rtOpen && (!starting || name === 'login')) closeLobby(); if (RT) RT.watch([]); }   // 실시간 듀얼 대기실은 듀얼 화면에서만
    if (name === 'tourney') refreshTourney();
    if (name === 'tips') showTip(0); else if (tipStop) { tipStop(); tipStop = null; }
    if (name === 'profile' || name === 'board') refreshProfile();
    if (name === 'profile' && pfTab === 'rival') refreshRival();
    if (name === 'room') refreshRoom();
    if (name === 'plaza') refreshPlaza();
    if (name === 'dispatch') window.AppDispatch.open();
    if (name === 'dungeon' || name === 'dungeon2') window.AppDungeon.open({ go, part: name === 'dungeon2' ? 2 : 1 });
    if (name === 'roulette') window.AppRoulette.open({ go, toast: toastMsg, title: () => C.title, saveTitle: (id) => C.saveTitle(id) });
    if (name === 'nybell') window.AppBell.open({ go, toast: toastMsg, title: () => C.title, saveTitle: (id) => C.saveTitle(id) });
    if (name === 'trade') window.AppTrade.open({ avatar: (u) => avatarEl(u.avatar, u.nickname, u.frame, u.photo) });
    if (name === 'coop' || name === 'coopplay') window.AppCoop.open(name, { go, avatar: (u) => avatarEl(u.avatar, u.nickname, u.frame, u.photo) });
    if (name === 'spear') window.AppSpear.open({ go, back, toast: toastMsg, avatar: (u) => avatarEl(u.avatar, u.nickname, u.frame, u.photo) });
    if (name === 'arena') { $('arAdm').hidden = ARENA_PUBLIC || !(window.AppAdmin && window.AppAdmin.isAdmin()); window.AppArena.open({ avatar: (u) => avatarEl(u.avatar, u.nickname, u.frame, u.photo) }); }
    if (name === 'settings') refreshSettings();
    if (name === 'admin') window.AppAdmin.open();
    if (name === 'dex') { dexThemeId = null; dexCat = null; dexCatAuto = true; refreshDex(); }
    if (name === 'shop') refreshShop();
    if (name === 'event') refreshEvent();
    if (name === 'vote') refreshVote();
    if (name === 'pvote') refreshPVote();
    if (name === 'login') $('loginErr').textContent = '';
    window.dispatchEvent(new CustomEvent('screenchange', { detail: name }));   // 화면에 맞는 BGM 으로 바꿀 때 쓰여요
  }

  function go(name) {
    if (name === current()) return;
    history.pushState({ app: 1 }, '', '#' + name);
    render();
  }

  function back() {
    const du = current() === 'game' ? window.Game2048.duel : null;
    if (du) { history.replaceState(history.state, '', du.tn ? '#tourney' : '#duel'); render(); return; }   // 듀얼·토너먼트 판은 어디를 거쳐 왔든 그 화면으로 (결과를 거기서 봐요)
    if (history.state && history.state.app) { leaveOk = true; history.back(); }   // 앱 안에서 온 경우: 이전 화면으로 (버튼으로 나가는 건 막지 않아요)
    else { history.replaceState({}, '', '#home'); render(); }           // 바로 열린 경우: 홈으로
  }

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { go(g.dataset.go); return; }
    if (e.target.closest('[data-back]')) {
      const guard = current() === 'game' ? window.Game2048.leaveGuard : '';   // 판 도중이면 한 번 물어봐요
      if (guard) {
        if (!window.confirm(guard === 'duel' ? '듀얼 도중이에요. 나가면 지금 점수로 끝나고 다시 할 수 없어요.\n나갈까요?' : '지금 판은 기록으로 남지 않아요.\n나갈까요?')) return;
      }
      back();
    }
  });
  // 밀어서 뒤로 가기·시스템 뒤로 가기도 판 도중에는 막고 그 자리로 되돌려요 (나가려면 왼쪽 위 뒤로 버튼)
  let leaveOk = false;
  window.addEventListener('popstate', () => {
    if (leaveOk) { leaveOk = false; render(); return; }
    // 실시간 몬스터 배틀 대기실·배틀 중에도 그 자리에 (arena-live.js)
    const lv = window.AppArenaLive ? window.AppArenaLive.covered() : '';
    if (lv && current() !== 'arena') { history.pushState({ app: 1 }, '', '#arena'); toastMsg(lv !== 'play' ? '나가려면 나가기 버튼을 눌러 주세요' : '배틀 중에는 밀어서 나갈 수 없어요. 그만하려면 포기 버튼을 눌러 주세요'); return; }
    if (window.AppSpear && window.AppSpear.covered() && current() !== 'spear') { history.pushState({ app: 1 }, '', '#spear'); toastMsg(window.AppSpear.covered() === 'lobby' ? '나가려면 나가기 버튼을 눌러 주세요' : '던지는 중에는 밀어서 나갈 수 없어요. 그만하려면 그만하기 버튼을 눌러 주세요'); return; }   // 창 던지기 (spear.js)
    if (window.AppDungeon && window.AppDungeon.fighting() && current() !== window.AppDungeon.at()) { history.pushState({ app: 1 }, '', '#' + window.AppDungeon.at()); toastMsg('배틀 중에는 밀어서 나갈 수 없어요. 그만하려면 도망 버튼을 눌러 주세요'); return; }
    // 대기실이나 3·2·1 중이면 그 자리에 그대로 (대기실에서 나가려면 '나가기' 버튼)
    const here = starting || rtOpen ? (document.querySelector('.screen.active') || {}).dataset : null;
    if (here && here.screen && here.screen !== current()) {
      history.pushState({ app: 1 }, '', '#' + here.screen);
      if (!starting) toastMsg('대기실에서 나가려면 나가기 버튼을 눌러 주세요');
      return;
    }
    // 듀얼은 내 판이 끝난 뒤에도(결과 창·상대 판 구경) 막아요. 마지막까지 밀던 손짓에 홈으로 나가지던 문제
    const g = window.Game2048, watching = !!g.duel && $('screen-game').classList.contains('active');
    if ((g.leaveGuard || watching) && current() !== 'game') {
      history.pushState({ app: 1 }, '', '#game');
      if (!g.leaveGuard) return;
      toastMsg('판 도중에는 밀어서 나갈 수 없어요. 나가려면 왼쪽 위 뒤로 버튼을 눌러 주세요');
      return;
    }
    render();
  });
  // 오늘의 도전
  // 듀얼 판이 끝나면 점수를 듀얼 문서에 올려요 (못 올리면 기기에 적어 두고 듀얼 화면을 열 때 다시 올려요)
  window.addEventListener('game2048:duel', (e) => {
    const d = e.detail || {};
    (isTn(d.id) ? TN : D).finish(d.id, d.score).then((ok) => showMsg(ok ? (isTn(d.id) ? '토너먼트 점수를 올렸어요!' : '듀얼 점수를 올렸어요!') : '점수를 아직 못 올렸어요. 듀얼 화면에서 다시 올려요.'));
  });
  window.addEventListener('cloud:ready', () => { if (effective() === 'duel') refreshDuel(); if (effective() === 'tourney') refreshTourney(); });
  window.addEventListener('tourney:change', () => { const n = effective(); if (n === 'tourney') drawTourney(); if (n === 'modes') refreshModes(); });
  // 판을 끝냈을 때 노력(판수) 칭호 판수를 딱 채웠으면 알려줘요 (받기는 상점 > 칭호에서)
  window.addEventListener('game2048:over', () => {
    const n = playsNow(), t = TITLES.find((x) => x.plays === n && !x.off && !G.owns('title:' + x.id));
    if (!t) return;
    setTimeout(() => toastMsg(`🎖 ${nf(n)}판 달성! 상점 > 칭호에서 '${t.name}' 칭호${playEdge(t) ? '와 진흙탕 테두리' : ''}를 받아 가세요`), 900);
  });
  window.addEventListener('tourney:champ', () => { toastMsg('🏆 토너먼트 우승! 우승 트로피 테두리를 받았어요'); if (effective() === 'duel') drawEdgeShop(); });
  window.addEventListener('duel:change', () => { const n = effective(); if (n === 'duel') drawDuel(); if (n === 'home') { renderHomeDuel(); rvMenu(); } if (rvTabOpen()) renderHomeRival(); if (n === 'modes') refreshModes(); if (n === 'profile') renderMeDuel(); });
  window.addEventListener('coop:change', () => { const n = effective(); if (n === 'home') renderHomeCoop(); if (n === 'modes') refreshModes(); });
  window.addEventListener('spear:change', () => { if (effective() === 'modes') refreshModes(); });
  window.addEventListener('game2048:exit', () => { if (effective() === 'game') back(); });
  // 앱을 켜 둔 채로 받은 알림은 화면 아래 안내로 보여줘요
  window.addEventListener('push:message', (e) => {
    const d = e.detail || {};
    if (/^spear-/.test(d.tag)) return;   // 창 던지기 신청은 위쪽 띠로 (spear-live.js)
    if (/^arlive-/.test(d.tag)) return;   // 실시간 배틀 신청도 위쪽 띠로 (arena-live.js)
    if (d.tag === 'raid-call') return;   // 앱 안에서는 위쪽 띠·홈 카드로 보여요 (raid-call.js)
    if (d.title || d.body) toastMsg([d.title, d.body].filter(Boolean).join(' · '));
    if (/^duel-/.test(d.tag) && A.enabled && A.user && C.loaded) D.load(true).catch(() => {});
  });
  // 골드·미션이 바뀌면 지금 보는 화면을 새로 그려요
  window.addEventListener('gold:change', () => { const n = effective(); if (n === 'home') refreshHome(); if (n === 'shop') refreshShop(); if (n === 'profile' || n === 'board') refreshProfile(); if (n === 'event') refreshEvent(); if (n === 'vote') refreshVote(); });
  A.onChange(render);

  // ---------- 로그인 / 로그아웃 ----------
  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('loginEmail').value, pw = $('loginPw').value;
    if (!email.trim() || !pw) { $('loginErr').textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
    $('loginBtn').disabled = true; $('loginErr').textContent = '';
    try { await A.signIn(email, pw); $('loginPw').value = ''; }
    catch (err) { $('loginErr').textContent = err.message; }
    finally { $('loginBtn').disabled = false; }
  });

  // ---------- 프로필 사진 고르기 ----------
  $('avatarPick').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-avatar]');
    if (!b) return;
    const msg = $('avatarMsg');
    msg.className = 'form-err'; msg.textContent = '';
    try {
      const a = AVATARS.find((x) => x.id === b.dataset.avatar);
      if (!a || !ownsAvatar(a)) throw new Error('상점에서 먼저 사야 해요.');
      await C.saveAvatar(b.dataset.avatar);
      renderAvatarPicker(); renderFramePicker(); renderMe(); refreshRank();
      msg.className = 'form-err form-ok'; msg.textContent = '바꿨어요.';
    } catch (err) {
      msg.textContent = '저장하지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.';
    }
  });

  // ---------- 내 사진 올리기 (정사각형으로 자르고 작게 줄여서 내 문서에 저장) ----------
  const PHOTO_MAX = 60000;   // cloud.js · 보안 규칙의 글자 수 상한과 같아요
  const CROP = 280;
  const crop = { img: null, zoom: 1, ox: 0, oy: 0, base: 1, drag: null };
  function cropDraw() {
    const cv = $('cropCanvas'), g = cv.getContext('2d'), im = crop.img;
    g.fillStyle = '#0c0806'; g.fillRect(0, 0, CROP, CROP);
    if (!im) return;
    const s = crop.base * crop.zoom, w = im.width * s, h = im.height * s;
    g.drawImage(im, CROP / 2 - w / 2 + crop.ox, CROP / 2 - h / 2 + crop.oy, w, h);
  }
  function cropClamp() {   // 사진이 칸을 항상 가득 채우게
    const s = crop.base * crop.zoom, mx = Math.max(0, (crop.img.width * s - CROP) / 2), my = Math.max(0, (crop.img.height * s - CROP) / 2);
    crop.ox = Math.max(-mx, Math.min(mx, crop.ox)); crop.oy = Math.max(-my, Math.min(my, crop.oy));
  }
  function cropOpen(file, src) {   // file: 올린 사진 / src: 앱 안의 그림 주소 (도감 타일)
    const url = src || URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      if (!src) URL.revokeObjectURL(url);
      crop.img = im; crop.base = Math.max(CROP / im.width, CROP / im.height); crop.zoom = 1; crop.ox = 0; crop.oy = 0;
      $('cropZoom').value = 100; $('cropNote').textContent = '끌어서 위치를 맞추세요';
      $('cropOk').disabled = false; $('cropper').classList.add('show'); cropDraw();
    };
    im.onerror = () => { if (!src) URL.revokeObjectURL(url); const m = $('avatarMsg'); m.className = 'form-err'; m.textContent = '이 사진은 열 수 없어요. 다른 사진을 골라 주세요.'; showMsg('이 그림은 열 수 없어요.'); };
    im.src = url;
  }
  function cropEncode() {   // 정사각형으로 잘라서 256px, 글자 수가 상한을 넘으면 품질 → 크기를 낮춰요
    const im = crop.img, k = crop.base * crop.zoom;
    for (const px of [256, 192, 128]) {
      const cv = document.createElement('canvas'); cv.width = cv.height = px;
      const g = cv.getContext('2d'), r = px / CROP, w = im.width * k * r, h = im.height * k * r;
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, px / 2 - w / 2 + crop.ox * r, px / 2 - h / 2 + crop.oy * r, w, h);
      for (const q of [0.86, 0.74, 0.62, 0.5]) {
        let d = cv.toDataURL('image/webp', q);
        if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', q);   // webp 를 못 만드는 기기
        if (d.length <= PHOTO_MAX) return d;
      }
    }
    return '';
  }
  async function photoSet(d) {
    const msg = $('avatarMsg'); msg.className = 'form-err'; msg.textContent = '';
    try {
      await C.savePhoto(d);
      renderAvatarPicker(); renderFramePicker(); renderMe(); refreshRank(); refreshHome();
      msg.className = 'form-err form-ok'; msg.textContent = d ? '내 사진으로 바꿨어요.' : '내 사진을 내렸어요.';
      if (effective() === 'dex') showMsg(d ? '프로필 사진으로 바꿨어요!' : '내 사진을 내렸어요.');
    } catch (err) {
      msg.textContent = '저장하지 못했어요. 인터넷 연결이나 보안 규칙(photo 필드)을 확인해 주세요.';
    }
  }
  (() => {
    const cv = $('cropCanvas');
    cv.addEventListener('pointerdown', (e) => { crop.drag = { x: e.clientX, y: e.clientY, ox: crop.ox, oy: crop.oy }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', (e) => {
      if (!crop.drag || !crop.img) return;
      const sc = CROP / cv.getBoundingClientRect().width;
      crop.ox = crop.drag.ox + (e.clientX - crop.drag.x) * sc; crop.oy = crop.drag.oy + (e.clientY - crop.drag.y) * sc;
      cropClamp(); cropDraw();
    });
    const end = () => { crop.drag = null; cv.style.cursor = 'grab'; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    $('cropZoom').addEventListener('input', (e) => { crop.zoom = Number(e.target.value) / 100; if (crop.img) { cropClamp(); cropDraw(); } });
    $('photoFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) cropOpen(f); });
    $('cropCancel').addEventListener('click', () => { $('cropper').classList.remove('show'); crop.img = null; });
    $('cropOk').addEventListener('click', async () => {
      const d = cropEncode();
      if (!d) { $('cropNote').textContent = '사진을 작게 만들지 못했어요. 다른 사진으로 해 보세요.'; return; }
      $('cropOk').disabled = true;
      await photoSet(d);
      $('cropper').classList.remove('show'); crop.img = null;
    });
    $('photoClear').addEventListener('click', () => { if (window.confirm('내 사진을 내리고 상점 사진으로 돌아갈까요?')) photoSet(''); });
  })();

  // ---------- 프레임 · 칭호 · 상태 메시지 고르기 ----------
  function picker(boxId, msgId, attr, check, save) {
    $(boxId).addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-' + attr + ']');
      if (!b) return;
      const msg = $(msgId); msg.className = 'form-err'; msg.textContent = '';
      const id = b.dataset[attr];
      try {
        if (id && !check(id)) throw new Error('상점에서 먼저 사야 해요.');
        await save(id);
        refreshProfile();
        msg.className = 'form-err form-ok'; msg.textContent = '바꿨어요.';
      } catch (err) { msg.textContent = err.message && !/permission|insufficient/i.test(err.message) ? err.message : '저장하지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'; }
    });
  }
  picker('framePick', 'frameMsg', 'frame', (id) => { const f = frameOf(id); return f && ownsFrame(f); }, (id) => C.saveFrame(id));
  picker('titlePick', 'titleMsg', 'title', (id) => { const t = titleOf(id); return t && ownsTitle(t); }, (id) => C.saveTitle(id));

  picker('bgPick', 'bgMsg', 'bg', (id) => { const b = bgOf(id); return b && ownsBg(b); }, (id) => C.saveBg(id));
  picker('namePick', 'nameMsg', 'fx', (id) => { const b = fxOf(id); return b && ownsFx(b); }, (id) => C.saveNameFx(id));

  $('bioForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('bioMsg'); msg.className = 'form-err'; msg.textContent = '';
    $('bioBtn').disabled = true;
    try { await C.saveBio($('bioInput').value); msg.className = 'form-err form-ok'; msg.textContent = '저장했어요.'; renderMe(); refreshRank(); }
    catch (err) { msg.textContent = err.message && !/permission|insufficient/i.test(err.message) ? err.message : '저장하지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'; }
    finally { $('bioBtn').disabled = false; }
  });

  // ---------- 닉네임 ----------
  $('nickForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('nickMsg');
    msg.className = 'form-err'; msg.textContent = '';
    $('nickBtn').disabled = true;
    try {
      await C.saveNickname($('nickInput').value);
      msg.className = 'form-err form-ok'; msg.textContent = '저장했어요.';
      renderMe(); refreshRank();
    } catch (err) {
      msg.textContent = err.message && !/permission|insufficient/i.test(err.message) ? err.message : '저장하지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.';
    } finally { $('nickBtn').disabled = false; }
  });

  // 클라우드 기록을 다 받아오면 지금 보고 있는 화면을 새로 그려요
  window.addEventListener('cloud:failed', () => { if (effective() === 'profile' || effective() === 'board') refreshProfile(); });
  window.addEventListener('arena:prize', () => { if (effective() === 'home') refreshHome(); });   // 지난 결투 시즌 보상을 불러오면 홈 광장 버튼 줄에 띄워요 (arena.js loadPrize)
  window.addEventListener('cloud:ready', () => { const n = effective(); if (n === 'home') refreshHome(); if (n === 'profile' || n === 'board') refreshProfile(); if (n === 'dex') refreshDex(); if (n === 'event') refreshEvent(); if (n === 'vote') refreshVote(); });

  $('copyChatBtn').addEventListener('click', async () => {
    const url = $('copyChatBtn').dataset.url;
    try { await navigator.clipboard.writeText(url); toastMsg('링크를 복사했어요. 카카오톡에 붙여 넣어 열어 주세요'); }
    catch (e) {
      const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* 복사를 못 해요 */ }
      t.remove(); toastMsg(ok ? '링크를 복사했어요. 카카오톡에 붙여 넣어 열어 주세요' : url);
    }
  });
  // 내 기록 초기화 (이번 시즌 최고 점수·플레이 횟수만. 두 번 물어봐요)
  $('resetRecBtn').addEventListener('click', async () => {
    if (!window.confirm('이번 시즌 최고 점수와 플레이 횟수를 0으로 되돌릴까요?\n(최고 타일·골드·꾸미기는 그대로예요)')) return;
    if (!window.confirm('되돌릴 수 없어요. 정말 초기화할까요?')) return;
    try {
      if (C.enabled && C.loaded) await C.resetRecord(); else window.Game2048.resetRecord();
      toastMsg('내 기록을 초기화했어요');
    } catch (e) { toastMsg('서버에 반영하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요'); }
  });
  $('logoutBtn').addEventListener('click', async () => {
    if (!window.confirm('로그아웃할까요?')) return;
    try { await A.signOut(); } catch (e) { /* 실패해도 화면은 그대로 */ }
  });

  // 관리자가 내 골드·꾸미기·이름을 바꾸면 화면 아래에 알려줘요 (admin.js)
  window.addEventListener('admin:note', (e) => { if (e.detail) toastMsg('📮 ' + e.detail); });
  // 관리자가 공지·기능 스위치를 바꾸면 바로 반영해요 (지금 화면이 꺼진 곳이면 홈으로)
  window.addEventListener('config:change', () => {
    const n = effective();
    if (n !== 'boot' && n !== current()) { render(); return; }
    if (n === 'home') refreshHome();
    if (n === 'modes') refreshModes();
  });

  if (!SCREENS.includes(location.hash.slice(1))) history.replaceState({}, '', '#home');
  render();
})();
