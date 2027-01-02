// 소리 — 효과음은 코드로 합성하고, 배경음악(BGM)은 audio/*.mp3 를 틀어요 (곡 목록은 js/cafetracks.js, 고르는 곳은 커피바)
// - 한 곡 반복은 이음새 없이 돌고, 전체 반복·섞어서는 곡이 끝나기 3초 전부터 다음 곡을 겹쳐서 이어요
// - 브라우저/아이폰 규칙상 화면을 처음 터치한 뒤에야 소리가 나요 (첫 터치에서 자동으로 시작)
// - 설정(음악·효과음·진동·크기·전체 음소거)은 이 기기에만 저장돼요
// - 새 효과음은 아래 SFX 에 함수 하나를 추가하고 play('이름') 으로 부르면 돼요
(() => {
  'use strict';

  const KEY = 'game2048.sound.v1';
  const LIST = (window.CAFE_TRACKS && window.CAFE_TRACKS.length) ? window.CAFE_TRACKS : [{ file: './audio/bgm-cafe.mp3', name: '카페' }];
  // 화면 전용 곡: 이 화면에 있는 동안은 커피바에서 고른 곡 대신 이 곡을 한 곡 반복해요 (나오면 고른 곡으로 돌아가요)
  const SCENE_OF = { pyramid: 'pyramid', pyrplay: 'pyramid', arena: 'arena' };
  const SCENES = { pyramid: { file: './audio/pyramid.mp3', name: '무한의 피라미드' }, arena: { file: './audio/arena.mp3', name: '몬스터 결투장' } };   // arena: 사용자가 준 곡(4:48, 96kbps·음량 맞춤)
  // 몬스터 탐험대 (사용자가 만든 10곡): loop = 되풀이하는 길이(초). 파일 앞뒤에 0.15초씩 이어지는 소리가 더 있어서 0.1초부터 loop 초를 돌리면 이음새가 없어요
  Object.entries({ title: 110.76923, mushroom: 49.99993, lava: 48.81347, moon: 50.52624, rainbow: 52.36317, boss: 48, sky: 52.17383, fortress: 53.07696, summit: 53.33188, king: 75.00016 }).forEach(([k, loop]) => { SCENES['dun-' + k] = { file: `./audio/maze-${k}.mp3`, name: '몬스터 탐험대', loop }; });
  let scene = '';
  const MODES = ['one', 'all', 'shuffle'];          // 한 곡 반복 · 전체 반복 · 섞어서
  const XF = 3;                                      // 곡 사이 겹치는 시간(초)
  const DEFAULTS = { muted: false, music: true, sfx: true, vibrate: true, musicVol: 0.6, sfxVol: 0.8, track: 0, mode: 'one' };
  let s = Object.assign({}, DEFAULTS);
  try { s = Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 저장소를 못 써도 소리는 나요 */ }
  if (!(Number.isInteger(s.track) && s.track >= 0 && s.track < LIST.length)) s.track = 0;
  if (!MODES.includes(s.mode)) s.mode = 'one';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 무시 */ } };
  // 숨은 LP(lv): 커피바 단골 도장이 모자라면 잠겨 있어요. 잠긴 판은 고를 수 없고 다음 곡·섞어서에서도 건너뛰어요
  const locked = (i) => { const t = LIST[i]; if (!t || !t.lv) return false; try { return !(window.AppGold && window.AppGold.cafeStamps && window.AppGold.cafeStamps().n >= t.lv); } catch (e) { return true; } };
  const fixTrack = () => { if (locked(s.track)) { s.track = 0; save(); return true; } return false; };
  const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));
  const $ = (id) => document.getElementById(id);

  let ctx = null, musicBus = null, sfxBus = null, noiseBuf = null;
  let duckBus = null, verb = null, PK = 1;   // 12/18 결투장: duckBus = 큰 공격 때 배경음악 잠깐 줄이기, verb = 콜로세움 울림, PK = 지금 소리 높낮이 배율
  let cur = null;             // 재생 중인 곡 { idx, src, gain, t0, dur }
  let rate = 1;               // 화면 전용 곡 빠르기 (12/20 결투장 레드 부활 때 1.12, 화면을 나가면 1)
  let token = 0, armT = 0;
  const loading = {};         // 곡 번호 -> 디코딩 Promise (풀어 놓은 곡은 한 곡에 40~110MB 라서 지금 트는 곡만 남겨요: startTrack)

  const musicOn = () => !!ctx && !s.muted && s.music;
  const sfxOn = () => !!ctx && !s.muted && s.sfx && ctx.state === 'running';

  // ---------- 시작 (첫 터치) ----------
  function unlock() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();      // 한꺼번에 여러 소리가 나도 찢어지지 않게
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    sfxBus.connect(comp); comp.connect(ctx.destination);
    duckBus = ctx.createGain(); musicBus.connect(duckBus); duckBus.connect(ctx.destination);
    // 콜로세움 울림: 1.6초 동안 줄어드는 잡음으로 만든 잔향 (좌우가 조금씩 달라서 넓게 퍼져요)
    try {
      verb = ctx.createConvolver();
      const n = Math.round(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      verb.buffer = ir; verb.connect(sfxBus);
    } catch (e) { verb = null; }
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes(true);
    ctx.resume().catch(() => {});
    syncMusic();
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  // 앱을 내리면 멈추고, 돌아오면 이어서. 소리가 나는 도중에 갑자기 끊으면 '삑' 하는 잡음이 나서, 먼저 아주 짧게 줄인 다음 멈춰요
  let fadeT = 0;
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    clearTimeout(fadeT);
    const t = ctx.currentTime;
    if (document.hidden) {
      [musicBus, sfxBus].forEach((b) => { b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, 0.02); });
      fadeT = setTimeout(() => { ctx.suspend().catch(() => {}); }, 160);
    } else {
      [musicBus, sfxBus].forEach((b) => { b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); });
      ctx.resume().then(() => applyVolumes(false)).catch(() => {});   // 조용한 데서 서서히 올려요
    }
  });

  function applyVolumes(instant) {
    if (!ctx) return;
    const t = ctx.currentTime, tc = instant ? 0 : 0.03;
    musicBus.gain.setTargetAtTime(musicOn() ? s.musicVol : 0, t, tc || 0.001);
    sfxBus.gain.setTargetAtTime(!s.muted && s.sfx ? s.sfxVol : 0, t, tc || 0.001);
  }

  // ---------- 배경음악 ----------
  function load(i) {
    if (!loading[i]) {
      loading[i] = fetch(typeof i === 'string' ? SCENES[i].file : LIST[i].file).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b))
        .catch((e) => { delete loading[i]; throw e; });
    }
    return loading[i];
  }

  function stopCur(sec) {
    clearTimeout(armT);
    if (!cur) return;
    const c = cur; cur = null;
    c.src.onended = null;
    c.gain.gain.cancelScheduledValues(ctx.currentTime);
    c.gain.gain.setTargetAtTime(0, ctx.currentTime, sec / 3);
    setTimeout(() => { try { c.src.stop(); } catch (e) { /* 이미 멈춤 */ } }, sec * 1000 + 100);
  }

  function startTrack(i, buf, when, rise) {
    Object.keys(loading).forEach((k) => { if (k !== String(i)) delete loading[k]; });   // 예전 곡은 메모리에서 비워요 (줄어드는 중인 곡은 자기 버퍼를 들고 있어서 괜찮아요)
    const src = ctx.createBufferSource();
    if (typeof i === 'string' && rate !== 1) src.playbackRate.value = rate;   // 화면 전용 곡만 빠르기를 바꿔요 (결투장 레드 부활)
    src.buffer = buf; src.loop = (s.mode === 'one' || typeof i === 'string');   // 이음새를 맞춰 둔 곡이라 한 곡 반복은 끊김 없이 돌아요
    const lp = typeof i === 'string' && SCENES[i].loop; if (lp && buf.duration >= lp + 0.1) { src.loopStart = 0.1; src.loopEnd = 0.1 + lp; }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(1, when + rise);
    src.connect(g); g.connect(musicBus);
    src.start(when);
    const node = { idx: i, src, gain: g, t0: when, dur: buf.duration };
    src.onended = () => { if (cur === node) { cur = null; advance(); } };   // 혹시 예약을 놓쳐 곡이 끝나 버리면 바로 다음 곡
    return node;
  }

  // 지금 곡이 끝까지 남은 초 (한 곡 반복으로 몇 바퀴 돌았어도 이번 바퀴 기준)
  const remaining = (n) => n.dur - (Math.max(0, ctx.currentTime - n.t0) % n.dur);

  function pickNext(i, dir) {
    const n = LIST.length;
    const open = LIST.map((_, k) => k).filter((k) => !locked(k));
    if (!open.length) return 0;
    if (s.mode === 'shuffle' && open.length > 1) { let k; do { k = open[Math.floor(Math.random() * open.length)]; } while (k === i); return k; }
    let k = i;
    for (let c = 0; c < n; c++) { k = (k + (dir < 0 ? -1 : 1) + n) % n; if (!locked(k)) return k; }
    return 0;
  }

  function changed() { refreshUI(); window.dispatchEvent(new CustomEvent('bgmchange', { detail: music.state() })); }

  // 곡이 끝나 가면 다음 곡을 미리 불러서 겹쳐 예약해요 (한 곡 반복이면 필요 없어요)
  function arm() {
    clearTimeout(armT);
    if (!cur || s.mode === 'one' || typeof cur.idx === 'string' || !musicOn()) return;
    const node = cur;
    armT = setTimeout(async () => {
      if (cur !== node || s.mode === 'one' || !musicOn()) return;
      const next = pickNext(node.idx, 1);
      let buf;
      try { buf = await load(next); } catch (e) { console.warn('다음 곡을 불러오지 못했어요', e); return; }
      if (cur !== node || s.mode === 'one' || !musicOn()) return;
      const when = ctx.currentTime + Math.max(0.1, remaining(node) - XF);
      const nn = startTrack(next, buf, when, XF);
      node.src.onended = null;
      node.gain.gain.cancelScheduledValues(when); node.gain.gain.setValueAtTime(1, when); node.gain.gain.linearRampToValueAtTime(0, when + XF);
      try { node.src.stop(when + XF + 0.05); } catch (e) { /* 무시 */ }
      cur = nn;
      setTimeout(() => { if (cur === nn) { s.track = next; save(); changed(); } }, Math.max(0, (when - ctx.currentTime) * 1000));
      arm();
    }, Math.max(0, (remaining(node) - XF - 4) * 1000));
  }

  function advance() { s.track = pickNext(s.track, 1); save(); syncMusic(true); changed(); }

  async function syncMusic(restart) {
    const my = ++token;
    if (!ctx) return;
    if (!musicOn()) { stopCur(0.4); return; }
    if (fixTrack()) { restart = true; changed(); }   // 다른 계정으로 바뀌어 잠긴 판이면 기본 곡으로
    const want = scene || s.track;   // 화면 전용 곡이 있으면 그 곡
    if (cur && cur.idx === want && !restart) { cur.src.loop = (s.mode === 'one' || typeof want === 'string'); arm(); return; }
    let buf;
    try { buf = await load(want); } catch (e) { console.warn('배경음악을 불러오지 못했어요', e); return; }
    if (my !== token || !musicOn()) return;
    const had = !!cur;
    stopCur(had ? 1.0 : 0.3);                          // 이전 곡은 부드럽게 줄이고
    cur = startTrack(want, buf, ctx.currentTime + 0.02, had ? 1.2 : 1.4);   // 새 곡은 서서히 키워요
    arm();
  }

  window.addEventListener('game2048:scene', (e) => { scene = SCENES[e.detail] ? e.detail : ''; if (scene !== 'arena') setRate(1); syncMusic(); });   // 한 화면 안에서 곡 바꾸기 (미로 탐험의 배틀, dungeon.js)
  window.addEventListener('screenchange', (e) => { scene = /^dungeon2?$/.test(e.detail) && window.AppDungeon ? window.AppDungeon.song() : SCENE_OF[e.detail] || ''; if (scene !== 'arena') setRate(1); syncMusic(); });
  // 화면 전용 곡 빠르기: 0.6초 동안 부드럽게 바꿔요 (재생 빠르기라 음도 조금 높아져요)
  function setRate(r) {
    rate = Math.min(1.5, Math.max(0.5, Number(r) || 1));
    if (cur && ctx && typeof cur.idx === 'string') { const p = cur.src.playbackRate; p.cancelScheduledValues(ctx.currentTime); p.setValueAtTime(p.value, ctx.currentTime); p.linearRampToValueAtTime(rate, ctx.currentTime + 0.6); }
  }
  // 배경음악을 r 만큼 줄여 sec 초 동안 두었다가 되돌려요 (레드 부활 심장박동 동안 조용하게)
  function hush(r, sec) {
    if (!duckBus || !ctx) return;
    const t = ctx.currentTime, g = duckBus.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1 - r, t + 0.12); g.setValueAtTime(1 - r, t + Math.max(0.12, sec)); g.linearRampToValueAtTime(1, t + Math.max(0.12, sec) + 0.4);
  }   // 화면이 바뀌어도 곡은 끊기지 않고 이어져요

  // ---------- 효과음 합성 ----------
  const SCALE = [0, 2, 4, 7, 9];                       // 도레미솔라(장조 펜타토닉) — 배경음악(다장조)과 어떤 음을 눌러도 어울려요
  const noteFreq = (i) => 261.63 * Math.pow(2, (SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12);   // 도(C4)부터

  function osc(type, f0, f1, t, dur, peak, dest, attack) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; f0 *= PK; if (f1) f1 *= PK; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(t, dur, peak, freq, q, type) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq * PK, t); f.Q.value = q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  function pluck(freq, t, peak) {                      // 따뜻한 전자 피아노 + 칼림바 같은 작은 울림 (배경음악과 같은 결)
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(sfxBus);
    osc('sine', freq, freq, t, 1.3, peak, lp, 0.012);
    osc('sine', freq * 1.0035, freq * 1.0035, t, 1.3, peak * 0.6, lp, 0.012);       // 살짝 어긋난 소리를 겹쳐 포근하게
    osc('sine', freq * 2, freq * 2, t, 0.5, peak * 0.16, lp, 0.012);
    osc('sine', freq * 4, freq * 4, t, 0.09, peak * 0.07, sfxBus, 0.002);             // 칼림바 같은 톡 하는 끝소리
  }

  function thump(t, peak) {                            // 부드러운 낮은 울림 (북 대신)
    osc('sine', 120, 62, t, 0.4, peak, sfxBus, 0.006);
    noise(t, 0.05, peak * 0.25, 400, 0.8, 'lowpass');
  }

  function taiko(t, peak) {                            // 큰북
    osc('sine', 150, 48, t, 0.45, peak, sfxBus, 0.002);
    noise(t, 0.08, peak * 0.5, 500, 0.8, 'lowpass');
  }

  const SFX = {
    click() {                                          // 부드러운 나무 "톡" (매번 높이를 조금씩 달리해요)
      const t = ctx.currentTime, f = 500 * (0.94 + Math.random() * 0.12);
      osc('sine', f, f * 0.72, t, 0.05, 0.5, sfxBus, 0.003);
      osc('sine', f * 2.6, f * 2.6, t, 0.02, 0.07, sfxBus, 0.002);
      noise(t, 0.015, 0.1, 1800, 0.7, 'lowpass');
    },
    pick() {                                           // 물건을 줍는 "띠링" (몬스터 탐험대)
      const t = ctx.currentTime;
      osc('triangle', 780, 780, t, 0.09, 0.26, sfxBus, 0.003); osc('triangle', 1170, 1170, t + 0.07, 0.2, 0.26, sfxBus, 0.003);
    },
    page() {                                           // 책장 넘기는 "사락" (챔피언 안내서, champbook.js)
      const t = ctx.currentTime;
      noise(t, 0.16, 0.16, 2600 * (0.9 + Math.random() * 0.2), 0.6, 'bandpass');
      noise(t + 0.05, 0.12, 0.1, 4200, 0.8, 'bandpass');
      noise(t + 0.13, 0.05, 0.12, 700, 0.7, 'lowpass');
    },
    cbstamp() {                                        // 도장 "쿵" (챔피언 안내서 숨은 이야기가 열릴 때)
      const t = ctx.currentTime;
      thump(t, 0.6);
      noise(t, 0.03, 0.18, 1500, 0.8, 'lowpass');
    },
    move() {                                           // 카페 테이블을 살짝 스치는 나무 소리 (매번 높이를 조금씩 달리해요)
      const t = ctx.currentTime, f = 235 * (0.93 + Math.random() * 0.14);
      osc('sine', f, f * 0.7, t, 0.075, 0.5, sfxBus, 0.004);
      noise(t, 0.06, 0.22, 900, 0.7, 'lowpass');
    },
    merge(values) {                                    // 합쳐진 숫자가 클수록 높은 음, 큰 숫자는 부드러운 화음
      const t = ctx.currentTime;
      const top = [...new Set(values)].sort((a, b) => b - a).slice(0, 2);
      top.forEach((v, i) => {
        const idx = Math.min(12, Math.max(0, Math.round(Math.log2(v)) - 2));
        pluck(noteFreq(idx), t + i * 0.06, 0.26 + Math.min(0.10, idx * 0.008));
      });
      const best = Math.round(Math.log2(top[0])) - 2;
      if (top[0] >= 128) pluck(noteFreq(Math.min(14, best + 2)), t + 0.09, 0.14);
      if (top[0] >= 512) { [2, 4].forEach((d, i) => pluck(noteFreq(Math.min(16, best + d)), t + 0.16 + i * 0.07, 0.12)); osc('sine', 98, 62, t, 0.35, 0.3, sfxBus, 0.01); }
    },
    undo() {                                           // 되감는 듯한 부드러운 두 음 (내려가요)
      const t = ctx.currentTime;
      pluck(noteFreq(6), t, 0.17); pluck(noteFreq(3), t + 0.1, 0.17);
    },
    over() {                                           // 게임 오버: 낮은 울림 뒤에 천천히 내려오는 네 음
      const t = ctx.currentTime; thump(t, 0.3);
      [9, 7, 4, 2].forEach((n, i) => pluck(noteFreq(n), t + 0.22 + i * 0.24, 0.26 - i * 0.02));
    },
    smash() {                                          // 나무망치로 "퍽" 부수고 작은 방울이 "띵"
      const t = ctx.currentTime;
      osc('sine', 170, 55, t, 0.22, 0.65, sfxBus, 0.002); osc('triangle', 430, 250, t, 0.09, 0.36, sfxBus, 0.002);
      noise(t, 0.07, 0.5, 1500, 0.7, 'lowpass');
      for (let i = 0; i < 4; i++) noise(t + 0.1 + i * 0.05, 0.04, 0.14 - i * 0.025, 2800 + i * 400, 1.1);   // 작은 조각들
      pluck(noteFreq(12), t + 0.13, 0.12);
    },
    tok(i) {                                           // 알 톡톡 두드리기: 껍질을 손톱으로 '톡' (두드릴수록 조금씩 높고 금 가는 '찌직'이 섞여요)
      const t = ctx.currentTime, n = Math.max(0, Math.min(6, i || 0));
      osc('triangle', 1250 + n * 120, 700, t, 0.05, 0.3, sfxBus, 0.001);
      noise(t, 0.025, 0.22, 3200 + n * 300, 1.2, 'bandpass');
      if (n > 1) for (let k = 0; k < n; k++) noise(t + 0.04 + k * 0.022, 0.018, 0.05 + n * 0.012, 4200 + k * 350, 1.4, 'bandpass');   // 찌직
    },
    hatch() {                                          // 알이 깨질 때: 껍질 '파삭' + 맑은 종 화음이 피어올라요
      const t = ctx.currentTime;
      noise(t, 0.12, 0.45, 2600, 0.9, 'bandpass'); osc('sine', 220, 90, t, 0.2, 0.4, sfxBus, 0.002);
      for (let i = 0; i < 6; i++) noise(t + 0.05 + i * 0.03, 0.03, 0.12 - i * 0.015, 3600 + i * 500, 1.3, 'bandpass');
      [7, 9, 12, 14].forEach((n, i) => pluck(noteFreq(n), t + 0.12 + i * 0.07, 0.14 - i * 0.02));
    },
    pound(i) {                                         // 압살: 망치로 두들겨 패는 "퍽" (칠수록 조금씩 낮고 세져요)
      const t = ctx.currentTime, n = Math.max(0, Math.min(5, i || 0));
      osc('sine', 150 - n * 8, 50, t, 0.16, 0.5 + n * 0.04, sfxBus, 0.002);
      noise(t, 0.05, 0.32 + n * 0.03, 1300 - n * 120, 0.7, 'lowpass');
    },
    // ----- 창 던지기 (spear.js) -----
    spPull(n) { const t = ctx.currentTime, k = n || 0; osc('triangle', 150 + k * 9, 172 + k * 10, t, 0.05, 0.1, sfxBus, 0.004); noise(t, 0.03, 0.05, 900, 2); },   // 당길 때 나무가 휘는 "끽"
    spToss() { const t = ctx.currentTime; noise(t, 0.34, 0.42, 1500, 1.6); noise(t + 0.05, 0.3, 0.22, 2800, 2); osc('sine', 230, 85, t, 0.16, 0.34, sfxBus, 0.004); },   // "휙"
    spHead() { const t = ctx.currentTime; osc('sine', 190, 40, t, 0.35, 0.7, sfxBus, 0.002); osc('square', 1250, 1180, t, 0.34, 0.09, sfxBus, 0.002); osc('square', 1870, 1800, t, 0.28, 0.06, sfxBus, 0.002); noise(t, 0.13, 0.5, 1400, 0.7); },   // 머리 명중 "깡+퍽"
    spDirt() { const t = ctx.currentTime; osc('sine', 120, 60, t, 0.14, 0.36, sfxBus, 0.002); noise(t, 0.1, 0.34, 420, 0.8, 'lowpass'); osc('triangle', 210, 190, t + 0.02, 0.22, 0.07, sfxBus, 0.004); },   // 땅에 "푹"
    // ----- 듀얼 승리 모션 (winfx.js) -----
    wslice(i) {                                        // 단두대 "댕강": 쇠 스치는 소리 + 쿵 + 쇠 울림
      const t = ctx.currentTime, n = Math.min(4, i || 0);
      noise(t, 0.09, 0.32, 5200, 1.2, 'bandpass'); osc('sine', 150 - n * 8, 46, t + 0.02, 0.2, 0.6, sfxBus, 0.002);
      osc('triangle', 1480 + n * 90, 1420 + n * 90, t + 0.02, 0.32, 0.12, sfxBus, 0.002); osc('sine', 2290 + n * 90, 2230 + n * 90, t + 0.02, 0.24, 0.07, sfxBus, 0.002);
    },
    wgem(i) { pluck(noteFreq([2, 4, 5, 7, 9, 12][i % 6]), ctx.currentTime, 0.13); },   // 보석이 하나씩 켜질 때
    wsnap(k) {                                         // 손가락 "딱!" (k 가 클수록 울림이 커요)
      const t = ctx.currentTime, p = k == null ? 1 : k;
      noise(t, 0.03, 0.6, 2400, 1.4, 'bandpass'); osc('triangle', 1700, 760, t, 0.05, 0.4, sfxBus, 0.001);
      osc('sine', 130, 48, t + 0.02, 0.3 + p * 0.3, 0.2 + p * 0.3, sfxBus, 0.004);
    },
    wdust() { const t = ctx.currentTime; for (let i = 0; i < 7; i++) noise(t + i * 0.13, 0.24, 0.09 - i * 0.008, 3000 + i * 420, 0.7, 'bandpass'); },   // 사르르
    wplop(k) { const t = ctx.currentTime; osc('sine', k ? 420 : 300, k ? 1250 : 760, t, 0.09, 0.42, sfxBus, 0.004); noise(t, 0.02, 0.1, 1600, 0.9); },   // 쏙·뽁
    wwhir(o) {                                         // 믹서기: d 초 동안 위잉 (l 단계가 높을수록 높고 거칠어요)
      const t = ctx.currentTime, d = (o && o.d) || 0.6, l = (o && o.l) || 0, f = 150 + l * 42;
      osc('sawtooth', f * 0.7, f * 1.25, t, d, 0.13, sfxBus, 0.06); osc('square', f * 2.02, f * 2.6, t, d, 0.035, sfxBus, 0.06);
      for (let i = 0; i * 0.05 < d - 0.05; i++) noise(t + i * 0.05, 0.05, 0.09 + l * 0.02, 900 + (i % 3) * 500 + l * 200, 0.9);
    },
    whum() { const t = ctx.currentTime; osc('sine', 46, 92, t, 0.9, 0.5, sfxBus, 0.3); osc('triangle', 92, 184, t, 0.9, 0.12, sfxBus, 0.3); },   // 블랙홀이 열릴 때
    wsuck(k) {                                         // 슉 / 슈우욱 (k 면 길게)
      const t = ctx.currentTime, d = k ? 0.95 : 0.2;
      osc('sine', k ? 130 : 260, k ? 720 : 820, t, d, 0.24, sfxBus, d * 0.6);
      for (let i = 0; i < (k ? 12 : 3); i++) noise(t + i * 0.07, 0.12, 0.1 + i * 0.008, 600 + i * 260, 1.1);
    },
    wburn(d) {                                         // 화르륵: 낮은 바람 소리 + 타닥타닥 (d 초)
      const t = ctx.currentTime, n = d || 1; noise(t, n, 0.34, 520, 0.6, 'lowpass'); noise(t, Math.min(0.35, n), 0.2, 1500, 0.7);
      for (let i = 0; i < n * 11; i++) noise(t + 0.08 + i * 0.085 + Math.random() * 0.04, 0.018, 0.1 + Math.random() * 0.12, 2600 + Math.random() * 2200, 1.4);
    },
    wice(k) {                                          // 얼어붙는 소리: 유리알 음이 올라가고 '끼이익' (k 면 짧게)
      const t = ctx.currentTime, g = k ? 0.05 : 0.09; for (let i = 0; i < 7; i++) osc('sine', 1300 + i * 190, 1360 + i * 200, t + i * g, 0.16, 0.09, sfxBus, 0.004);
      noise(t, k ? 0.35 : 0.6, 0.08, 5200, 1.2);
    },
    wshat(k) {                                         // 쩍 / 와장창 (k 면 크게)
      const t = ctx.currentTime, n = k ? 9 : 3; noise(t, k ? 0.16 : 0.06, k ? 0.5 : 0.32, 3400, 0.7, 'highpass'); osc('sine', 170, 60, t, 0.14, k ? 0.5 : 0.3, sfxBus, 0.002);
      for (let i = 0; i < n; i++) osc('triangle', 2100 + ((i * 7) % 5) * 420, 1900 + ((i * 7) % 5) * 400, t + 0.03 + i * 0.045, 0.12, 0.13 - i * 0.01, sfxBus, 0.001);
    },
    wzap(k) {                                          // 찌릿 (k 면 1초 동안)
      const t = ctx.currentTime, n = k ? 13 : 4; if (!k) { noise(t, 0.2, 0.42, 1100, 0.6, 'lowpass'); osc('sine', 120, 40, t, 0.3, 0.45, sfxBus, 0.002); }
      for (let i = 0; i < n; i++) { osc('sawtooth', 90 + (i % 3) * 34, 120 + (i % 2) * 60, t + i * 0.075, 0.07, 0.15, sfxBus, 0.002); noise(t + i * 0.075, 0.03, 0.18, 4200 + (i % 4) * 600, 1.1); }
    },
    wkick() { const t = ctx.currentTime; osc('sine', 210, 58, t, 0.16, 0.7, sfxBus, 0.002); noise(t, 0.035, 0.36, 1700, 0.8); osc('triangle', 540, 240, t, 0.05, 0.18, sfxBus, 0.001); },   // 공 차기
    wgoal() {                                          // 골! 호루라기 + 환호
      const t = ctx.currentTime; [0, 0.16].forEach((d) => { osc('square', 2050, 2110, t + d, d ? 0.34 : 0.1, 0.045, sfxBus, 0.004); osc('sine', 2090, 2050, t + d, d ? 0.34 : 0.1, 0.09, sfxBus, 0.004); });
      for (let i = 0; i < 5; i++) noise(t + 0.08 + i * 0.12, 0.34, 0.12 - i * 0.015, 1300 + i * 120, 0.6);
    },
    wpaw(k) { const t = ctx.currentTime, b = k > 4; osc('sine', b ? 240 : 330 + (k || 0) * 40, b ? 60 : 180, t, b ? 0.2 : 0.09, b ? 0.6 : 0.32, sfxBus, 0.002); noise(t, 0.04, b ? 0.3 : 0.12, 900, 0.7, 'lowpass'); },   // 앞발로 톡 (5면 퍽)
    wmeow(k) {                                         // 냥! (k 면 짧고 높게)
      const t = ctx.currentTime, d = k ? 0.09 : 0.16, m = k ? 1.25 : 1;
      [['sawtooth', 1, 0.09], ['triangle', 1, 0.2], ['sine', 2, 0.12]].forEach(([w, h, v]) => { osc(w, 480 * h * m, 880 * h * m, t, d, v, sfxBus, 0.03); osc(w, 880 * h * m, 520 * h * m, t + d * 0.72, d * 1.7, v, sfxBus, 0.015); });
    },
    wfall() { const t = ctx.currentTime; osc('sine', 1500, 320, t, 0.72, 0.2, sfxBus, 0.03); osc('triangle', 1510, 325, t, 0.72, 0.06, sfxBus, 0.03); },   // 휘이잉 떨어지는 소리
    wbeep() { osc('square', 880, 880, ctx.currentTime, 0.11, 0.1, sfxBus, 0.003); },   // 카운트다운
    wlaunch(d) {                                       // 로켓: 우르르 + 쉬이익 (d 초)
      const t = ctx.currentTime, n = d || 1; noise(t, n, 1.1, 340, 0.5, 'lowpass'); noise(t, n * 0.9, 0.3, 2400, 0.5); osc('sawtooth', 48, 130, t, n, 0.2, sfxBus, 0.05);
      for (let i = 0; i * 0.09 < n * 0.7; i++) noise(t + i * 0.09, 0.09, 0.16, 420 + i * 60, 0.7);
    },
    wflush(d) {                                        // 쏴아아 (d 초), 길면 끝에 꼬르륵
      const t = ctx.currentTime, n = d || 1; noise(t, n, 0.42, 1300, 0.4); noise(t, n * 0.8, 0.22, 3200, 0.5); noise(t, n, 0.22, 420, 0.7, 'lowpass');
      if (n > 1) for (let i = 0; i < 6; i++) osc('sine', 210 - i * 14, 340 - i * 22, t + n * 0.62 + i * 0.085, 0.07, 0.24, sfxBus, 0.008);
    },
    wufo(d) {                                          // 우이이잉 (d 초)
      const t = ctx.currentTime, n = d || 1; for (let i = 0; i * 0.14 < n - 0.05; i++) { const u = i % 2; osc('sine', u ? 620 : 420, u ? 420 : 620, t + i * 0.14, 0.17, 0.17, sfxBus, 0.03); osc('triangle', u ? 1240 : 840, u ? 840 : 1240, t + i * 0.14, 0.17, 0.04, sfxBus, 0.03); }
    },
    wrumble(d) { const t = ctx.currentTime, n = d || 0.8; noise(t, n, 1.1, 170, 0.6, 'lowpass'); for (let i = 0; i * 0.1 < n; i++) { osc('sine', 58 + (i % 3) * 9, 44, t + i * 0.1, 0.12, 0.3, sfxBus, 0.01); noise(t + i * 0.1, 0.06, 0.12, 420, 0.8); } },   // 쿠구구구 (d 초)
    whaki(k) {                                         // 패왕색: 묵직한 충격파 + 번개 (k 단계만큼 높게)
      const t = ctx.currentTime, h = 1 + (k || 0) * 0.07; osc('sine', 150 * h, 34, t, 0.7, 0.7, sfxBus, 0.003); osc('sawtooth', 74 * h, 40, t, 0.6, 0.16, sfxBus, 0.01); noise(t, 0.5, 0.5, 480, 0.5, 'lowpass');
      for (let i = 0; i < 5; i++) noise(t + 0.04 + i * 0.07, 0.03, 0.2, 3000 + (i % 3) * 900, 1.2);
    },
    wcharge() { const t = ctx.currentTime; for (let i = 0; i < 8; i++) osc('square', 330 * Math.pow(2, i / 6), 350 * Math.pow(2, i / 6), t + i * 0.055, 0.07, 0.06, sfxBus, 0.004); osc('sawtooth', 180, 900, t, 0.5, 0.1, sfxBus, 0.2); },   // 기 모으기
    wshrink() { const t = ctx.currentTime; for (let i = 0; i < 6; i++) osc('triangle', 620 * Math.pow(1.19, i), 700 * Math.pow(1.19, i), t + i * 0.045, 0.07, 0.24, sfxBus, 0.004); },   // 뿅뿅 작아지기
    wgrow() { const t = ctx.currentTime; for (let i = 0; i < 6; i++) { osc('square', 130 * Math.pow(1.17, i), 190 * Math.pow(1.17, i), t + i * 0.055, 0.09, 0.09, sfxBus, 0.006); osc('triangle', 130 * Math.pow(1.17, i), 190 * Math.pow(1.17, i), t + i * 0.055, 0.09, 0.28, sfxBus, 0.006); } },   // 쑤욱 커지기
    wbite(k) { const t = ctx.currentTime; noise(t, 0.05, k ? 0.24 : 0.5, 1500, 0.9); osc('square', 170, 70, t, 0.07, k ? 0.1 : 0.2, sfxBus, 0.002); if (!k) { noise(t + 0.08, 0.05, 0.36, 2300, 1); osc('triangle', 300, 110, t + 0.08, 0.08, 0.24, sfxBus, 0.002); } },   // 앙 (k 면 냠)
    wgroan(k) {                                        // 으어어 (k 면 길게)
      const t = ctx.currentTime, n = k ? 6 : 4; for (let i = 0; i < n; i++) { const f = 104 - i * 4 + (i % 2) * 14; osc('sawtooth', f, f * 0.9, t + i * 0.12, 0.17, 0.16, sfxBus, 0.04); osc('triangle', f * 3.1, f * 2.6, t + i * 0.12, 0.17, 0.12, sfxBus, 0.04); }
      noise(t, n * 0.12, 0.1, 600, 1.2);
    },
    wevil() { const t = ctx.currentTime; for (let i = 0; i < 5; i++) { const f = 128 - i * 9; osc('sawtooth', f * 1.2, f * 0.8, t + i * 0.13, 0.11, 0.17, sfxBus, 0.008); osc('triangle', f * 2.5, f * 1.6, t + i * 0.13, 0.11, 0.2, sfxBus, 0.008); } },   // 흐하하하
    wgun() { const t = ctx.currentTime; noise(t, 0.05, 0.7, 2600, 0.5); noise(t, 0.16, 0.5, 700, 0.6, 'lowpass'); osc('square', 320, 60, t, 0.09, 0.22, sfxBus, 0.001); },   // 탕
    wpour(d) { const t = ctx.currentTime, n = d || 0.8; noise(t, n, 0.16, 700, 0.8); for (let i = 0; i * 0.07 < n; i++) osc('sine', 170 + (i * 53 % 90), 290 + (i * 37 % 120), t + i * 0.07, 0.08, 0.2, sfxBus, 0.012); },   // 주르륵 (d 초)
    wcrunch(k) { const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.028, 0.03, 0.5 - i * 0.08, 1500 + ((i * 7 + (k || 0) * 3) % 5) * 520, 1); osc('triangle', 260, 100, t, 0.08, 0.26, sfxBus, 0.002); },   // 와작
    wpunch() {                                         // 원펀치: 찢어지는 바람 + 아주 낮은 쿵
      const t = ctx.currentTime; osc('sine', 120, 26, t, 0.9, 0.7, sfxBus, 0.002); noise(t, 0.09, 0.6, 1400, 0.5); noise(t, 0.8, 0.6, 300, 0.5, 'lowpass'); noise(t + 0.03, 0.55, 0.2, 2600, 0.5);
    },
    wslash(k) { const t = ctx.currentTime, h = 1 + (k || 0) * 0.08; osc('sine', 3400 * h, 900 * h, t, 0.16, 0.12, sfxBus, 0.002); osc('triangle', 1700 * h, 300 * h, t, 0.22, 0.16, sfxBus, 0.002); noise(t, 0.12, 0.4, 5200, 0.8, 'highpass'); osc('sine', 90, 48, t + 0.03, 0.3, 0.3, sfxBus, 0.01); },   // 서걱
    wrub(k) { const t = ctx.currentTime; for (let i = 0; i < 3; i++) noise(t + i * 0.065, 0.06, 0.34, 1100 + (i % 2) * 500 + (k || 0) * 60, 1.4); },   // 벅벅
    wcrumple() { const t = ctx.currentTime; for (let i = 0; i < 12; i++) noise(t + i * 0.026, 0.022, 0.16 + ((i * 7) % 5) * 0.07, 2400 + ((i * 11) % 7) * 420, 1.1); },   // 종이 구기기
    wbiwa(k) {                                         // 비파 "띵!": 팽팽한 줄을 튕기는 소리 (k 가 클수록 높게)
      const t = ctx.currentTime, f = [147, 196, 175, 220, 262][(k || 0) % 5]; noise(t, 0.025, 0.4, 2600, 1.2);
      [[1, 0.34, 1], [2.01, 0.2, 0.7], [3.02, 0.12, 0.45], [4.05, 0.08, 0.3]].forEach(([m, p, d]) => osc(m < 2 ? 'triangle' : 'sine', f * m * 1.03, f * m, t, d, p, sfxBus, 0.002)); osc('sawtooth', f * 1.5, f * 1.49, t, 0.22, 0.05, sfxBus, 0.002);
    },
    wdoor() { const t = ctx.currentTime; for (let i = 0; i < 6; i++) noise(t + i * 0.026, 0.03, 0.3 + i * 0.03, 620 + (i % 2) * 260, 1.2); noise(t + 0.17, 0.05, 0.5, 900, 0.8, 'lowpass'); },   // 드르륵
    wshut() { const t = ctx.currentTime; noise(t, 0.045, 0.6, 1300, 0.9); osc('triangle', 330, 150, t, 0.07, 0.36, sfxBus, 0.001); osc('sine', 120, 60, t, 0.12, 0.4, sfxBus, 0.002); },   // 탁!
    wbeam() { const t = ctx.currentTime; osc('sine', 1400, 320, t, 0.42, 0.2, sfxBus, 0.03); osc('triangle', 1900, 430, t, 0.42, 0.1, sfxBus, 0.03); for (let i = 0; i < 6; i++) osc('sine', 1500 - i * 170, 1400 - i * 170, t + i * 0.06, 0.05, 0.1, sfxBus, 0.003); },   // 슈르륵 빨려 들어가기
    wwob(k) { const t = ctx.currentTime, f = 300 + (k || 0) * 24; [0, 0.13].forEach((a, i) => { osc('triangle', f * (i ? 0.84 : 1), f * (i ? 0.7 : 0.84), t + a, 0.08, 0.34, sfxBus, 0.002); noise(t + a, 0.02, 0.2, 1500, 1); }); },   // 달그락
    wcatch() { const t = ctx.currentTime; noise(t, 0.02, 0.5, 3200, 1.4); osc('square', 1200, 900, t, 0.03, 0.12, sfxBus, 0.001); [523, 659, 784, 1047].forEach((f, i) => pluck(f, t + 0.09 + i * 0.075, 0.13)); },   // 딸깍! 띠리링
    wmotor(d) { const t = ctx.currentTime, n = d || 0.6; osc('sawtooth', 128, 142, t, n, 0.07, sfxBus, 0.04); osc('square', 257, 284, t, n, 0.025, sfxBus, 0.04); for (let i = 0; i * 0.06 < n; i++) noise(t + i * 0.06, 0.03, 0.05, 1900, 1.2); },   // 집게 내려오는 모터 (d 초)
    wshotgun() { const t = ctx.currentTime; noise(t, 0.07, 0.9, 1700, 0.4); noise(t, 0.34, 0.8, 420, 0.6, 'lowpass'); osc('sine', 190, 38, t, 0.28, 0.6, sfxBus, 0.001); },   // 쾅
    wsquirt() { const t = ctx.currentTime; noise(t, 0.2, 0.22, 3400, 1.1); osc('sine', 900, 1700, t, 0.12, 0.14, sfxBus, 0.005); },   // 물총 찍-
    wslap(k) { const t = ctx.currentTime, n = Math.min(5, k || 0); noise(t, 0.022, 0.95, 2500, 0.5); noise(t, 0.09, 0.5 + n * 0.05, 1150, 0.7); osc('triangle', 430, 110, t, 0.07, 0.4, sfxBus, 0.001); osc('sine', 170, 54, t, 0.14 + n * 0.02, 0.4 + n * 0.05, sfxBus, 0.002); },   // 쫘악!
    wstep(k) { const t = ctx.currentTime, p = 0.16 + Math.min(3, k || 0) * 0.08; noise(t, 0.03, p, 1100, 0.9); osc('triangle', 210, 90, t, 0.05, p, sfxBus, 0.001); },   // 슬리퍼 탁탁
    wyell() { const t = ctx.currentTime; osc('sawtooth', 430, 620, t, 0.1, 0.17, sfxBus, 0.01); osc('sawtooth', 620, 360, t + 0.1, 0.24, 0.17, sfxBus, 0.01); osc('square', 865, 1240, t, 0.1, 0.05, sfxBus, 0.01); noise(t + 0.02, 0.28, 0.1, 1500, 0.8); },   // 야!!
    whop() { osc('sine', 260, 620, ctx.currentTime, 0.16, 0.34, sfxBus, 0.01); },   // 폴짝
    wsquash() {                                        // 찌부: 쿵 + 물컹 눌리는 소리
      const t = ctx.currentTime;
      osc('sine', 160, 42, t, 0.24, 0.7, sfxBus, 0.002); noise(t, 0.08, 0.36, 800, 0.7, 'lowpass'); osc('triangle', 520, 130, t + 0.03, 0.16, 0.2, sfxBus, 0.004);
    },
    siren() {                                          // 대장 등장 경고: 낮게 두 번 울리는 사이렌 + 쿵
      const t = ctx.currentTime;
      [0, 0.55].forEach((d) => { osc('sawtooth', 180, 330, t + d, 0.42, 0.14, sfxBus, 0.05); osc('triangle', 90, 165, t + d, 0.42, 0.24, sfxBus, 0.05); });
      taiko(t, 0.4);
    },
    boom() {                                           // 압살: 펑! 터지는 큰 울림 + 쏴아 흩어지는 소리 + 낮게 내려앉는 두 음
      const t = ctx.currentTime;
      osc('sine', 110, 32, t, 0.7, 0.8, sfxBus, 0.002); taiko(t, 0.6);
      noise(t, 0.5, 0.45, 900, 0.6, 'lowpass'); noise(t + 0.04, 0.7, 0.18, 3200, 0.7, 'highpass');
      for (let i = 0; i < 6; i++) noise(t + 0.12 + i * 0.06, 0.04, 0.12 - i * 0.015, 2400 + i * 500, 1.1);   // 조각들
      pluck(noteFreq(3), t + 0.3, 0.16); pluck(noteFreq(0), t + 0.46, 0.18);
    },
    host() {                                           // 사회자 멘트: 따뜻한 두 음
      const t = ctx.currentTime;
      pluck(noteFreq(7), t, 0.2); pluck(noteFreq(10), t + 0.1, 0.18);
    },
    hype() {                                           // 흥분 멘트: 둥 울림 + 밝은 팡파르 + 환호
      const t = ctx.currentTime; thump(t, 0.3);
      [5, 7, 8, 10].forEach((n, i) => pluck(noteFreq(n), t + 0.08 + i * 0.08, 0.22));
      noise(t + 0.1, 0.5, 0.2, 2200, 0.8, 'bandpass');
    },
    roll() {                                           // 시상식 북 연타: 점점 빨라지다가 쿵
      const t = ctx.currentTime; let at = 0, gap = 0.17;
      for (let i = 0; at < 1.7; i++) { noise(t + at, 0.06, 0.14 + i * 0.012, 900, 0.8, 'lowpass'); at += gap; gap = Math.max(0.045, gap * 0.9); }
      taiko(t + 1.75, 0.55);
    },
    tug(k) {                                           // 배팅 이벤트 대결 바 줄다리기: 영차! 하고 줄을 당기는 '쓱-턱' (당길수록 조금씩 높아지고 세져요)
      const t = ctx.currentTime, n = Math.max(0, Math.min(6, k || 0));
      noise(t, 0.13, 0.16 + n * 0.02, 600 + n * 110, 1.4, 'bandpass');                 // 줄이 손에 쓸리는 소리
      osc('triangle', 150 + n * 16, 105 + n * 12, t + 0.03, 0.14, 0.26 + n * 0.02, sfxBus, 0.004);   // 발을 버티는 '턱'
      osc('sine', 82, 60, t + 0.03, 0.18, 0.2, sfxBus, 0.006);
    },
    tugEnd() {                                         // 줄다리기가 끝나고 진짜 비율에 자리 잡을 때: 쿵 + 밝은 두 음 + 짧은 웅성임
      const t = ctx.currentTime; taiko(t, 0.42);
      pluck(noteFreq(7), t + 0.08, 0.2); pluck(noteFreq(10), t + 0.17, 0.2);
      noise(t + 0.1, 0.4, 0.1, 2000, 0.7, 'bandpass');
    },
    boo() {                                            // 봇이 우승했을 때: 맥빠진 뿌우
      const t = ctx.currentTime; osc('sawtooth', 240, 120, t, 0.6, 0.22); osc('sawtooth', 180, 90, t + 0.1, 0.6, 0.18);
    },
    bell() {                                           // 가게 문 종 "딸랑딸랑": 높은 종소리 네 번, 금속 울림(어긋난 배음)을 섞어서
      const t = ctx.currentTime;
      [0, 0.13, 0.27, 0.42].forEach((d, i) => {
        const f = (i % 2 ? 2480 : 2240) * (0.99 + Math.random() * 0.02), pk = 0.16 - i * 0.025;
        osc('sine', f, f, t + d, 0.9, pk, sfxBus, 0.002);
        osc('sine', f * 2.76, f * 2.76, t + d, 0.35, pk * 0.35, sfxBus, 0.002);
        osc('sine', f * 5.4, f * 5.4, t + d, 0.12, pk * 0.18, sfxBus, 0.001);
        noise(t + d, 0.02, pk * 0.5, 6000, 1.2, 'highpass');
      });
    },
    stamp() {                                          // 커피바 단골 도장 "쾅": 고무도장이 종이를 누르는 둔탁한 소리 + 종이 바스락 + 작은 방울
      const t = ctx.currentTime;
      osc('sine', 140, 60, t, 0.14, 0.5, sfxBus, 0.002);
      noise(t, 0.05, 0.3, 900, 0.7, 'lowpass'); noise(t + 0.01, 0.08, 0.1, 3000, 0.9, 'bandpass');
      pluck(noteFreq(10), t + 0.12, 0.1);
    },
    hi() {                                             // 커피바 인사 받았을 때: 작게 "띵동"
      const t = ctx.currentTime;
      pluck(noteFreq(9), t, 0.16); pluck(noteFreq(7), t + 0.14, 0.15);
    },
    bats() {                                           // 피라미드 박쥐 떼: 파닥파닥 날갯짓(짧은 바람 소리 여러 번) + 높은 찍찍
      const t = ctx.currentTime;
      for (let i = 0; i < 9; i++) noise(t + i * 0.07 + Math.random() * 0.02, 0.05, 0.16 + (i % 3) * 0.04, 1400 + Math.random() * 900, 1.2, 'bandpass');
      osc('sine', 3400, 4200, t + 0.12, 0.05, 0.06, sfxBus, 0.003); osc('sine', 3800, 4600, t + 0.34, 0.05, 0.05, sfxBus, 0.003);
    },
    seal(brk) {                                        // 잊혀진 파라오: 봉인이 흔들리는 낮은 울림 / 깨지는 '쩡!' + 반짝임
      const t = ctx.currentTime;
      if (!brk) { osc('sine', 48, 70, t, 1.5, 0.45, sfxBus, 0.5); osc('triangle', 96, 140, t + 0.2, 1.3, 0.12, sfxBus, 0.6); noise(t, 1.4, 0.08, 220, 0.7, 'lowpass'); return; }
      noise(t, 0.35, 0.35, 3200, 0.6, 'bandpass'); noise(t, 0.6, 0.15, 8000, 0.7, 'highpass');
      osc('sine', 1760, 1760, t + 0.02, 1.4, 0.14, sfxBus, 0.002); osc('sine', 2637, 2637, t + 0.06, 1.2, 0.09, sfxBus, 0.002); osc('sine', 3520, 3520, t + 0.1, 1.0, 0.06, sfxBus, 0.002);
    },
    pharaoh() {                                        // 파라오 등장: 성가대 같은 장엄한 화음(D 장조)이 천천히 부풀었다 사라져요
      const t = ctx.currentTime, dur = 3.6;
      [146.83, 220, 293.66, 369.99, 440, 587.33].forEach((f, i) => {
        [-6, 6].forEach((ct) => {
          const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
          o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = ct;
          fl.type = 'lowpass'; fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(1800, t + 1.4); fl.frequency.linearRampToValueAtTime(700, t + dur);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035 - i * 0.003, t + 1.1 + i * 0.08); g.gain.linearRampToValueAtTime(0.0001, t + dur);
          o.connect(fl); fl.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
        });
      });
      osc('sine', 1174.66, 1174.66, t + 0.9, 2.2, 0.06, sfxBus, 0.01); osc('sine', 1760, 1760, t + 1.3, 1.8, 0.04, sfxBus, 0.01);
    },
    sand(drop) {                                       // 피라미드 모래 함정: 예고 = 사르르 흘러내리는 작은 소리, 떨어질 때 = 쏴아 + 둔탁한 '퍽'
      const t = ctx.currentTime;
      if (!drop) { for (let i = 0; i < 6; i++) noise(t + i * 0.06, 0.09, 0.05, 4200 + Math.random() * 1500, 1.5, 'bandpass'); return; }
      noise(t, 0.45, 0.2, 2600, 0.6, 'bandpass'); noise(t + 0.05, 0.4, 0.12, 6000, 0.8, 'highpass');
      osc('sine', 120, 55, t + 0.28, 0.16, 0.35, sfxBus, 0.004); noise(t + 0.28, 0.08, 0.2, 500, 0.9, 'lowpass');
    },
    meow() {                                           // 고양이 "야옹": 톱니파를 목소리처럼 걸러서 높이를 올렸다 내려요
      const t = ctx.currentTime, k = 0.9 + Math.random() * 0.25, dur = 0.5;
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520 * k, t); o.frequency.linearRampToValueAtTime(820 * k, t + 0.14); o.frequency.exponentialRampToValueAtTime(470 * k, t + dur);
      f.type = 'bandpass'; f.Q.value = 3.2;
      f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2000, t + 0.16); f.frequency.linearRampToValueAtTime(1100, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.05); g.gain.setValueAtTime(0.32, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
    },
    temple() {                                         // 새해 종 '뎅—': 나무가 부딪는 소리 + 낮은 울림. 조금 어긋난 두 음이 겹쳐 '우웅 우웅' 맥놀이가 생겨요
      const t = ctx.currentTime;
      osc('sine', 150, 70, t, 0.18, 0.4, sfxBus, 0.002); noise(t, 0.09, 0.22, 700, 0.8, 'lowpass');
      [[98, 0.2, 7], [98.8, 0.18, 7], [196, 0.2, 6], [197.1, 0.17, 6], [294, 0.1, 4], [415, 0.09, 3], [523, 0.06, 2.2], [784, 0.04, 1.2], [1245, 0.025, 0.6]].forEach(([f, pk, d]) => osc('sine', f, f, t, d, pk, sfxBus, 0.005));
    },
    nypop(k) {                                         // 새해 폭죽: 멀리서 '펑' + 타닥타닥 (k 0~1 높낮이)
      const t = ctx.currentTime;
      osc('sine', 120 + 50 * k, 45, t, 0.3, 0.16, sfxBus, 0.003); noise(t, 0.2, 0.09, 900 + 500 * k, 0.6, 'lowpass');
      for (let i = 0; i < 6; i++) noise(t + 0.16 + i * 0.06 + Math.random() * 0.04, 0.03, 0.035, 3500 + Math.random() * 2500, 1.3);
    },
    nytick(n) {                                        // 새해 카운트다운 10초: '똑', 마지막 셋은 조금 높고 크게
      const t = ctx.currentTime, f = n <= 3 ? 880 : 587;
      osc('triangle', f, f, t, 0.16, n <= 3 ? 0.26 : 0.18, sfxBus, 0.002); osc('sine', f * 2, f * 2, t, 0.08, 0.06, sfxBus, 0.002);
    },
    wheel(k) {                                         // 새해 룰렛: 칸을 넘을 때 바늘이 '톡' (k = 0 처음 ~ 1 멈추기 직전, 느려질수록 또렷하고 높아져요)
      const t = ctx.currentTime, f = 520 + 260 * k;
      osc('triangle', f, f * 0.7, t, 0.05, 0.1 + 0.1 * k, sfxBus, 0.001);
      noise(t, 0.02, 0.06 + 0.06 * k, 2600, 1.4);
    },
    record() {                                         // 신기록 '띠링': 맑은 종 두 음이 올라가고, 뒤에서 작은 폭죽이 '톡톡' 터져요
      const t = ctx.currentTime;
      [[1568, 0, 0.2], [2093, 0.11, 0.18]].forEach(([f, d, pk]) => {       // 솔(G6) → 도(C7)
        osc('sine', f, f, t + d, 0.75, pk, sfxBus, 0.002);
        osc('sine', f * 2.01, f * 2.01, t + d, 0.25, pk * 0.25, sfxBus, 0.002);   // 종 같은 배음
      });
      pluck(noteFreq(10), t + 0.11, 0.12);
      for (let i = 0; i < 5; i++) noise(t + 0.2 + i * 0.09 + Math.random() * 0.03, 0.035, 0.09 - i * 0.012, 3200 + i * 450, 1.2);   // 톡톡 터지는 작은 불꽃
      noise(t + 0.22, 0.6, 0.05, 7000, 0.6, 'highpass');                   // 반짝이는 잔향
    },
    // ---------- 결투장 (12/18) — 몬스터 대결 전용. play(이름, 값, { pan, wet, duck }) 로 불러요 ----------
    hit() {                                            // 보통 공격: 짧은 바람 + 둔탁한 '퍽' + 톡 튀는 소리
      const t = ctx.currentTime;
      noise(t, 0.09, 0.18, 1800, 0.9, 'bandpass');
      osc('sine', 190, 70, t + 0.05, 0.16, 0.62, sfxBus, 0.002); osc('triangle', 520, 260, t + 0.05, 0.05, 0.22, sfxBus, 0.001);
      noise(t + 0.05, 0.06, 0.32, 1200, 0.8, 'lowpass');
    },
    hitHeavy() {                                       // 강한 공격: 깊은 '쿵' + 부서지는 조각 + 낮게 깔리는 울림
      const t = ctx.currentTime;
      noise(t, 0.12, 0.22, 900, 0.7, 'bandpass');
      osc('sine', 150, 38, t + 0.04, 0.42, 0.9, sfxBus, 0.002); osc('square', 300, 90, t + 0.04, 0.06, 0.12, sfxBus, 0.001);
      noise(t + 0.04, 0.16, 0.5, 700, 0.7, 'lowpass');
      for (let i = 0; i < 5; i++) noise(t + 0.1 + i * 0.045 + Math.random() * 0.02, 0.035, 0.12 - i * 0.02, 2200 + i * 500 + Math.random() * 400, 1.2);
    },
    crit() {                                           // 치명타·효과 굉장: '쉭' 베는 소리 → 큰 '쾅' → 맑게 '챙' 울림
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(1500 * PK, t); f.frequency.exponentialRampToValueAtTime(7000 * PK, t + 0.12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + 0.2);
      osc('sine', 130, 34, t + 0.12, 0.55, 0.75, sfxBus, 0.002); noise(t + 0.12, 0.2, 0.55, 650, 0.7, 'lowpass');
      osc('sine', 1975, 1975, t + 0.14, 0.7, 0.1, sfxBus, 0.002); osc('sine', 2960, 2960, t + 0.14, 0.45, 0.06, sfxBus, 0.002);
    },
    skill(type) {                                      // 기술 쓰기: 모으는 소리 + 타입마다 다른 소리
      const t = ctx.currentTime;
      osc('sine', 220, 660, t, 0.28, 0.16, sfxBus, 0.12); osc('triangle', 330, 990, t, 0.28, 0.08, sfxBus, 0.12);   // 기 모으기 (올라가는 소리)
      const T = t + 0.26, ty = type || 'cosmic';
      if (ty === 'fire') {                             // 화르륵 불길 + 탁탁 불티
        noise(T, 0.6, 0.42, 700, 0.5, 'lowpass'); noise(T, 0.5, 0.18, 2400, 0.6, 'bandpass');
        for (let i = 0; i < 8; i++) noise(T + 0.05 + Math.random() * 0.5, 0.02, 0.12, 3500 + Math.random() * 2500, 2);
        osc('sine', 110, 55, T, 0.4, 0.4, sfxBus, 0.01);
      } else if (ty === 'water') {                     // 철썩 물결 + 보글 방울
        noise(T, 0.45, 0.65, 1000, 0.6, 'lowpass'); noise(T + 0.05, 0.35, 0.25, 3000, 0.8, 'bandpass');
        for (let i = 0; i < 6; i++) { const f = 500 + Math.random() * 700; osc('sine', f, f * 1.8, T + 0.1 + i * 0.07, 0.06, 0.2, sfxBus, 0.003); }
      } else if (ty === 'grass') {                     // 사락사락 잎 소리 + 덩굴 '착'
        for (let i = 0; i < 7; i++) noise(T + i * 0.05, 0.08, 0.14, 3800 + Math.random() * 2000, 1.4, 'bandpass');
        noise(T + 0.38, 0.05, 0.4, 2000, 1.2, 'bandpass'); osc('triangle', 300, 120, T + 0.38, 0.1, 0.3, sfxBus, 0.001);
      } else if (ty === 'elec') {                      // 지지직 전기 + 번개 '콰직'
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70 * PK, T);
        const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'square'; lfo.frequency.value = 38; lg.gain.value = 0.09;
        g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.11, T + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, T + 0.5);
        lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(sfxBus); o.start(T); lfo.start(T); o.stop(T + 0.55); lfo.stop(T + 0.55);
        noise(T + 0.3, 0.25, 0.35, 3000, 0.5, 'highpass'); osc('sine', 120, 40, T + 0.3, 0.35, 0.42, sfxBus, 0.002);
      } else if (ty === 'light') {                     // 반짝이는 종소리 화음이 올라가요
        [1047, 1319, 1568, 2093].forEach((f, i) => { osc('sine', f, f, T + i * 0.06, 0.9, 0.11, sfxBus, 0.004); osc('sine', f * 2.01, f * 2.01, T + i * 0.06, 0.3, 0.03, sfxBus, 0.002); });
        noise(T, 0.8, 0.06, 8000, 0.6, 'highpass');
      } else if (ty === 'dark') {                      // 낮게 빨려 드는 '우웅' + 묵직한 쿵
        osc('sawtooth', 55, 110, T, 0.6, 0.12, sfxBus, 0.3); osc('sine', 82, 41, T + 0.35, 0.5, 0.55, sfxBus, 0.003);
        noise(T, 0.55, 0.22, 400, 0.6, 'lowpass');
      } else {                                         // 코스믹: 여러 빛이 섞인 반짝 + 쿵
        [880, 1175, 1397].forEach((f, i) => osc('triangle', f, f * 1.5, T + i * 0.05, 0.4, 0.08, sfxBus, 0.004));
        osc('sine', 120, 50, T + 0.15, 0.4, 0.45, sfxBus, 0.003); noise(T, 0.5, 0.1, 5000, 0.6, 'highpass');
      }
    },
    gauge() {                                          // 기술 게이지가 다 찼어요: 짧게 올라가는 '띠링'
      const t = ctx.currentTime;
      osc('sine', 880, 880, t, 0.25, 0.14, sfxBus, 0.003); osc('sine', 1319, 1319, t + 0.07, 0.4, 0.14, sfxBus, 0.003);
      noise(t + 0.07, 0.25, 0.04, 7000, 0.6, 'highpass');
    },
    swap() {                                           // 교체: '휙' 지나가는 바람 + 펑 연기
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(600 * PK, t); f.frequency.exponentialRampToValueAtTime(3200 * PK, t + 0.18); f.frequency.exponentialRampToValueAtTime(900 * PK, t + 0.3);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + 0.35);
      noise(t + 0.24, 0.18, 0.4, 500, 0.7, 'lowpass'); osc('sine', 330, 495, t + 0.26, 0.12, 0.2, sfxBus, 0.003);
    },
    ko() {                                             // 쓰러짐: 털썩 쓰러지는 '쿵' + 내려가는 '삐요~'
      const t = ctx.currentTime;
      osc('sine', 120, 40, t, 0.5, 1.0, sfxBus, 0.002); noise(t, 0.2, 0.55, 500, 0.7, 'lowpass');
      noise(t + 0.08, 0.4, 0.08, 1200, 0.8, 'bandpass');
      osc('triangle', 1400, 380, t + 0.25, 0.7, 0.1, sfxBus, 0.01);
    },
    dmax() {                                           // 폭주: 땅이 울리며 차오르다가 '쾅'
      const t = ctx.currentTime;
      osc('sawtooth', 40, 90, t, 0.9, 0.1, sfxBus, 0.6); noise(t, 0.9, 0.14, 300, 0.7, 'lowpass');
      osc('sine', 60, 240, t, 0.9, 0.12, sfxBus, 0.5);
      osc('sine', 110, 30, t + 0.9, 0.9, 0.6, sfxBus, 0.002); taiko(t + 0.9, 0.4);
      noise(t + 0.9, 0.7, 0.3, 900, 0.6, 'lowpass'); noise(t + 0.92, 0.9, 0.16, 4000, 0.7, 'highpass');
    },
    dmaxRise() {                                       // 폭주 변신 시작 (12/18): 하늘이 어두워지며 '우르릉' 2초 차오름 + 바람
      const t = ctx.currentTime;
      osc('sawtooth', 32, 70, t, 2.0, 0.09, sfxBus, 1.4); osc('sine', 45, 110, t, 2.0, 0.16, sfxBus, 1.3);
      noise(t, 2.0, 0.16, 180, 0.7, 'lowpass'); noise(t + 0.3, 1.6, 0.05, 2400, 1.2, 'bandpass');
    },
    dmaxStep(i) {                                      // 폭주 변신: 한 단계 커질 때 '쿵' (단계마다 더 무겁게)
      const t = ctx.currentTime, k = 1 + (i || 0) * 0.35;
      osc('sine', 95, 34, t, 0.55, 0.42 * k, sfxBus, 0.002); noise(t, 0.12, 0.3 * k, 380, 0.8, 'lowpass');
    },
    heart(i) {                                         // 레드 부활 (12/20): 심장박동 '두-근' (낮은 쿵 두 번, 박동마다 조금씩 세져요)
      const t = ctx.currentTime, k = 1 + (i || 0) * 0.3;
      osc('sine', 78, 38, t, 0.32, 0.75 * k, sfxBus, 0.004); noise(t, 0.06, 0.18 * k, 260, 0.8, 'lowpass');
      osc('sine', 64, 32, t + 0.2, 0.4, 0.55 * k, sfxBus, 0.004); noise(t + 0.2, 0.06, 0.12 * k, 220, 0.8, 'lowpass');
    },
    rvCut() {                                          // 레드 컷인: 빨간 띠가 '쉬익' 가로지르고 낮은 '둥'
      const t = ctx.currentTime;
      noise(t, 0.32, 0.22, 1800, 0.9, 'bandpass'); noise(t + 0.04, 0.26, 0.1, 5200, 1.1, 'bandpass');
      osc('sine', 90, 45, t + 0.12, 0.7, 0.4, sfxBus, 0.004); osc('triangle', 220, 210, t + 0.12, 0.8, 0.05, sfxBus, 0.01);
    },
    pillar() {                                         // 불기둥: 땅속에서 '우르릉' 올라와 '화르륵' 솟는 불길
      const t = ctx.currentTime;
      osc('sawtooth', 36, 80, t, 1.2, 0.1, sfxBus, 0.5); osc('sine', 50, 140, t, 1.1, 0.16, sfxBus, 0.4);
      noise(t, 1.3, 0.2, 260, 0.7, 'lowpass');
      [0.2, 0.42, 0.6, 0.8, 1.0].forEach((d, k) => noise(t + d, 0.35, 0.11 + k * 0.015, 900 + k * 300, 0.6, 'bandpass'));
      noise(t + 0.25, 1.1, 0.06, 3800, 0.8, 'highpass');
    },
    awaken() {                                         // 「각성」 도장: 무거운 '쾅' + 쇳소리 울림
      const t = ctx.currentTime;
      osc('sine', 130, 34, t, 0.7, 1.0, sfxBus, 0.002); taiko(t, 0.6); noise(t, 0.3, 0.5, 700, 0.6, 'lowpass');
      [523, 784, 1047].forEach((f, k) => osc('triangle', f, f * 0.99, t + 0.04, 1.2 - k * 0.2, 0.06, sfxBus, 0.006));
      noise(t + 0.02, 0.9, 0.08, 4200, 0.7, 'highpass');
    },
    gong() {                                           // 배틀 시작: 징 '징~' + 관중 함성
      const t = ctx.currentTime;
      [[110, 0.5], [163, 0.25], [227, 0.2], [301, 0.12], [388, 0.08]].forEach(([f, pk]) => osc('sine', f, f * 0.99, t, 2.2, pk, sfxBus, 0.004));
      noise(t, 0.05, 0.3, 800, 0.7, 'lowpass');
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      src.connect(f); f.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + 1.9);
    },
    win() {                                            // 승리: 올라가는 펜타토닉 뒤에 밝은 화음 + 심벌 같은 반짝임
      const t = ctx.currentTime; thump(t, 0.32);
      [0, 1, 2, 3, 5].forEach((n, i) => pluck(noteFreq(n), t + i * 0.1, 0.22));
      [5, 7, 8, 10].forEach((n, i) => pluck(noteFreq(n), t + 0.62 + i * 0.03, 0.2));
      noise(t + 0.62, 1.0, 0.1, 6500, 0.6, 'highpass');
    }
  };

  // opt (12/18 결투장): pan = 좌우(-1 왼쪽 ~ 1 오른쪽), wet = 콜로세움 울림 양(0~1), pitch = 높낮이 흔들기 폭(0.06 = ±6%), duck = 배경음악을 잠깐 줄일 비율(0~1)
  // 효과음 파일이 있으면(FILES, 2단계) 그 소리를, 없으면 위 SFX 합성 소리를 내요
  function play(name, arg, opt) {
    if (!sfxOn()) return;
    const o = opt || {}, bus = sfxBus;
    try {
      PK = o.pitch ? 1 + (Math.random() * 2 - 1) * o.pitch : 1;
      if (o.pan || o.wet) {
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
        if (p.pan) p.pan.value = Math.max(-1, Math.min(1, o.pan || 0));
        p.connect(bus);
        if (o.wet && verb) { const w = ctx.createGain(); w.gain.value = o.wet; p.connect(w); w.connect(verb); }
        sfxBus = p;
      }
      if (o.duck) duck(o.duck);
      const key = opt ? FILE_OF(name, arg) : '';   // 파일은 결투장 소리(opt 가 있을 때)만 — 일반 게임의 win·over 는 그대로 합성
      if (key && bufs[key]) sample(bufs[key]); else SFX[name](arg);
    } catch (e) { console.warn('효과음 오류', e); } finally { sfxBus = bus; PK = 1; }
  }
  // 배경음악을 r 만큼 줄였다가 0.5초 동안 되돌려요 (큰 공격이 묻히지 않게)
  function duck(r) {
    if (!duckBus) return;
    const t = ctx.currentTime, g = duckBus.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1 - r, t + 0.03); g.setTargetAtTime(1, t + 0.18, 0.18);
  }
  // ---------- 효과음 파일 (2단계: audio/sfx/<이름>.mp3) ----------
  // FILES 에 이름을 적으면 그 파일을 써요. 기술은 'sk-<타입>' (예: sk-fire), 나머지는 play 이름 그대로 (hit, hitHeavy → 'hit-heavy' 처럼 소문자-로)
  const FILES = ['hit', 'hit-heavy', 'crit', 'gauge', 'sk-fire', 'sk-water', 'sk-grass', 'sk-elec', 'sk-light', 'sk-dark', 'swap', 'ko', 'dmax', 'start', 'win', 'lose', 'shatter'];   // 12/18 사용자가 GPT로 뽑은 16개 (4묶음을 무음으로 잘라 -3dB 맞춤, 96kbps 모노) + shatter(폭주 포효 유리 깨짐, 앞뒤 무음 자름)
  const FILE_NAME = { hitHeavy: 'hit-heavy', gong: 'start', over: 'lose' };
  const FILE_OF = (name, arg) => { const k = name === 'skill' ? 'sk-' + (arg || 'cosmic') : (FILE_NAME[name] || name); return FILES.includes(k) ? k : ''; };
  const bufs = {};
  function preload() {
    if (!ctx) return;
    FILES.forEach((k) => { if (bufs[k] !== undefined) return; bufs[k] = null; fetch(`./audio/sfx/${k}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { bufs[k] = b; }).catch(() => { delete bufs[k]; }); });
  }
  function sample(buf) {
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.playbackRate.value = PK; g.gain.value = 0.62;   // 합성 소리들과 크기 맞춤
    src.connect(g); g.connect(sfxBus); src.start();
  }

  function buzz(pattern) {                             // 안드로이드 진동 (아이폰은 지원 안 해요)
    if (!s.vibrate || s.muted) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* 무시 */ }
  }

  window.addEventListener('game2048:move', () => play('move'));
  window.addEventListener('game2048:merge', (e) => {
    const values = (e.detail && e.detail.values) || [];
    if (!values.length) return;
    play('merge', values);
    if (Math.max(...values) >= 128) buzz(18);
  });
  window.addEventListener('game2048:undo', () => play('undo'));
  window.addEventListener('game2048:over', () => { play('over'); buzz([90, 60, 160]); });
  window.addEventListener('game2048:win', () => { play('win'); buzz([40, 40, 40, 40, 120]); });
  window.addEventListener('game2048:newbest', () => { play('record'); buzz([25, 50, 25]); });

  // ---------- 설정 화면 / 소리 버튼 ----------
  const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true">'
    + '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="wave" d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>'
    + '<path class="slash" d="M16 9l5 6M21 9l-5 6"/></svg>';
  document.querySelectorAll('[data-sound-toggle]').forEach((b) => { b.innerHTML = ICON; });

  function refreshUI() {
    document.querySelectorAll('[data-sound-toggle]').forEach((b) => {
      b.classList.toggle('off', s.muted);
      b.setAttribute('aria-pressed', s.muted ? 'true' : 'false');
    });
    if ($('optMusic')) {
      $('optMusic').checked = s.music; $('optSfx').checked = s.sfx; $('optVib').checked = s.vibrate;
      $('optMusicVol').value = Math.round(s.musicVol * 100); $('optSfxVol').value = Math.round(s.sfxVol * 100);
    }
  }

  function set(key, val) {
    s[key] = typeof DEFAULTS[key] === 'boolean' ? !!val : clamp01(val);
    save(); applyVolumes(); syncMusic(); changed();
  }

  // 커피바에서 쓰는 음악 조작 (곡 고르기·재생/멈춤·반복 방식). 설정 화면의 음악 스위치·크기와 같은 값을 써요
  const playingNow = () => !s.muted && s.music;
  const music = {
    tracks: LIST,
    locked,
    state() { return { track: s.track, mode: s.mode, on: playingNow(), vol: s.musicVol, ready: !!ctx && ctx.state === 'running' }; },
    select(i) {
      if (!(i >= 0 && i < LIST.length) || locked(i)) return;
      unlock();
      const same = i === s.track && cur && cur.idx === i && playingNow();
      s.track = i; s.music = true; s.muted = false; save(); applyVolumes(); syncMusic(!same); changed();
    },
    step(dir) { music.select(pickNext(s.track, dir)); },
    setOn(on) { unlock(); if (on) { s.music = true; s.muted = false; } else s.music = false; save(); applyVolumes(); syncMusic(); changed(); },
    setMode(id) { if (!MODES.includes(id)) return; s.mode = id; save(); syncMusic(); changed(); },
    setVol(v) { set('musicVol', v); },
    rate: (r) => setRate(r),
    hush: (r, sec) => hush(r, sec)
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sound-toggle]')) { unlock(); set('muted', !s.muted); }
    if (e.target.closest('.menu__btn, .btn, .topbar__back, .pick button, [data-sound-toggle]')) play('click');
  });
  if ($('optMusic')) {
    $('optMusic').addEventListener('change', (e) => set('music', e.target.checked));
    $('optSfx').addEventListener('change', (e) => { set('sfx', e.target.checked); if (e.target.checked) play('click'); });
    $('optVib').addEventListener('change', (e) => { set('vibrate', e.target.checked); if (e.target.checked) buzz(30); });
    $('optMusicVol').addEventListener('input', (e) => set('musicVol', e.target.value / 100));
    $('optSfxVol').addEventListener('input', (e) => set('sfxVol', e.target.value / 100));
    $('optSfxVol').addEventListener('change', () => play('merge', [64]));   // 놓았을 때 크기를 들어볼 수 있게
  }
  refreshUI();
  window.addEventListener('gold:change', () => { if (fixTrack()) { syncMusic(true); changed(); } });   // 로그아웃·계정 바꿈으로 잠기면 기본 곡으로

  // 확인용 (콘솔에서 AppSound.status() 로 볼 수 있어요)
  window.AppSound = {
    play, buzz, music, preload,   // preload: 결투장에 들어갈 때 효과음 파일을 미리 불러요
    status() { return { state: ctx ? ctx.state : 'locked', music: ctx ? +musicBus.gain.value.toFixed(3) : 0, track: cur ? cur.idx : null, left: cur && ctx ? Math.round(remaining(cur)) : 0, loop: !!(cur && cur.src.loop), settings: Object.assign({}, s) }; },
    seek(sec) {   // (시험용) 지금 곡의 sec 초 지점으로 건너뛰어요
      if (!cur || !ctx) return;
      const old = cur; cur = null; old.src.onended = null; try { old.src.stop(); } catch (e) { /* 무시 */ }
      load(old.idx).then((buf) => {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = (s.mode === 'one');
        const g = ctx.createGain(); g.gain.value = 1; src.connect(g); g.connect(musicBus);
        const at = ctx.currentTime + 0.02; src.start(at, sec);
        const node = { idx: old.idx, src, gain: g, t0: at - sec, dur: buf.duration };
        src.onended = () => { if (cur === node) { cur = null; advance(); } };
        cur = node; arm();
      });
    }
  };
})();
