// 몬스터 세상 (12/28): 광장 주민 · 서울 날씨 · 옆 동네 · 섬 지도 · 화면마다 주인장. 모양은 css/monster-world.css
// - 광장 장면은 monster.js plaza() 가 그리고, 여기서는 누가 어디에 서는지·무슨 말을 하는지·날씨 그림만 정해요
// - 날씨: Open-Meteo(https://open-meteo.com, 키 없음, CC BY 4.0)에서 서울 날씨만 받아요. 친구들 위치는 쓰지 않아요
//   20분에 한 번, 이 기기 localStorage game2048.seoulWx 에 { t, at, code, temp }. 3시간 넘게 못 받으면 날씨 없이 그려요
// - 새 주민: RES 에 한 덩어리 + cast() 의 자리에 id. 몬스터 그림(monster.js MONS)이 있으면 누구나 주민이 될 수 있어요
// - 그림: images/monsters/world/ (모닥불 4칸·포장마차·시장·언덕 배경은 사용자 그림)
(() => {
  'use strict';
  const M = () => window.AppMonster;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const kst = () => new Date(Date.now() + 9 * 3600e3);
  const dayKey = () => kst().toISOString().slice(0, 10);
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
  const daily = (salt, list) => list[hash(dayKey() + salt) % list.length];   // 하루 동안 같은 하나
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const IMG = './images/monsters/world/';

  // ============ 서울 날씨 ============
  const WX_KEY = 'game2048.seoulWx', WX_FRESH = 20 * 60e3, WX_OLD = 3 * 3600e3;
  const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.57&longitude=126.98&current=weather_code,temperature_2m&timezone=Asia%2FSeoul';
  const WX = {
    clear: ['☀️', '맑음'], some: ['⛅', '구름 조금'], cloudy: ['☁️', '흐림'], fog: ['🌫️', '안개'], rain: ['🌧️', '비'], snow: ['❄️', '눈'], storm: ['⛈️', '천둥번개']
  };
  // WMO 날씨 번호 → 위 이름
  const kindOf = (c) => c <= 1 ? 'clear' : c === 2 ? 'some' : c === 3 ? 'cloudy' : c === 45 || c === 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : c >= 51 && c <= 82 ? 'rain' : 'cloudy';
  const saved = () => { try { const v = JSON.parse(localStorage.getItem(WX_KEY) || 'null'); return v && Number.isFinite(v.code) && Number.isFinite(v.t) ? v : null; } catch (e) { return null; } };
  let fake = null, loading = null;
  const weather = {
    // { k: 'rain', icon, name, temp } 또는 null (아직 모름)
    now() {
      const v = fake || saved(); if (!v || (!fake && Math.abs(Date.now() - v.t) > WX_OLD)) return null;
      const k = kindOf(v.code); return { k, icon: WX[k][0], name: WX[k][1], temp: Number.isFinite(v.temp) ? Math.round(v.temp) || 0 : null };
    },
    load() {
      const v = saved(); if (fake || (v && Math.abs(Date.now() - v.t) < WX_FRESH)) return Promise.resolve();
      if (loading) return loading;
      const ac = window.AbortController ? new AbortController() : null, to = setTimeout(() => ac && ac.abort(), 7000);
      loading = fetch(WX_URL, ac ? { signal: ac.signal } : {}).then((r) => { if (!r.ok) throw new Error('날씨 ' + r.status); return r.json(); }).then((j) => {
        const c = j && j.current; if (!c || !Number.isFinite(c.weather_code)) return;
        try { localStorage.setItem(WX_KEY, JSON.stringify({ t: Date.now(), at: c.time, code: c.weather_code, temp: c.temperature_2m })); } catch (e) { /* 저장 공간 없음 */ }
      }).catch((e) => { console.warn('서울 날씨', e); }).then(() => { clearTimeout(to); loading = null; });
      return loading;
    }
  };
  const isWet = (k) => k === 'rain' || k === 'storm';

  // 날씨 그림: 하늘·바닥은 몬스터 뒤, 떨어지는 것은 몬스터 앞·이름표 뒤. 알갱이는 이어 붙는 한 장을 그려서 통째로 내려요
  const tiles = {};
  function tile(kind, n, seed) {
    const key = kind + seed; if (tiles[key]) return tiles[key];
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    let r = seed; const rn = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < n; i++) {
      const X = Math.floor(rn() * 96), Y = Math.floor(rn() * 96), a = 0.45 + rn() * 0.5, z = rn() < 0.25 ? 2 : 1;
      x.fillStyle = kind === 'rain' ? `rgba(205,228,255,${a * 0.75})` : `rgba(255,255,255,${a})`;
      if (kind === 'rain') for (let j = 0; j < 5; j++) x.fillRect((X - (j >> 1) + 96) % 96, (Y + j) % 96, 1, 1);
      else x.fillRect(Math.min(94, X), Math.min(94, Y), z, z);
    }
    return (tiles[key] = `url(${c.toDataURL()})`);
  }
  function ground(kind) {   // 물웅덩이 / 쌓인 눈 (자리는 하루 동안 같아요)
    const key = 'g' + kind; if (tiles[key]) return tiles[key];
    const c = document.createElement('canvas'); c.width = 200; c.height = 150; const x = c.getContext('2d');
    let r = 77; const rn = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < (kind === 'snow' ? 34 : 12); i++) {
      const X = Math.round(rn() * 200), Y = Math.round(82 + rn() * 66), near = (Y - 70) / 80, w = Math.round((kind === 'snow' ? 8 + rn() * 26 : 7 + rn() * 12) * (0.6 + near * 0.6)), h = Math.max(2, Math.round(w * 0.2));
      x.fillStyle = kind === 'snow' ? 'rgba(238,243,255,.62)' : 'rgba(150,188,240,.4)';
      for (let j = -h; j <= h; j++) { const u = Math.round(w * Math.sqrt(1 - (j / (h + 0.5)) ** 2)); x.fillRect(X - u, Y + j, u * 2, 1); }
      if (kind !== 'snow') { x.fillStyle = 'rgba(236,246,255,.75)'; x.fillRect(X - Math.round(w * 0.5), Y - 1, Math.round(w * 0.5), 1); x.fillRect(X + 2, Y + 1, Math.round(w * 0.3), 1); }
    }
    return (tiles[key] = `url(${c.toDataURL()})`);
  }
  function drawWeather(scene, k) {
    if (!k || k === 'clear' || k === 'some') return;
    const add = (cls, bg) => { const e = el('i', 'mwx ' + cls); e.setAttribute('aria-hidden', 'true'); if (bg) e.style.backgroundImage = bg; scene.appendChild(e); return e; };
    add('mwx--sky mwx--' + k);
    if (k === 'cloudy') return;
    if (k === 'fog') { add('mwx--mist'); add('mwx--mist mwx--mist2'); return; }
    const wet = isWet(k), kind = wet ? 'rain' : 'snow';
    add('mwx--ground', ground(kind));
    [[wet ? 34 : 26, 11, ''], [wet ? 26 : 20, 29, ' mwx--far']].forEach(([n, seed, cls]) => { const box = add('mwx--fall'); const f = el('i', `mwx__f mwx__f--${kind}${cls}`); f.style.backgroundImage = tile(kind, n, seed); box.appendChild(f); });
    if (wet) for (let i = 0; i < 7; i++) { const p = add('mwx--ring'); p.style.left = (6 + Math.random() * 88) + '%'; p.style.bottom = (3 + Math.random() * 38) + '%'; p.style.animationDelay = (-Math.random() * 2) + 's'; }
    if (k === 'storm') add('mwx--flash');
  }

  // ============ 동네 ============
  // img 가 없으면 광장 그림(monster.js). dmax = 몬스터가 걸어 들어갈 수 있는 가장 뒤 (0 앞 ~ 1 뒤)
  const TOWNS = {
    plaza: { name: '몬스터 광장', to: ['market', 'camp'], dmax: 0.78 },
    market: { name: '시장 골목', to: [null, 'plaza'], img: IMG + 'town-market.webp', dmax: 0.62 },
    camp: { name: '모닥불 언덕', to: ['plaza', null], img: IMG + 'town-camp.webp', dmax: 0.68 }
  };
  // 친구 몬스터는 세 시간마다 세 동네 중 한 곳으로 놀러 가요 (모두에게 같은 자리). 내 몬스터는 늘 내가 보는 동네에 같이 있어요
  const whereIs = (uid) => { const n = hash(`${dayKey()}/${Math.floor(kst().getUTCHours() / 3)}/${uid}`) % 10; return n < 5 ? 'plaza' : n < 7 ? 'market' : 'camp'; };

  // ============ 주민 ============
  // m 몬스터 id · st 단계 · name 이름표 · bio 소개 · say 하는 말 · wet/snow 비·눈 오는 날에 더하는 말 · go [화면, 버튼 글] · awake 새벽에도 안 자요 · n 여러 마리
  const RES = {
    sweep: { m: 'slime64', st: 1, name: '청소부 슬라임', prop: 'broom', bio: '분수 앞을 하루에 64번 쓸어요', say: ['광장은 내가 지킨다!', '쓱싹쓱싹~', '분수 앞은 늘 반짝반짝', '발밑 조심해요!'] },
    balloon: { m: 'puff', st: 1, name: '풍선 장수', prop: 'balloons', bio: '바람 부는 날엔 같이 날아가요', say: ['풍선 하나 어때요?', '오늘은 별 모양이 인기예요', '둥실둥실~', '날아가지 않게 꼭 잡아요!'] },
    cafe: { m: 'cupcat', st: 2, name: '카페 냥', prop: 'cup', go: ['cafe', '☕ 커피바 가기'], bio: '커피바에서 배워 온 라떼를 팔아요', say: ['따뜻한 라떼 나왔어요~', '커피바에서 배워 왔지요', '오늘도 2048 한 판?', '냥!'], wet: ['비 오는 날엔 핫초코냥'], snow: ['눈 오는 날엔 핫초코냥'] },
    waffle: { m: 'waffle', st: 2, name: '와플집 주인', bio: '과자집에서 아침마다 와플을 구워요', say: ['갓 구웠어요!', '시럽 많이 드릴까요?', '탄 건 제가 먹었어요', '하트 모양이 제일 맛있어요'] },
    cake: { m: 'cake', st: 1, name: '케이크 배달부', bio: '배달 중에 딸기를 자꾸 먹어요', say: ['딸기 케이크 배달이요!', '딸기는… 오는 길에…', '생일인 분 계세요?'] },
    grandpa: { m: 'grandpa', st: 2, name: '고물상 할배', bio: '못 쓰는 타일을 모아요', say: ['고물 삽니다~', '깨진 타일도 받아!', '이래 봬도 새 수레야', '비켜 비켜, 지나간다!'] },
    mole: { m: 'drillmole', st: 1, name: '두더지 반장', bio: '광장 돌바닥 공사를 맡았어요', say: ['여기 공사 중!', '돌 하나가 삐뚤어졌네', '안전모 썼어?', '땅속은 조용해서 좋아'] },
    boba: { m: 'boba', st: 2, name: '버블티 장수', bio: '펄 개수를 하나하나 세요', say: ['펄 추가할래?', '64알 넣었어요', '잘 흔들어 드세요~'] },
    sparrow: { m: 'sparrows', st: 1, name: '참새 소대', n: 3, bio: '셋이서 광장을 행진해요', say: ['하나, 둘, 짹!', '줄 맞춰!', '이상 없음, 짹!', '간식 시간은 언제입니까!'] },
    snail: { m: 'tiresnail', st: 1, name: '느긋한 달팽이', bio: '어제 출발해서 이제 도착했어요', say: ['천천히~', '광장 한 바퀴에 사흘', '서두르면 놓쳐요'] },
    pigeon: { m: 'pigeon', st: 1, name: '광장 비둘기', bio: '가만히 있으면 석상인 줄 알아요', say: ['구구.', '구구구?', '빵 있어요?'] },
    ramen: { m: 'ramen', st: 2, name: '라멘집', bio: '밤에만 여는 포장마차예요', say: ['한 그릇 하고 가!', '국물이 끝내줘!', '면은 꼬들꼬들하게?', '어서 옵쇼!'], snow: ['눈 오는 날엔 라멘이지!'] },
    sukiyaki: { m: 'sukiyaki', st: 2, name: '전골집', bio: '라멘집이 쉬는 날 문을 열어요', say: ['보글보글~', '오늘 라멘집은 쉬는 날!', '고기 먼저 드세요'], snow: ['눈 오는 날엔 전골이지!'] },
    piano: { m: 'pianogator', st: 2, name: '피아노 악어', awake: 1, bio: '분수 앞 밤 공연의 피아노를 맡아요', say: ['♪ ♬', '신청곡 받아요', '건반이 내 등에 있지', '♩ ♪ ♩'] },
    guitar: { m: 'guitarape', st: 2, name: '기타 오랑이', awake: 1, bio: '앙코르를 부르면 끝나지 않아요', say: ['한 곡 더!', '소리 질러~!', '♬ ♬', '다음 곡은 발라드'] },
    film: { m: 'filmghost', st: 2, name: '밤 극장 사회자', awake: 1, bio: '오늘 밤의 공연을 소개해요', say: ['신사 숙녀 몬스터 여러분!', '오늘의 상영작은 2048', '박수 주세요!'] },
    magic: { m: 'hellmage', st: 1, name: '꼬마 마술사', awake: 1, bio: '카드 마술을 연습 중이에요', say: ['카드 한 장 골라 봐', '짜잔! …어?', '비둘기가 어디 갔지?'] },
    fortune: { m: 'yokaigran', st: 2, name: '점술 할멈', awake: 1, fortune: 1, bio: '하루에 한 번 운세를 봐 줘요', say: ['운세 볼래?', '흠… 보인다, 보여', '복채는 안 받아'] },
    patrol: { m: 'rabbitcop', st: 1, name: '야간 순찰', awake: 1, bio: '모두 잠든 새벽에도 광장을 지켜요', say: ['이상 무!', '밤길 조심하세요', '수상한 타일 없음!', '졸리지 않습니다…'] },
    umbrella: { m: 'ironbrella', st: 2, name: '우산 장수', bio: '비 오는 날에만 나타나요', say: ['우산 있어요!', '제가 바로 우산이에요', '젖기 전에 이리 와요'] },
    frog: { m: 'droplet', st: 2, name: '신난 개구리', bio: '비 소식을 가장 먼저 알아요', say: ['비다 비!', '첨벙!', '웅덩이는 다 내 거야', '더 와라~!'] },
    yam: { m: 'yamsanta', st: 2, name: '군고구마 장수', bio: '눈 오는 날 자루를 메고 와요', say: ['따끈따끈~', '호호 불어 드세요', '반 나눠 먹으면 더 맛있어'] },
    snowman: { m: 'snowking', st: 2, name: '눈사람 대장', bio: '눈이 그치면 어디론가 떠나요', say: ['눈싸움 하자!', '자, 받아라!', '따뜻한 건 사양할게', '오늘은 내 날이야'] },
    pengu: { m: 'penguin', st: 1, name: '신난 펭귄', bio: '눈만 오면 배로 미끄러져요', say: ['미끄럼 탈 사람!', '쭈우욱~', '하나도 안 추워'] },
    icebear: { m: 'icebear', st: 1, name: '빙수 곰', bio: '눈으로 빙수를 만들어 줘요', say: ['팥 올려 드려요?', '방금 내린 눈이에요', '시원~하다'] },
    ghost: { m: 'ghostdoll', st: 1, name: '안개 속 인형', bio: '안개가 끼면 슬쩍 나와요', say: ['…안녕?', '나 보여?', '길 잃었어?'] },
    trader: { m: 'scorpion', st: 2, name: '교환소 상인', go: ['trade', '🎪 교환소 들어가기'], bio: '친구와 몬스터를 바꾸는 가게를 해요', say: ['바꿀 거 있나?', '좋은 물건 들어왔어', '구경은 공짜야'] },
    dumpling: { m: 'dumpling', st: 2, name: '만두 형제', bio: '형은 찌고 동생은 먹어요', say: ['한 판 드실래요?', '형, 또 먹었어?', '김 조심하세요!'] },
    coin: { m: 'coingent', st: 2, name: '동전 신사', go: ['shop', '🛒 상점 가기'], bio: '골드 이야기를 하면 끝이 없어요', say: ['골드는 돌고 돌지', '오늘 시세가 좋군', '낭비는 금물이라네'] },
    claw: { m: 'clawking', st: 1, name: '뽑기 기계', go: ['mon', '🥚 알뽑기 하러 가기'], bio: '알뽑기가 부러운 뽑기 기계예요', say: ['한 번만 더!', '아깝다~!', '집게가 좀 헐거워요'] },
    ant: { m: 'thiefant', st: 2, name: '보따리 개미', bio: '보따리 속은 아무도 몰라요', say: ['이거? 산 거야!', '무겁다 무거워', '비밀인데… 비밀이야'] },
    burger: { m: 'burger', st: 2, name: '햄버거 사장', bio: '시장에서 가장 바쁜 사장님이에요', say: ['회의 중입니다', '세트로 하시죠', '시간은 치즈야'] },
    fire: { m: 'firemonkey', st: 1, name: '불지기 원숭이', awake: 1, bio: '모닥불이 꺼지지 않게 지켜요', say: ['장작 더!', '고구마 넣어 둘까?', '불은 내가 볼게, 쉬어'], wet: ['비 와도 내 불은 안 꺼져!'] },
    bear: { m: 'bear', st: 1, name: '이불 쓴 곰', bio: '모닥불 앞에서 겨울을 나요', say: ['…따뜻해', '5분만 더…', '이불 밖은 위험해'] },
    story: { m: 'panda', st: 2, name: '이야기꾼 판다', bio: '이 세상의 옛이야기를 들려줘요', tale: 1, say: ['옛날 옛적에…', '이리 앉아 봐', '이건 진짜 이야기야'] },
    mochi: { m: 'mochi', st: 1, name: '소풍 온 모찌', bio: '도시락을 싸서 놀러 왔어요', say: ['김밥 먹을래?', '돗자리는 넓어요', '말랑말랑~'] }
  };
  const FORT = ['큰 숫자는 구석에 두면 복이 와요', '오늘은 2048이 두 번 웃어요', '왼쪽으로 가면 귀인을 만나요', '서두르면 4가 나와요. 천천히!', '잃어버린 512가 돌아올 운이에요', '친구에게 듀얼을 걸기 좋은 날', '알에서 반가운 얼굴이 나올지도', '오늘 간식 운이 아주 좋아요',
    '커피바에서 좋은 소식을 들어요', '한 판 쉬어 가면 기록이 보여요', '빈칸 하나가 큰 복을 불러요', '대표 몬스터를 쓰다듬으면 힘이 나요', '오른쪽 아래가 행운의 자리예요', '새 몬스터와 눈이 마주칠 운!'];
  const TALE = ['처음엔 이 세상에 2 두 마리뿐이었대. 둘이 껴안아 4가 됐고, 그게 첫 몬스터였지.', '분수의 물은 별똥별이 녹은 거야. 그래서 소원을 들으면 반짝이지.', '떠 있는 섬들은 원래 한 덩어리였어. 거인이 재채기를 하기 전까지는.', '결투장의 첫 챔피언은 64 슬라임이었대. 64번 지고 65번째에 이겼지.', '알은 따뜻한 이야기를 들으면 빨리 깨어난단다. 그러니 자주 말을 걸어 줘.'];

  // 지금 이 동네에 누가 있는지 → [{ id, x, d, roam, left, tagD(이름표만 앞쪽 자리에) }]. x 왼쪽 0 ~ 오른쪽 1, d 앞 0 ~ 뒤 1. ny = 새해 장식 중 (분수 앞에 숫자 타일)
  function cast(town, tm, k, ny) {
    const night = tm === 'dusk' || tm === 'night', wet = isWet(k), snow = k === 'snow', out = [];
    const put = (id, x, d, w, left, tagD) => { if (id) out.push({ id, x, d, tagD, roam: w ? [x - w, x + w] : w === 0 ? [x, x] : null, left }); };
    if (town === 'market') {
      put('trader', 0.14, 0.78, 0.02); put(daily('m1', ['dumpling', 'burger']), 0.39, 0.82, 0.03);
      put(wet ? 'umbrella' : snow ? 'yam' : 'coin', 0.66, 0.8, 0.03); put('claw', 0.9, 0.7, 0); put(wet ? 'frog' : snow ? 'pengu' : 'ant', 0.5, 0.4);
    } else if (town === 'camp') {
      put('fire', 0.33, 0.42, 0); put('bear', 0.69, 0.42, 0, true); put('story', 0.87, 0.72, 0.01, true);
      put(wet ? 'frog' : snow ? 'snowman' : k === 'fog' ? 'ghost' : night ? '' : 'mochi', 0.2, 0.16, 0);
    } else {
      if (snow) put('yam', 0.17, 1, 0.015); else if (night) put(daily('l1', ['ramen', 'ramen', 'sukiyaki']), 0.21, 0.97, 0, false, 0.7); else put(daily('l1', ['waffle', 'cake']), 0.17, 1, 0.015);
      if (!night || wet || snow) put('cafe', 0.37, 0.94, 0.015);
      if (night && !wet && !snow) { const duo = daily('c', [['piano', 'guitar'], ['piano', 'guitar'], ['film', 'magic']]), d = ny ? 0.68 : 0.84; put(duo[0], 0.41, d, 0); put(duo[1], 0.59, d, 0, true); }
      if (wet) put('umbrella', 0.71, 0.9, 0.02); else if (snow) put('snowman', 0.71, 0.9, 0.02); else if (!night) put(daily('r1', ['sweep', 'grandpa', 'mole']), 0.67, 0.9, 0.02);
      if (snow) put('icebear', 0.9, 0.92, 0.01); else if (night) put('fortune', 0.88, 0.9, 0, true); else if (!wet) put(daily('r2', ['balloon', 'boba']), 0.9, 0.93, 0.01);
      put(wet ? 'frog' : snow ? 'pengu' : night ? 'patrol' : k === 'fog' ? 'ghost' : daily('w', ['sparrow', 'sparrow', 'snail', 'pigeon']), 0.5, 0.45);
    }
    return out;
  }
  // 바닥에 놓는 물건 → 몬스터가 피해 설 자리 [{ x, d, w }]
  function furnish(scene, town, who, at) {
    const put = (cls, x, d) => { const i = el('i', 'mwp mwp--' + cls); i.setAttribute('aria-hidden', 'true'); i.style.left = x * 100 + '%'; i.style.bottom = at.bottom(d) + '%'; i.style.zIndex = String(cls === 'mat' ? 36 : at.z(d)); scene.appendChild(i); };
    if (town === 'camp') {
      const g = el('i', 'mwp-glow'); g.setAttribute('aria-hidden', 'true'); scene.appendChild(g);
      put('fire', 0.51, 0.3); put('log', 0.33, 0.35); put('log', 0.69, 0.35); put('mat', 0.17, 0);
      return [{ x: 0.51, d: 0.3, w: 0.2 }, { x: 0.33, d: 0.35, w: 0.15 }, { x: 0.69, d: 0.35, w: 0.15 }];
    }
    if (town === 'plaza' && who.some((r) => r.id === 'ramen' || r.id === 'sukiyaki')) { put('stall', 0.21, 0.74); return [{ x: 0.21, d: 0.74, w: 0.25 }]; }   // 주인은 판매대 뒤에 서요
    return [];
  }
  function lineOf(r, k, extra) { const w = isWet(k) ? r.wet : k === 'snow' ? r.snow : null; return any([...r.say, ...(w ? [...w, ...w] : []), ...(extra || [])]); }
  // 주민을 누르면 아래 카드에 더 보여 줄 글 (점술 할멈 운세 · 판다 옛이야기)
  const moreOf = (r) => r.fortune ? `🔮 오늘의 운세: ${FORT[hash(dayKey() + ((window.AppCloud && window.AppCloud.uid) || 'me')) % FORT.length]}` : r.tale ? `📖 ${daily('tale', TALE)}` : '';
  // 친구 몬스터가 인사할 때 가끔 하는 날씨 말풍선
  const chirp = (k) => (isWet(k) ? any(['☔', '첨벙!', '💧']) : k === 'snow' ? any(['❄', '눈이다!', '☃']) : k === 'fog' ? '…?' : '');

  // ============ 섬 지도 (광장 그림 아래, index.html #plazaNav) ============
  const ON_ISLE = { egg: ['roo', 2], maze: ['mushroom', 1], arena: ['bunny', 2], market: ['scorpion', 2], plaza: ['cupcat', 2], camp: ['bear', 1], port: ['eaglepilot', 1], lib: ['paperbird', 2], home: null };
  function map(nav, here) {
    nav.querySelectorAll('.mwi').forEach((b) => {
      const id = b.dataset.isle, on = here === id;
      b.classList.toggle('mwi--here', on); if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
      const old = b.querySelector('.mwi__mon');
      if (id === 'home') {   // 내 집에는 내 대표 몬스터
        const c = window.AppGold && M().compOf(window.AppGold.ownedList()), key = c ? c.m.id + c.stage : '';
        if (old && old.dataset.k === key) return;
        if (old) old.remove(); if (!c) return;
        const n = el('i', 'mwi__mon'); n.dataset.k = key; n.appendChild(M().sprite(c.m, c.stage, 1, 'idle', true)); b.querySelector('.mwi__img').after(n); return;
      }
      if (old) return;
      const [m, st] = ON_ISLE[id], n = el('i', 'mwi__mon'); n.appendChild(M().sprite(M().monOf(m), st, 1, 'idle', true)); b.querySelector('.mwi__img').after(n);
    });
  }
  function badge(btn, txt) { if (!btn) return; let e = btn.querySelector('.mwi__hot'); if (!txt) { if (e) e.remove(); return; } if (!e) { e = el('em', 'mwi__hot'); btn.appendChild(e); } e.textContent = txt; }

  // ============ 화면마다 주인장 (index.html .mwhost) ============
  const owned = () => (window.AppGold ? window.AppGold.ownedList() : []);
  const HOSTS = {
    arena: { m: 'bunny', st: 2, name: '심판 깡총펀치', say() {
      const r = window.AppArena && window.AppArena.rank && window.AppArena.rank(), out = ['몸 풀고 시작하자!', '타입 상성 잊지 마!', '끝까지 포기하지 마!'];
      const me = window.AppCloud && window.AppCloud.uid, v = r && me && r.get(me);
      if (v && r.size > 1) { const n = [...r.values()].filter((x) => x.r > v.r).length + 1; out.unshift(n === 1 ? '지금 1등이야! 지켜 내자!' : `지금 ${n}등! 더 올라가 볼까?`); }
      return out; } },
    dispatch: { m: 'eaglepilot', st: 1, name: '기장 독수리', say() {
      const st = M().parse(owned()), n = Object.keys(st.trips).length, back = window.AppDispatch ? window.AppDispatch.back() : 0, w = weather.now();
      if (back) return ['다녀왔어! 짐부터 풀어 봐.', '무사히 도착했습니다!'];
      return [n ? `${n}팀이 하늘을 날고 있어.` : '어디까지 태워 줄까?', w && isWet(w.k) ? '비가 와도 비행기는 뜬다!' : w && w.k === 'snow' ? '눈길보단 하늘길이지!' : '오늘 바람이 딱 좋아!', '안전띠 맸지?']; } },
    mondex: { m: 'paperbird', st: 2, name: '사서 종이학', say() {
      const have = Object.keys(M().parse(owned()).mons).length, left = M().MONS.length - have;
      return [left ? `아직 ${left}쪽이 비어 있어요.` : '도감을 다 채우셨네요!', '책장은 살살 넘겨 주세요.', '조용히… 책이 자고 있어요.']; } },
    mon: { m: 'roo', st: 2, name: '알지기 캥거루', say() {
      const st = M().parse(owned()), left = M().PITY - st.pity, any1 = Object.keys(st.mons).length;
      return any1 ? [left <= 10 ? `${left}번 안에 영웅 이상이 나와요!` : '알은 품을수록 따뜻해요.', '방금 알이 꿈틀했어요!', '주머니에 하나 더 있을지도?'] : ['첫 알은 선물이에요!']; } }
  };
  const lastSay = {};
  function host(id) {
    const box = document.querySelector(`.mwhost[data-host="${id}"]`), h = HOSTS[id]; if (!box || !h || !M()) return;
    let q = box.querySelector('.mwhost__q');
    if (!q) {
      const b = el('button', 'mwhost__mon'); b.type = 'button'; b.setAttribute('aria-label', h.name + '에게 말 걸기');
      b.appendChild(M().sprite(M().monOf(h.m), h.st, 1, 'idle')); b.addEventListener('click', () => host(id));
      q = el('p', 'mwhost__q'); q.setAttribute('aria-live', 'polite'); q.appendChild(el('b', '', h.name)); q.appendChild(el('span')); box.appendChild(q); box.appendChild(b); lastSay[id] = -1;
    }
    const list = h.say(); lastSay[id] = (lastSay[id] + 1) % list.length; q.querySelector('span').textContent = list[lastSay[id]];
  }
  window.addEventListener('screenchange', (e) => { if (HOSTS[e.detail]) { lastSay[e.detail] = -1; host(e.detail); } if (e.detail === 'home') weather.load(); });

  window.AppWorld = { weather, drawWeather, TOWNS, whereIs, RES, cast, furnish, lineOf, moreOf, chirp, map, badge, host, _debug: { fake(code, temp) { fake = code == null ? null : { t: Date.now(), code, temp }; }, kindOf } };
})();
