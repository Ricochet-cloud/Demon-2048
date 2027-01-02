// 몬스터마다 다른 기본 공격 (12/23) — 공격 방식 15가지 + 몬스터마다 공격 이름. 보기만 바뀌고 피해는 arena.js attack() 그대로예요
// 새 몬스터를 추가하면 아래 LIST 에 'id:공격 이름' 을 한 칸 넣어요 (안 넣으면 예전처럼 타입 아이콘이 날아가요)
// 움직임은 Web Animations 로 .mspr 의 translate·scale·rotate 만 써요 (transform 은 CSS 의 숨쉬기·뒤집기·폭주 크기가 써요)
(function () {
  'use strict';
  const KIND = { bite: '물기', claw: '할퀴기', slash: '베기', stab: '찌르기', punch: '주먹·발차기', ram: '돌진 박치기', slam: '내려찍기', whip: '휘감아 치기',
    shoot: '쏘기', throw: '던지기', breath: '뿜기', sound: '소리', magic: '마법', wing: '날갯짓 바람', swarm: '떼·분신' };
  const LIST = {
    bite: 'wolf:번개 송곳니|neonhound:네온 이빨|thiefant:큰턱 깨물기|batmask:흡혈 송곳니|mimic:보물상자 덥석|appledragon:아삭 깨물기|orochi:여덟 머리 깨물기|zombieshark:뼈 상어 이빨|bonedog:지옥불 세 입|blacktiger:흑풍 송곳니|fleshwall:살점 아가리|gashadokuro:딱딱 턱 깨물기|tindalos:모서리 물기',
    claw: 'imp:그림자 손톱|dragon:강철 발톱|blackcat:보랏빛 냥펀치 할퀴기|cybercrow:강철 발톱 급강하|darkness:어둠의 손아귀|bear:광폭 곰 발톱|sunlion:해바라기 사자 발톱|obsidcrab:흑요석 집게|clawking:집게손 뽑기|sansin:백호 앞발|eclipsequeen:월식 손톱|redmoon:붉은 달 발톱|izanami:해골 손아귀',
    slash: 'skull:푸른불 대검|mushroom:나무칼 베기|princess:여왕의 검|ronin:팔검 베기|lazysword:누워서 한 번 베기|fallknight:타락한 마검|mantis:꽃잎 낫|dullahan:유령 대검|cursedsword:마검 저절로 베기|dragonqueen:용염검|flamingo:불깃털 검무|mossknight:이끼 묘검|assassin:사신의 낫|tengu:초밥 쌍칼|pirate:유령선장의 커틀러스|scarecrow:수확의 낫|sawshark:체인톱 갈기|paladin:맹세의 대검|stagsamurai:흑철 쌍검|bloodfiend:핏빛 낫 베기|cheonma:비취 검기|deathknight:과열 대검 베기|hyena:뼈 가위 싹둑|susanoo:폭풍 베기|kusanagi:풀 베는 번개 칼날|trueknight:정석 베기',
    stab: 'bee:벌침 창|skewer:꼬치 찌르기|emberdeer:잿불 뿔 찌르기|drillmole:드릴 뚫기|bamboo:죽창 찌르기|beetle:강철 뿔 찌르기|rooster:대장군의 창|scorpion:전갈 독침|bonefish:가시 세우기|ironbrella:우산 끝 찌르기|seagod:황금 삼지창|featherwar:조상혼의 창|hamsterdoc:따끔한 주사|powerstrip:플러그 콱 꽂기',
    punch: 'firemonkey:불꽃 주먹|bunny:깡총 어퍼컷|wildboy:각성 정권|ranger:합체 로켓 주먹|sandmuscle:모래 근육 펀치|mannequin:꼭두각시 발차기|gorilla:바즈라 장풍|zebra:사이키 쿵후|panda:취권|stickman:각성 연타|asura:여섯 팔 연타|tiger:챔피언 훅|hopebringer:희망의 주먹|brickman:블록 로켓 주먹|ladybug:무당 권법|frostarm:빙결 의수 펀치|roo:별빛 분신 펀치|muaythai:번개 하이킥|stitchgiant:번개 코일 주먹|kappa:스모 손바닥 치기',
    ram: 'cupcat:찻잔 방패 박치기|grandpa:1호선 돌진|tiresnail:터보 휠 돌진|ostrich:천둥 질주|gemturtle:수정 등껍질 박치기|hotrodrat:화염 머신 돌진|windrhino:태엽 돌진|glider:번개 활공 박치기|pegasus:불꽃 말발굽 돌진|steamdino:증기 박치기|eaglepilot:초음속 급강하|bonerider:불꽃 바퀴 돌진|kirin:천둥 발굽 돌진|haetae:황금 뿔 박치기',
    slam: 'golem:2048 타일 주먹 찍기|chonkcat:뚱냥 깔아뭉개기|dokkaebi:도깨비 방망이|citygolem:건물 내려찍기|mochi:찹쌀 엉덩방아|maze:움직이는 벽|gravgoat:중력 누르기|sneaker:운동화 짓밟기|icegolem:빙하 내려찍기|curry:카레 폭탄 찍기|rabbitcop:전기 곤봉|pinkgoblin:로켓 해머|jailgorilla:쇠공 내려찍기|chandelier:샹들리에 떨어지기|spaceclimber:피켈 내려찍기|stonefoot:하늘에서 쿵 발도장|soldier:야전삽 내려찍기|jangseung:장승 쿵 박기|boarbandit:가시 철퇴 찍기|kushinada:거대 빗 내려찍기|chess:체스판 내려찍기',
    whip: 'acorn:나무덩굴 후려치기|tarslime:끈적 혓바닥|yarnling:털실 채찍|toad:독 혓바닥|gumiho:아홉 꼬리 치기|yokaigran:백발 휘감기|ramen:면발 채찍|tissue:휴지 휘감기|filmghost:필름 채찍|crtghost:머리카락 휘감기|scrubtowel:때수건 빡빡 밀기|invisible:쇠사슬 후려치기|mummy:붕대 휘감기|poisonking:독안개 뱀 휘감기|blacklion:쇠목줄 휘두르기|cthulhu:심연의 촉수|hastur:노란 옷자락|otter:낚싯줄 휘감기',
    shoot: 'robot:어깨 대포|peacock:칼날 깃 쏘기|octomech:여덟 문 대포|wolfhunter:장총 사격|cactus:쌍권총 난사|lotus:연꽃 저격|remotedog:리모컨 광선|boba:타피오카 펄 발사|scrapgenius:고철 레이저|maid:무기고 일제 사격|analogpc:데이터 광선|pearlshell:진주알 쏘기|techgoblin:모니터 광선|amaterasu:거울 햇살 광선|tsukuyomi:달빛 화살|yogsothoth:천 개의 눈빛',
    throw: 'slime64:64 타일 던지기|puff:별 던지기|mud:진흙 덩이 던지기|gangster:돈다발 뿌리기|pierrot:저글링 공 던지기|snowking:눈덩이 던지기|cake:딸기 던지기|sukiyaki:전골 건더기 던지기|raccoon:깡통 던지기|hauntroom:유령 책 던지기|soccerlizard:슈퍼 슛|coconut:코코넛 던지기|sunyoyo:태양 요요|casinobunny:트럼프 카드 날리기|jellydragon:선물 상자 던지기|burger:패티 던지기|waffle:와플 던지기|yamsanta:군고구마 던지기|earth:달 던지기|banana:쓰레기 봉투 던지기|coingent:금화 던지기|chilibomber:고추 폭탄 투하',
    breath: 'droplet:물줄기 뿜기|matcha:뜨거운 말차 붓기|inkdragon:먹물 뿜기|whitedragon:순백 숨결|icebear:아이스크림 냉기|lavadino:용암 뿜기|skydragon:진주 물결 숨결|perfume:향기 분사|camel:오아시스 물대포|leviathan:심해 물기둥|opalflame:오팔 불꽃 뿜기|blackkoi:흑진주 물결|hotpot:홍백탕 쌍숨결|tigersage:안개 연기 뿜기|shrimp:소방 호스 물대포|gemdragon:무지개 숨결|shuten:불타는 술 뿜기|yukionna:얼음 입김',
    sound: 'mermaid:인어의 노래|speakermoth:우퍼 폭음|sonicdragon:폭음 포효|pianogator:피아노 쾅쾅|wishbell:천 소원 종소리|seraphant:천상의 나팔 소리|guitarape:전기 기타 솔로|raijin:천둥 북 난타|redsheep:금방울 울림',
    magic: 'ghostdoll:등불 저주|penguin:서리 지팡이|starwhale:별똥별 마법|succubus:매혹의 하트|sage:은하 마법진|creator:창조의 빛|gateangel:천국의 열쇠 빛|genie:램프 요술|ironlord:철의 마도술|hellmage:지옥 포털|timecat:시계 마법진|peachdevil:복숭아 저주|mudang:오방신 부채춤|gravqueen:중력 붕괴|absorber:삼킨 힘 쏟기|redlily:붉은 꽃 피우기|nyarla:붉은 전류|reaper:명부에 이름 긋기',
    wing: 'seraph:천상의 날갯짓|phoenix:불깃털 폭풍|butterfly:무지개 가루 바람|cloudmonkey:구름 돌풍|swallow:칼바람|dreammoth:꿈가루 바람|manta:산호 지느러미 물결|jewelqueen:보석 날개 바람|chimera:키메라 회오리|yatagarasu:태양 날갯짓',
    swarm: 'fox:그림자 분신|flylord:파리 떼 부르기|virus:바이러스 증식|starfish:오형제 총출동|pigeon:비둘기 떼|paperbird:종이학 떼|sparrows:참새 군단 돌격|talmask:백 개 탈춤|maskghost:천의 가면 분신|emotion:다섯 감정 출동|dumpling:만두 형제 합동 권법|dokfire:도깨비불 떼|shubnig:새끼 떼 부르기'
  };
  const OF = {};
  Object.keys(LIST).forEach((k) => LIST[k].split('|').forEach((s) => { const i = s.indexOf(':'); OF[s.slice(0, i)] = { k, kind: KIND[k], name: s.slice(i + 1) }; }));
  // 던지는 물건: images/arena/fx/atk-items.webp 가로 22칸에서 몇 번째인지
  const ITEM = {};
  'slime64 puff mud gangster pierrot snowking cake sukiyaki raccoon hauntroom soccerlizard coconut sunyoyo casinobunny jellydragon burger waffle yamsanta earth banana coingent chilibomber'.split(' ').forEach((id, i) => { ITEM[id] = i; });
  const ITEM_N = 22;

  // 전용 그림이 들어온 방식만 적어요 (images/arena/fx/atk-<방식>.webp, 128×128 칸 8장, 흰·회색). 없으면 FALL 의 공용 그림
  const HAVE = ['bite', 'claw', 'stab', 'punch', 'ram', 'slam', 'whip', 'shoot', 'breath', 'sound', 'magic', 'wing'];
  const HAVE_ITEM = true;
  // 그림 이름, 자리: foe = 맞는 쪽 몸, ground = 맞는 쪽 발밑, span = 둘 사이에 길게, fly = 날아가요
  const OWN = { bite: 'foe', claw: 'foe', stab: 'span', punch: 'foe', ram: 'foe', slam: 'ground', whip: 'span', shoot: 'fly', breath: 'span', sound: 'span', magic: 'under', wing: 'span' };
  const FALL = { bite: ['multi', 'foe'], claw: ['slash', 'foe'], slash: ['slash', 'foe'], stab: ['orb', 'fly'], punch: ['multi', 'foe'], ram: ['boom', 'foe'], slam: ['boom', 'ground'], whip: ['bind', 'foe'],
    shoot: ['orb', 'fly'], throw: ['orb', 'arc'], breath: ['orb', 'fly'], sound: ['multi', 'foe'], magic: ['drop', 'ground'], wing: ['wave', 'foe'], swarm: ['multi', 'foe'] };
  const art = (k) => (HAVE.includes(k) ? ['atk-' + k, OWN[k]] : FALL[k]);
  // 맞는 순간(ms): 숫자·소리·번쩍이 이때 나와요
  const HIT = { bite: 380, claw: 380, slash: 340, stab: 340, punch: 420, ram: 400, slam: 420, whip: 400, shoot: 380, throw: 420, breath: 380, sound: 400, magic: 420, wing: 400, swarm: 380 };
  const ACT = { walk: [1, 8, 60], happy: [2, 8, 70] };

  let itemIm = null;   // 던지는 물건 그림은 던지는 몬스터가 나오는 배틀에서만 받아요
  // 이번 배틀에 필요한 그림 이름 (arena.js 가 미리 불러와요)
  function arts(ids) {
    const s = new Set();
    ids.forEach((id) => { const o = OF[id]; if (!o) return; s.add(art(o.k)[0]); if (o.k === 'magic') s.add('drop'); if (o.k === 'throw' && HAVE_ITEM && !itemIm) { itemIm = new Image(); itemIm.src = 'images/arena/fx/atk-items.webp?v=2'; } });
    return [...s];
  }

  // o = { id, a, b(때리는·맞는 .arb__mon), fx(#arbFx), from, tint(그림 이름) → 색 입힌 주소, rm, sa·sb(두 몬스터 단계) } → { hit } 또는 null(정해진 게 없음)
  function play(o) {
    const it = OF[o.id]; if (!it || !o.a || !o.b || !o.fx) return null;
    const k = it.k, sa = o.a.querySelector('.mspr'), sb = o.b.querySelector('.mspr'); if (!sa || !sb) return null;
    const fr = o.fx.getBoundingClientRect(), box = (s) => { const r = s.parentNode.getBoundingClientRect(); return { x: r.left + r.width / 2 - fr.left, b: r.bottom - fr.top, w: r.width, h: r.height }; };
    const A = box(sa), D = box(sb), fz = parseFloat(getComputedStyle(o.fx).getPropertyValue('--fzpx')) || Math.max(96, Math.min(150, window.innerHeight * 0.17));
    const mid = (p, st) => ({ x: p.x, y: p.b - p.h * ([0.42, 0.2, 0.32, 0.42][st] || 0.42) });   // 단계마다 그림 키가 달라서(40·70·95 / 112) 몸 가운데도 달라요
    const p0 = mid(A, o.sa), p1 = mid(D, o.sb), vx = p1.x - p0.x, vy = p1.y - p0.y, dist = Math.hypot(vx, vy) || 1, dir = vx < -1 || (Math.abs(vx) <= 1 && o.from === 'foe') ? -1 : 1;
    const near = Math.max(0.25, 1 - 78 / dist), nx = vx * near, ny = vy * near;   // 상대 바로 앞까지
    const hit = HIT[k];

    // --- 그림 한 장 재생 ---
    const [name, at] = art(k);
    const sheet = (n, x, y, size, ms, delay, move) => {
      const go = () => {
        if (!o.fx.isConnected) return;
        const url = o.tint(n); if (!url) return;
        const e = document.createElement('div'); e.className = 'aratk' + (o.rm ? ' aratk--rm' : ''); e.style.backgroundImage = `url(${url})`;
        e.style.width = e.style.height = size + 'px'; e.style.left = (x - size / 2) + 'px'; e.style.top = (y - size / 2) + 'px'; e.style.setProperty('--fd', ms + 'ms');
        if (move && move.rot) e.style.rotate = move.rot + 'deg'; else if (dir < 0) e.style.scale = '-1 1';
        o.fx.appendChild(e);
        if (move && move.kf && !o.rm) e.animate(move.kf, { duration: move.ms, easing: move.ease || 'ease-in', fill: 'forwards' });
        setTimeout(() => e.remove(), (o.rm ? 700 : ms) + 60);
      };
      if (delay > 0) setTimeout(go, delay); else go();
    };
    const spanRot = () => { const d = Math.atan2(vy, vx) * 180 / Math.PI; return Math.abs(vy) < 24 ? 0 : d; };   // 레이드처럼 위로 때리면 그림도 돌려요
    if (o.rm) {   // 동작 줄이기: 맞는 자리에 그림만 잠깐
      if (k === 'throw' && HAVE_ITEM) item(p1.x, p1.y, 0); else sheet(name, p1.x, p1.y, fz * 1.1, 700, 0);
      return { hit: 0 };
    }
    const F = (ms, delay) => {
      const rot = spanRot() ? { rot: spanRot() } : null, sh = k === 'whip' ? 0.44 : k === 'breath' || k === 'sound' ? 0.1 : 0.2;   // sh = 상대 쪽으로 얼마나 당길지 (휘감기는 상대를 감싸게)
      if (at === 'span') sheet(name, (p0.x + p1.x) / 2 + vx * sh, (p0.y + p1.y) / 2 + vy * sh, Math.max(fz, dist * (k === 'whip' ? 1.05 : 1.2)), ms, delay, rot);
      else if (at === 'ground') sheet(name, p1.x, D.b - fz * 0.36, fz * 1.35, ms, delay);
      else sheet(name, p1.x, p1.y, fz * 1.2, ms, delay, k === 'ram' ? rot : null);
    };
    const fly = (ms, delay, dy, size) => sheet(name, p0.x + dir * 24, p0.y + (dy || 0), size || fz * 0.8, ms * 1.3, delay, { rot: spanRot(), ms, kf: [{ translate: '0 0' }, { translate: `${vx - dir * 24}px ${vy}px` }] });

    // --- 때리는 쪽 움직임 ---
    const px = (x, y) => `${Math.round(x)}px ${Math.round(y)}px`;
    const mv = (kf, ms) => { if (sa._atk) sa._atk.cancel(); sa._atk = sa.animate(kf, { duration: ms, easing: 'ease-out' }); o.a.style.zIndex = 3; sa._atk.onfinish = sa._atk.oncancel = () => { o.a.style.zIndex = ''; }; };
    const act = (n, ms) => {
      const i = sa.querySelector('.mspr__img'), r = ACT[n]; if (!i) return;
      const A = window.AppMonster.actImg;
      A(i, r); clearTimeout(i._atk); i._atk = setTimeout(() => A(i, [0, 6, 170]), ms);
    };
    // --- 맞는 쪽 움직임 (번쩍임은 arena.js 의 hit-ow) ---
    const hurt = (kf, ms, delay) => setTimeout(() => { if (sb.isConnected) sb.animate(kf, { duration: ms, easing: 'ease-out' }); }, delay);
    const shiver = (delay, ms) => hurt(Array.from({ length: 13 }, (_, i) => ({ translate: i === 12 ? '0 0' : (i % 2 ? 5 : -5) + 'px 0' })), ms, delay);
    const awayX = Math.abs(vx) > 40 ? dir : 0;

    if (k === 'bite') {
      act('walk', 420); mv([{ translate: '0 0' }, { translate: px(nx, ny - 14), offset: 0.38 }, { translate: px(nx, ny), offset: 0.7 }, { translate: '0 0' }], 800);
      F(560, 110);
    } else if (k === 'claw') {
      act('walk', 420); mv([{ translate: '0 0' }, { translate: px(nx * 0.55, ny * 0.55 - 46), offset: 0.22 }, { translate: px(nx, ny), offset: 0.45 }, { translate: px(nx, ny), offset: 0.7 }, { translate: '0 0' }], 820);
      F(520, 230);
    } else if (k === 'slash') {
      mv([{ translate: '0 0' }, { translate: px(-dir * 10, 0), offset: 0.16 }, { translate: px(nx * 1.15, ny * 1.1), offset: 0.36 }, { translate: px(nx * 1.15, ny * 1.1), offset: 0.7 }, { translate: '0 0' }], 800);
      F(440, 200); sheet(name, p1.x, p1.y, fz * 0.9, 330, 380, { rot: 95 });
    } else if (k === 'stab') {
      mv([{ translate: '0 0' }, { translate: px(-dir * 22, 0), offset: 0.28 }, { translate: px(nx * 0.8, ny * 0.8), offset: 0.42 }, { translate: px(nx * 0.8, ny * 0.8), offset: 0.7 }, { translate: '0 0' }], 780);
      if (at === 'fly') fly(170, 190); else F(480, 200);
      hurt([{ translate: '0 0' }, { translate: px(awayX * 18, 0), offset: 0.3 }, { translate: '0 0' }], 320, hit);
    } else if (k === 'punch') {
      act('happy', 620); mv([{ translate: '0 0' }, { translate: px(nx, ny), offset: 0.2 }, { translate: px(nx - dir * 12, ny), offset: 0.3 }, { translate: px(nx + dir * 4, ny), offset: 0.36 }, { translate: px(nx - dir * 14, ny), offset: 0.42 }, { translate: px(nx + dir * 12, ny - 6), offset: 0.5 }, { translate: px(nx, ny), offset: 0.75 }, { translate: '0 0' }], 840);
      const pr = spanRot() ? { rot: spanRot() } : null;
      sheet(name, p1.x - dir * 14, p1.y - 20, fz * 0.65, 220, 90, pr); sheet(name, p1.x + dir * 8, p1.y + 12, fz * 0.65, 220, 190, pr); sheet(name, p1.x, p1.y - 4, fz * 1.25, 480, 280, pr);
    } else if (k === 'ram') {
      act('walk', 760); mv([{ translate: '0 0' }, { translate: px(-dir * 26, 0), offset: 0.26, easing: 'ease-in' }, { translate: px(nx * 1.2, ny * 1.1), offset: 0.42 }, { translate: px(nx * 1.05, ny), offset: 0.66 }, { translate: '0 0' }], 960);
      F(560, 190);
      hurt([{ translate: '0 0', rotate: '0deg' }, { translate: px(awayX * 40, awayX ? 0 : -16), rotate: awayX * 13 + 'deg', offset: 0.25 }, { translate: '0 0', rotate: '0deg' }], 520, hit);
    } else if (k === 'slam') {
      act('happy', 800); mv([{ translate: '0 0' }, { translate: px(vx * 0.6, vy - 130), offset: 0.26 }, { translate: px(vx, vy - 150), offset: 0.36, easing: 'ease-in' }, { translate: px(vx, vy - 22), offset: 0.44 }, { translate: px(vx, vy - 22), offset: 0.66 }, { translate: px(vx * 0.5, vy * 0.5 - 40), offset: 0.84 }, { translate: '0 0' }], 960);
      F(520, 290);
      hurt([{ scale: '1 1' }, { scale: '1.32 .5', offset: 0.18 }, { scale: '1.2 .62', offset: 0.5 }, { scale: '.94 1.08', offset: 0.8 }, { scale: '1 1' }], 520, hit - 10);
    } else if (k === 'whip') {
      mv([{ translate: '0 0' }, { translate: px(-dir * 10, 0), offset: 0.2 }, { translate: px(dir * 16, 0), offset: 0.42 }, { translate: '0 0' }], 720);
      F(680, 140);
      hurt([{ scale: '1 1' }, { scale: '.84 1.04', offset: 0.3 }, { scale: '.84 1.04', offset: 0.7 }, { scale: '1 1' }], 420, hit);
    } else if (k === 'shoot') {
      mv(Array.from({ length: 9 }, (_, i) => ({ translate: i % 2 ? px(-dir * 7, 0) : '0 0' })), 460);
      for (let i = 0; i < 4; i++) fly(200, 80 + i * 90, (i % 3 - 1) * 9, fz * 0.62);
      shiver(300, 380);
    } else if (k === 'throw') {
      mv([{ translate: '0 0' }, { translate: px(-dir * 14, 0), offset: 0.22 }, { translate: px(dir * 18, -4), offset: 0.38 }, { translate: '0 0' }], 700);
      item(p0.x + dir * 20, p0.y - 10, 150);
    } else if (k === 'breath') {
      mv([{ translate: '0 0' }, { translate: px(-dir * 12, 0), offset: 0.2 }, { translate: px(dir * 14, 0), offset: 0.36 }, { translate: px(dir * 14, 0), offset: 0.8 }, { translate: '0 0' }], 900);
      if (at === 'fly') { fly(240, 140, 0, fz); fly(240, 250, 0, fz * 1.15); fly(240, 360, 0, fz); } else F(720, 160);
      shiver(hit, 420);
    } else if (k === 'sound') {
      mv(Array.from({ length: 9 }, (_, i) => ({ scale: i % 2 ? '1.07 .94' : '1 1' })), 640);
      if (at === 'span') F(760, 120); else { F(480, 300); F(480, 480); }
      shiver(300, 560);
    } else if (k === 'magic') {
      mv([{ translate: '0 0' }, { translate: '0 -12px', offset: 0.35 }, { translate: '0 -12px', offset: 0.75 }, { translate: '0 0' }], 860);
      if (at === 'under') { sheet(name, p0.x, A.b - fz * 0.45, fz * 1.05, 760, 0); sheet(name, p1.x, D.b - fz * 0.45, fz * 1.05, 700, 110); }
      sheet('drop', p1.x, D.b - fz * 0.62, fz * 1.25, 520, 260);
    } else if (k === 'wing') {
      mv([{ scale: '1 1', translate: '0 0' }, { scale: '1.14 .9', translate: '0 -8px' }, { scale: '.9 1.08', translate: '0 -14px' }, { scale: '1.14 .9', translate: '0 -16px' }, { scale: '.9 1.08', translate: '0 -12px' }, { scale: '1 1', translate: '0 0' }], 760);
      F(680, 140);
      hurt([{ translate: '0 0', rotate: '0deg' }, { translate: px(awayX * 20, 0), rotate: awayX * 9 + 'deg', offset: 0.35 }, { translate: px(awayX * 16, 0), rotate: awayX * 7 + 'deg', offset: 0.65 }, { translate: '0 0', rotate: '0deg' }], 520, hit - 60);
    } else if (k === 'swarm') {
      mv([{ translate: '0 0' }, { translate: px(dir * 10, 0), offset: 0.2 }, { translate: '0 0' }], 700);
      swarm(); F(420, 340); shiver(hit, 420);
    }
    return { hit };

    // 물건 던지기: 포물선 + 돌면서, 맞으면 튕겨 나가요
    function item(x, y, delay) {
      const go = () => {
        if (!o.fx.isConnected) return;
        const e = document.createElement('div'); e.className = 'aratk-it'; const n = ITEM[o.id];
        if (HAVE_ITEM && n != null) e.style.backgroundPosition = (n / (ITEM_N - 1) * 100) + '% 0';
        else { const url = o.tint(name); if (!url) return; e.className = 'aratk-it aratk-it--orb'; e.style.backgroundImage = `url(${url})`; }
        e.style.left = (x - 22) + 'px'; e.style.top = (y - 22) + 'px'; o.fx.appendChild(e);
        if (o.rm) { setTimeout(() => e.remove(), 700); return; }
        const tx = p1.x - x, ty = p1.y - y, fl = hit - delay, kf = [], up = Math.min(64, 40 + dist * 0.1);
        for (let i = 0; i <= 8; i++) { const v = i / 8; kf.push({ translate: px(tx * v, ty * v - up * Math.sin(Math.PI * v)), rotate: dir * 540 * v + 'deg', opacity: 1, offset: v * 0.5 }); }
        for (let i = 1; i <= 5; i++) { const v = i / 5; kf.push({ translate: px(tx - dir * 44 * v, ty - 34 * Math.sin(Math.PI * v) + 44 * v * v), rotate: dir * (540 - 300 * v) + 'deg', opacity: v > 0.8 ? 0 : 1, offset: 0.5 + v * 0.5 }); }
        e.animate(kf, { duration: fl * 2, fill: 'forwards' }).onfinish = () => e.remove();
      };
      if (delay) setTimeout(go, delay); else go();
    }
    // 떼·분신: 작은 자기 모습 7마리가 차례로 몰려가요
    function swarm() {
      const img = sa.querySelector('.mspr__img'); if (!img) return;
      for (let i = 0; i < 7; i++) {
        const w = document.createElement('div'); w.className = 'aratk-sw'; const c = img.cloneNode(false); c.removeAttribute('id'); c.classList.remove('mspr__img--live');   // 몰려가는 건 걷는 그림
        c.style.setProperty('--row', 1); c.style.setProperty('--n', 8); c.style.setProperty('--dur', '480ms'); w.appendChild(c);
        const sc = 0.36 + (i % 3) * 0.07, y = p0.y - 34 + (i * 29) % 66;
        w.style.left = (p0.x - 56) + 'px'; w.style.top = (y - 76) + 'px'; w.style.scale = (dir * sc) + ' ' + sc; o.fx.appendChild(w);
        w.animate([{ translate: '0 0', opacity: 0 }, { opacity: 1, offset: 0.15 }, { translate: px(vx * 0.5, vy * 0.5 - 16), offset: 0.5 }, { translate: px(vx * 0.95, vy * 0.95), opacity: 1, offset: 0.9 }, { translate: px(vx, vy), opacity: 0 }],
          { duration: 340, delay: 60 + i * 55, fill: 'both' }).onfinish = () => w.remove();
      }
    }
  }
  // 교체되거나 끝나면 움직임 정리
  function stop(box) { const s = box && box.querySelector('.mspr'); if (s && s._atk) { s._atk.cancel(); s._atk = null; } }

  window.AppAtk = { KIND, of: (id) => OF[id] || null, play, stop, arts };
})();
