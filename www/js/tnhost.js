// 토너먼트 사회자 — 대회 상황(모집·대진·점수·마감·우승)을 보고 신나게 중계해요
// - 멘트는 여기 적힌 문장 틀에서 골라요 (AI·서버·저장 없음). 같은 상황이면 모든 사람 화면에서 같은 멘트가 나와요
// - 사회자 이름·사진은 바로 아래 HOST 에서 바꿔요. 사진은 images/tn-host.svg 를 같은 이름으로 덮어쓰거나, img 경로를 다른 파일로 바꾸면 돼요
// - 문장을 늘리려면 아래 T 에 줄을 추가해요. {W}=이긴 사람 {L}=진 사람 {ws}/{ls}=점수 {d}=점수 차 {x}/{y}=선수 {k}=경기 이름
(() => {
  'use strict';

  const HOST = { name: '사회자 번개', img: 'images/tn-host.svg' };
  const DAY = 24 * 3600e3, NEAR = 3 * 3600e3, BOT_SCORE = 10000;
  const NEXT = { a: 's1', c: 's1', b: 's2', d: 's2', s1: 'f', s2: 'f' };
  const isBot = (u) => /^bot\d$/.test(String(u || ''));

  const T = {
    reg: [
      ['아직 아무도 없어요!', '참가자를 기다리는 중! 문을 활짝 열어 뒀습니다!'],
      ['첫 번째 선수 입장!!! 열기가 벌써 후끈합니다!', '1번 선수 등장! 이제 시작이에요!'],
      ['두 번째 선수 입장!!! 슬슬 분위기가 달아오르네요!', '2명 모였습니다! 아직 4자리 남았어요!'],
      ['세 번째 선수 입장!!! 반이 찼습니다!', '3명! 절반이 모였어요! 다들 어서 오세요!'],
      ['네 번째 선수 입장!!! 대진표가 눈앞에 보입니다!', '4명 확보! 두 자리만 더!'],
      ['다섯 번째 선수 입장!!! 이제 단 한 자리!!!', '한 자리 남았습니다!!! 마지막 주인공은 누구일까요!'],
      ['6명 전원 집결!!! 곧 대진 추첨이 시작됩니다!', '모두 모였습니다!!! 추첨 준비!']
    ],
    start: ['대진 추첨 완료!!! 부전승은 {b0}님, {b1}님! 1라운드는 {a0} 대 {a1}, 그리고 {b2} 대 {b3}! 불꽃 튀는 승부가 시작됩니다!',
      '추첨이 끝났습니다!!! {b0}님과 {b1}님은 부전승으로 한숨 돌리고, 1라운드는 {a0} 대 {a1}, {b2} 대 {b3}!'],
    start8: ['대진 추첨 완료!!! 1라운드는 {a0} 대 {a1}, {b0} 대 {b1}! 그리고 {c0}님과 {d0}님은 토너먼트봇에게 도전합니다! 봇의 {bs}점을 넘어야 올라가요!!!',
      '추첨이 끝났습니다!!! {a0} 대 {a1}, {b0} 대 {b1}! 봇의 벽에 도전하는 건 {c0}님과 {d0}님! {bs}점을 넘지 못하면 봇이 올라갑니다!!!'],
    botBeat: ['{W}님 {ws}점!!! 봇의 {bs}점을 넘었습니다!!! 사람의 힘을 보여 줬어요!', '돌파!!! {W}님이 {ws}점으로 {L}의 {bs}점 벽을 넘었습니다!!!'],
    botWin: ['{L}님 {ls}점... 봇의 {bs}점 벽을 넘지 못했습니다!!! 봇이 올라갑니다!!!', '무릎 꿇었습니다!!! {L}님 {ls}점으로 {W}에게 패배!!! 봇이 {bs}점 벽을 지켜냈어요!'],
    botAway: ['{L}님이 도전하지 않아 {W}이 그대로 올라갑니다!!! 마감 종료!', '마감!!! {L}님은 끝내 나타나지 않았고 {W}이 부전승으로 올라갑니다!'],
    botChamp: ['믿을 수 없어요!!! {W}이 끝까지 올라가 우승했습니다!!! 이번에는 우승자가 없어요!!!', '로봇의 반란!!! {W}이 모든 사람을 제치고 정상에 섰습니다!!!'],
    warnBot: ['{x}님, {y}에게 아직 도전하지 않았어요!!! 마감까지 {h}시간!!!', '시간이 없어요!!! {x}님, 봇이 기다립니다! 마감 {h}시간 전!!!'],
    win: ['{W}님 {ws}점 대 {L}님 {ls}점!!! {W}님이 {k}를 가져갑니다!', '{k} 종료!!! {W}님이 {ws}점으로 {L}님을 꺾었습니다!', '점수 나왔습니다!!! {ws}점 대 {ls}점, 승자는 {W}님!!!'],
    close: ['이럴 수가!!! 단 {d}점 차!!! {W}님이 간발의 차로 {k}를 잡았습니다!', '숨 막히는 접전!!! {W}님 {ws}점, {L}님 {ls}점!!! 딱 {d}점 차이였어요!'],
    big: ['압도적!!! {W}님이 {ws}점 대 {ls}점으로 {L}님을 완전히 누르고 {k}를 가져갑니다!', '이건 학살이에요!!! {W}님 {ws}점!!! {L}님은 {ls}점에 그쳤습니다!'],
    upset: ['이변입니다!!! 약체의 반란!!! {W}님이 {L}님을 잡았습니다! {ws}점 대 {ls}점!!!', '믿을 수 없어요!!! 레이팅을 뒤집은 {W}님의 대반격!!! {ws}점 대 {ls}점!!!'],
    solo: ['{W}님이 도전장을 받지 않은 {L}님을 앞에 두고 마감 승리!!! {k} 결과가 정해졌습니다!', '마감 종료!!! {L}님은 끝내 나타나지 않았고, {W}님이 올라갑니다!'],
    none: ['아무도 나타나지 않았습니다!!! 시작 레이팅이 높은 {W}님이 {k}에서 올라갑니다!', '두 선수 모두 침묵!!! 레이팅 앞선 {W}님이 다음 무대로!'],
    next: ['다음은 {nk}!!! {x} 대 {y}!!! 24시간 안에 승부를 보세요!', '이어지는 {nk}는 {x} 대 {y}!!! 기대됩니다!'],
    played: ['{x}님 {xs}점 제출!!! {y}님, 이제 당신 차례예요!', '먼저 {x}님이 {xs}점을 찍었습니다!!! {y}님, 도전 받으시겠습니까?'],
    warnOne: ['{x}님은 이미 끝냈어요!!! {y}님, 마감이 {h}시간 앞입니다! 서두르세요!!!', '시간이 없어요!!! {y}님, 마감까지 {h}시간!!! {x}님이 기다립니다!'],
    warnNone: ['{x} 대 {y}, 둘 다 아직입니다!!! 마감까지 {h}시간!!!', '째깍째깍!!! {k} 마감이 {h}시간 남았는데 두 분 다 소식이 없어요!!!'],
    champ: ['우승!!!!! {W}님이 토너먼트를 제패했습니다!!! 모두 박수!!!', '챔피언 탄생!!! 오늘의 주인공은 {W}님!!! 트로피를 높이 드세요!!!', '끝났습니다!!! 마지막까지 웃은 사람은 {W}님!!! 우승을 축하합니다!!!', '{W}님 우승!!! 대진표 맨 위에 이름을 새겼습니다!!! 축하합니다!!!']
  };
  const LABEL = { a: '1라운드 1경기', b: '1라운드 2경기', s1: '준결승 1', s2: '준결승 2', f: '결승' };

  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; };
  const pick = (arr, key) => arr[hash(key) % arr.length];
  const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (m, k) => (o[k] == null ? '' : o[k]));
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const fin = (r) => r && (r.state === 'done' || r.state === 'forfeit');

  // 지금 가장 최근 상황 하나를 골라요: { key, text, snd } (없으면 null)
  function line(v, nameOf, now) {
    if (!v || !v.t) return null;
    const t = v.t, id = t.id || 't';
    now = now || Date.now();
    if (v.phase === 'reg') {
      const n = Math.max(0, Math.min(6, (t.pl || []).length));
      return { key: `${id}:reg:${n}`, text: pick(T.reg[n], `${id}${n}`), snd: n === 6 ? 'hype' : 'host' };
    }
    const nm = (u) => (u ? nameOf(u) : '?') + '', ms = v.ms || {}, ev = [];
    const br = t.br || [];
    const eight = br.length === 8;
    ev.push({ at: 0, key: `${id}:start`, snd: 'host', text: eight
      ? fill(pick(T.start8, id), { a0: nm(br[0]), a1: nm(br[1]), b0: nm(br[2]), b1: nm(br[3]), c0: nm(br[4]), d0: nm(br[5]), bs: nf(BOT_SCORE) })
      : fill(pick(T.start, id), { b0: nm(br[0]), b1: nm(br[1]), a0: nm(br[2]), a1: nm(br[3]), b2: nm(br[4]), b3: nm(br[5]) }) });
    Object.keys(ms).forEach((k) => {
      const r = ms[k]; if (!r || !r.pa || !r.pb) return;
      const rec = r.rec || {}, key = `${id}:${k}`; r.bot = r.bot || '';
      const ctx = { k: LABEL[k], x: nm(r.pa), y: nm(r.pb) };
      if (fin(r)) {
        const sa = r.bot.includes('a') ? BOT_SCORE : rec.sa, sb = r.bot.includes('b') ? BOT_SCORE : rec.sb;   // 봇 점수는 늘 같아요
        const W = r.win, L = W === r.pa ? r.pb : r.pa, ws = W === r.pa ? sa : sb, ls = W === r.pa ? sb : sa;
        const o = Object.assign({}, ctx, { W: nm(W), L: nm(L), ws: nf(ws), ls: nf(ls), d: nf(Math.abs((rec.sa || 0) - (rec.sb || 0))) });
        let text, snd = 'host';
        o.bs = nf(BOT_SCORE);
        if (r.bot === 'ab') return;   // 봇끼리는 멘트가 없어요
        if (k === 'f') { text = pick(isBot(W) ? T.botChamp : T.champ, key); snd = 'hype'; }
        else if (r.bot) { text = pick(r.state === 'forfeit' ? T.botAway : isBot(W) ? T.botWin : T.botBeat, key); snd = r.state !== 'forfeit' && !isBot(W) ? 'hype' : 'host'; }
        else if (r.state === 'forfeit') text = pick(rec.fa || rec.fb ? T.solo : T.none, key);
        else {
          const hi = Math.max(rec.sa || 0, rec.sb || 0), diff = Math.abs((rec.sa || 0) - (rec.sb || 0)), rt = t.rt || {};
          if ((rt[W] || 0) + 50 <= (rt[L] || 0)) { text = pick(T.upset, key); snd = 'hype'; }
          else if (hi > 0 && diff / hi <= 0.08) { text = pick(T.close, key); snd = 'hype'; }
          else if (hi > 0 && diff / hi >= 0.5) text = pick(T.big, key);
          else text = pick(T.win, key);
        }
        text = fill(text, o);
        const nx = NEXT[k], nr = nx && ms[nx];
        if (k !== 'f' && nr && nr.pa && nr.pb) text += ' ' + fill(pick(T.next, key + 'n'), { nk: LABEL[nx], x: nm(nr.pa), y: nm(nr.pb) });
        ev.push({ at: r.end || 0, key: `${key}:done`, text, snd });
      } else if (r.state === 'active') {
        const one = rec.fa ? 'a' : rec.fb ? 'b' : '';
        if (one) {
          const px = one === 'a' ? r.pa : r.pb, py = one === 'a' ? r.pb : r.pa, at = (one === 'a' ? rec.ea : rec.eb) || 0;
          ev.push({ at, key: `${key}:played`, text: fill(pick(T.played, key), { x: nm(px), y: nm(py), xs: nf(one === 'a' ? rec.sa : rec.sb) }), snd: 'host' });
        }
        if (r.bot !== 'ab' && now >= r.dl - NEAR) {
          const h = Math.max(1, Math.ceil((r.dl - now) / 3600e3));
          const o = Object.assign({}, ctx, { h });
          if (one) { o.x = nm(one === 'a' ? r.pa : r.pb); o.y = nm(one === 'a' ? r.pb : r.pa); }
          if (r.bot) { const hu = r.bot === 'a' ? r.pb : r.pa, bu = r.bot === 'a' ? r.pa : r.pb; o.x = nm(hu); o.y = nm(bu); }
          ev.push({ at: r.dl - NEAR + 1, key: `${key}:warn`, text: fill(pick(r.bot ? T.warnBot : one ? T.warnOne : T.warnNone, key + 'w'), o), snd: 'host' });
        }
      }
    });
    ev.sort((p, q) => q.at - p.at);
    const champ = ev.find((e) => e.key === `${id}:f:done`);   // 우승이 나오면 기기 시계가 어긋나 있어도 우승 멘트가 먼저예요
    const top = champ || ev[0];
    return top ? { key: top.key, text: top.text, snd: top.snd } : null;
  }

  window.AppTnHost = { HOST, line };
})();
