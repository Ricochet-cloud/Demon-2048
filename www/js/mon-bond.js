// 파티 궁합 (12/23) — 같은 무리 몬스터를 파티에 함께 넣으면 받는 보너스. 파티 바꾸기 창(monster.js)과 결투장(arena.js)이 같이 써요
// 규칙: 파티 4마리 가운데 같은 무리가 2마리면 작은 궁합, 3마리부터 큰 궁합. 그 무리에 일반·고급이 1마리는 있어야 완성, 한 번에 최대 MAX 개
// 새 몬스터를 MONS 에 넣을 때 어울리는 무리(보통 1~2곳)에 id 를 넣어요
(() => {
  'use strict';
  const MAX = 2;
  // 보너스 종류: [2마리, 3마리]. 파티 전체가 받아요
  const KIND = {
    atk: { name: '공격', v: [0.04, 0.08], txt: (v) => `공격 +${v}%` },
    def: { name: '방어', v: [0.04, 0.08], txt: (v) => `받는 피해 -${v}%` },
    hp: { name: '체력', v: [0.04, 0.08], txt: (v) => `체력 +${v}%` },
    regen: { name: '회복', v: [0.004, 0.008], txt: (v) => `5초마다 체력 ${v}% 회복` },
    first: { name: '첫 공격', v: [0.35, 0.70], txt: (v) => `나올 때 첫 공격 +${v}%` },
  };
  // 무리 안에서 약한 등급일수록 힘이 나요 (전투력 배율, 궁합이 여러 개여도 한 번만)
  const LIFT = { n: 0.10, a: 0.07, r: 0.04 };
  // [id, 이름, 보너스, 한마디, 몬스터들]
  const LIST = [
    ['meal', '든든한 한 끼', 'hp', '배부르면 안 쓰러져요', 'skewer sukiyaki curry burger ramen tengu yamsanta dumpling hotpot boarbandit'],
    ['sweet', '디저트 카페', 'regen', '단것 먹고 기운 내요', 'cupcat cake matcha boba waffle jellydragon icebear peachdevil'],
    ['garden', '초록 정원', 'regen', '햇볕 쬐며 쉬어요', 'acorn mushroom coconut sunlion scarecrow matcha lotus bamboo cactus appledragon camel emberdeer stonefoot jangseung sansin poisonking kushinada shubnig'],
    ['squish', '말랑말랑 클럽', 'def', '때려도 푹신해요', 'slime64 puff tarslime mud mochi tissue yarnling jellydragon toad fleshwall'],
    ['house', '집안 살림살이', 'hp', '오래 써도 튼튼해요', 'tissue yarnling sneaker paperbird remotedog ironbrella hauntroom chandelier perfume scrubtowel powerstrip'],
    ['cats', '고양이 낮잠 모임', 'first', '자다가 냥펀치', 'cupcat chonkcat blackcat tiger timecat tigersage blacktiger blacklion'],
    ['dogs', '멍멍 산책단', 'first', '먼저 달려 나가요', 'remotedog wolf neonhound bonedog wolfhunter fox gumiho tindalos'],
    ['paws', '작은 앞발 모임', 'first', '작아도 재빨라요', 'raccoon bunny hotrodrat drillmole rabbitcop glider casinobunny roo hamsterdoc otter'],
    ['apes', '바나나 원정대', 'atk', '바나나 앞에선 진심', 'banana firemonkey cloudmonkey guitarape jailgorilla gorilla'],
    ['gym', '주먹 체육관', 'atk', '운동은 같이 해야죠', 'mochi panda tissue bunny tiger bear sandmuscle zebra stickman mannequin ladybug wildboy asura dumpling muaythai scrubtowel roo stitchgiant kappa'],
    ['blade', '칼잡이 도장', 'atk', '칼 가는 소리가 척척', 'skewer rooster bamboo ronin lazysword cursedsword mantis stagsamurai assassin cheonma eclipsequeen susanoo kusanagi trueknight'],
    ['knights', '성 지키는 사람들', 'def', '방패를 나란히 세워요', 'skull mushroom mossknight cupcat princess maid fallknight dullahan dragonqueen paladin soldier jangseung trueknight chess'],
    ['loot', '보물 사냥단', 'atk', '보물 앞에선 한마음', 'thiefant raccoon coingent mimic gangster scorpion cybercrow pirate clawking absorber techgoblin boarbandit hyena shuten'],
    ['sea', '깊은 바다', 'hp', '물 만난 친구들', 'droplet mermaid starfish octomech bonefish zombieshark manta sawshark obsidcrab leviathan pirate seagod pearlshell blackkoi shrimp susanoo cthulhu otter'],
    ['swamp', '늪과 비늘', 'def', '비늘이 단단해요', 'mud toad gemturtle pianogator soccerlizard steamdino lavadino orochi kappa'],
    ['dragons', '용의 핏줄', 'atk', '용끼리는 통해요', 'droplet appledragon jellydragon dragon inkdragon sonicdragon dragonqueen leviathan whitedragon skydragon orochi blackkoi hotpot gemdragon'],
    ['birds', '하늘 깃털단', 'first', '위에서 먼저 내려와요', 'ostrich pigeon sparrows paperbird penguin swallow flamingo rooster tengu peacock cybercrow phoenix muaythai eaglepilot featherwar yatagarasu'],
    ['bugs', '곤충 채집통', 'def', '껍데기를 맞대요', 'butterfly thiefant bee beetle mantis jewelqueen ladybug dreammoth speakermoth stagsamurai flylord chilibomber'],
    ['ghosts', '유령의 집', 'regen', '밤새 깨어 있어요', 'sneaker skull ghostdoll hauntroom yokaigran mannequin filmghost talmask crtghost chandelier maskghost invisible mummy bonerider dokfire redmoon redlily deathknight izanami gashadokuro hastur reaper'],
    ['lab', '로봇 연구소', 'hp', '예비 부품이 넉넉해요', 'raccoon remotedog robot brickman ironbrella octomech scrapgenius ranger analogpc clawking invisible stitchgiant techgoblin hamsterdoc deathknight powerstrip'],
    ['garage', '부릉부릉 차고', 'first', '시동은 벌써 걸렸어요', 'tiresnail yamsanta grandpa hotrodrat windrhino drillmole steamdino pinkgoblin eaglepilot bonerider chilibomber'],
    ['magic', '별빛 마법 학회', 'atk', '주문을 같이 외워요', 'boba ghostdoll cloudmonkey blackcat sage hellmage genie ironlord mudang gravqueen tigersage poisonking tsukuyomi nyarla'],
    ['heaven', '구름 위 합창단', 'regen', '노래로 기운을 줘요', 'pigeon paperbird cloudmonkey seraph hopebringer gateangel creator seraphant wishbell pearlshell mudang kirin haetae sansin gemdragon amaterasu'],
    ['devils', '마왕성 야근조', 'atk', '퇴근하려면 이겨야 해요', 'tarslime mimic yokaigran imp succubus batmask virus dokkaebi peachdevil fallknight flylord darkness bloodfiend mummy fleshwall redmoon absorber redlily blacklion izanami shuten reaper'],
    ['fire', '모닥불 둘레', 'regen', '불 쬐면 피로가 풀려요', 'curry yamsanta firemonkey flamingo opalflame emberdeer lavadino phoenix pegasus dokfire shrimp amaterasu yatagarasu redsheep'],
    ['winter', '겨울 나라', 'def', '꽁꽁 얼어 단단해요', 'snowking icebear penguin icegolem frostarm yukionna'],
    ['space', '우주 정거장 승무원', 'hp', '우주복이 든든해요', 'puff spaceclimber gravgoat dreammoth sage maze starwhale earth chimera roo gravqueen eclipsequeen tsukuyomi yogsothoth'],
    ['puzzle', '퍼즐 동호회', 'hp', '조각이 딱 맞아요', 'slime64 coingent brickman golem citygolem maze stonefoot yogsothoth chess'],
    ['band', '시끌벅적 밴드', 'first', '첫 박자부터 크게', 'mermaid sparrows pianogator guitarape speakermoth sonicdragon wishbell mudang raijin'],
    ['circus', '유랑 서커스', 'first', '깜짝 등장이 특기', 'coingent butterfly zebra pierrot talmask sunyoyo emotion casinobunny hellmage clawking nyarla'],
    ['myth', '여덟 구름 신화', 'atk', '원수도 오늘은 한편', 'susanoo amaterasu izanami kushinada tsukuyomi raijin shuten kusanagi gashadokuro yukionna yatagarasu kappa orochi tengu gumiho'],
    ['abyss', '심연의 부름', 'hp', '같은 꿈을 꾸고 있어요', 'cthulhu yogsothoth shubnig nyarla hastur tindalos tarslime fleshwall mimic virus leviathan darkness'],
  ].map(([id, name, k, say, ms]) => ({ id, name, k, say, ms: ms.split(' ') }));

  const pct = (x) => Math.round(x * 1000) / 10;
  const bonusTxt = (b, lv) => KIND[b.k].txt(pct(KIND[b.k].v[lv - 1]));
  const LOW = { n: 1, a: 1 };
  const gradeOf = (id) => { const m = window.AppMonster && window.AppMonster.monOf(id); return m ? m.g : ''; };
  const of = (id) => LIST.filter((b) => b.ms.includes(id));
  // ids(파티 몬스터 id, 최대 4) → { on: [{ b, lv, ids }], near: [{ b, lv, need: 'low'|'more', ids }] }
  //  on = 켜진 궁합(센 것부터 최대 MAX), near = 한 마리만 더 있으면 되는 궁합(다음 단계 포함)
  function check(ids) {
    const on = [], near = [];
    LIST.forEach((b, i) => {
      const got = ids.filter((x) => b.ms.includes(x)), low = got.some((x) => LOW[gradeOf(x)]), n = got.length;
      if (n >= 2 && low) { const lv = n >= 3 ? 2 : 1; on.push({ b, lv, ids: got, i }); if (lv === 1) near.push({ b, lv: 2, ids: got, need: 'more' }); }
      else if (n === 1 || (n >= 2 && !low)) near.push({ b, lv: n >= 2 ? 2 : 1, ids: got, need: low ? 'more' : 'low' });
    });
    on.sort((x, y) => y.lv - x.lv || x.i - y.i);
    return { on: on.slice(0, MAX), off: on.slice(MAX), near };
  }
  // 전투에 쓰는 합계: { atk, def, hp, regen, first, lift: { id: 배율 } }
  function sum(ids) {
    const out = { atk: 0, def: 0, hp: 0, regen: 0, first: 0, lift: {}, on: check(ids).on };
    out.on.forEach((x) => { out[x.b.k] += KIND[x.b.k].v[x.lv - 1]; x.ids.forEach((id) => { out.lift[id] = LIFT[gradeOf(id)] || 0; }); });
    return out;
  }

  // ============ 화면 조각 ============
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // 켜진 궁합 한 줄 (결투장 체력 카드·로비)
  function chips(ids, cls) {
    const on = check(ids).on; if (!on.length) return null;
    const box = el('div', 'mbond__chips' + (cls ? ' ' + cls : ''));
    on.forEach((x) => { const c = el('span', 'mbond__chip mbond__chip--' + x.b.k + (x.lv > 1 ? ' big' : '')); c.appendChild(el('b', '', x.b.name)); c.appendChild(document.createTextNode(' ' + bonusTxt(x.b, x.lv))); box.appendChild(c); });
    return box;
  }
  // 파티 바꾸기 창의 궁합 칸. o = { ids: 파티, have: 넣을 수 있는 몬스터 id 들, sel: 거르는 중인 무리 id, pick(무리 id), face(id) → 작은 그림 }
  function panel(o) {
    const r = check(o.ids), box = el('div', 'mbond');
    const head = el('div', 'mbond__head'); head.appendChild(el('b', '', '파티 궁합')); head.appendChild(el('small', '', `한 번에 ${MAX}개까지`)); box.appendChild(head);
    r.on.forEach((x) => {
      const row = el('div', 'mbond__on mbond__chip--' + x.b.k); row.appendChild(el('i', 'mbond__lv', `${Math.min(3, x.ids.length)}마리`));
      const t = el('div'); t.appendChild(el('b', '', x.b.name)); t.appendChild(el('small', '', x.b.say)); row.appendChild(t);
      row.appendChild(el('em', '', bonusTxt(x.b, x.lv))); box.appendChild(row);
    });
    const lift = r.on.length ? ['n', 'a', 'r'].filter((g) => r.on.some((x) => x.ids.some((id) => gradeOf(id) === g))) : [];
    if (lift.length) box.appendChild(el('p', 'mbond__lift', '무리 안 ' + lift.map((g) => `${{ n: '일반', a: '고급', r: '희귀' }[g]} +${pct(LIFT[g])}%`).join(' · ') + ' 전투력'));
    // 한 마리만 더: 가진 몬스터로 채울 수 있는 것만, 큰 궁합이 되는 것 먼저
    const rows = r.near.map((x) => Object.assign({ c: x.b.ms.filter((id) => o.have.includes(id) && !o.ids.includes(id) && (x.need === 'more' || LOW[gradeOf(id)])) }, x))
      .filter((x) => x.c.length).sort((a, b) => b.lv - a.lv || b.c.length - a.c.length);
    if (rows.length) box.appendChild(el('small', 'mbond__sub', '한 마리만 더 있으면'));
    rows.slice(0, 3).forEach((x) => {
      const b = el('button', 'mbond__near' + (o.sel === x.b.id ? ' on' : '')); b.type = 'button';
      const t = el('div'); t.appendChild(el('b', '', x.b.name)); t.appendChild(el('small', '', bonusTxt(x.b, x.lv))); b.appendChild(t);
      const f = el('span', 'mbond__faces'); x.c.slice(0, 3).forEach((id) => f.appendChild(o.face(id))); if (x.c.length > 3) f.appendChild(el('small', '', '+' + (x.c.length - 3))); b.appendChild(f);
      b.addEventListener('click', () => o.pick(o.sel === x.b.id ? '' : x.b.id)); box.appendChild(b);
    });
    if (!r.on.length && !rows.length) box.appendChild(el('p', 'mbond__lift', '같은 무리 몬스터를 2마리 넣으면 궁합이 켜져요'));
    return box;
  }
  window.AppBond = { chips, panel, LIST, KIND, LIFT, MAX, of, check, sum, bonusTxt };
})();
