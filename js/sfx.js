// 程式產生的音效：全部用 WebAudio 現場合成，不用任何音檔
const SFX = (() => {
  let ctx = null, out = null, noiseBuf = null, drone = null;
  let muted = localStorage.getItem('knight.mute') === '1';

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    out.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startDrone();
  }
  // 瀏覽器規定要使用者先互動過才能發聲
  ['pointerdown', 'keydown'].forEach(e => addEventListener(e, init, { capture: true }));

  const ok = () => ctx && !muted && ctx.state === 'running';
  const now = () => ctx.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // 包絡：t0 起音、atk 秒爬到 peak、dec 秒衰減
  function env(g, t0, peak, atk, dec) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + atk + dec);
  }
  function noise({ t = 0, dur = 0.3, peak = 0.5, atk = 0.005, type = 'bandpass', f0 = 1000, f1 = f0, q = 1, rate = 1 }) {
    const t0 = now() + t, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.playbackRate.value = rate;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    env(g, t0, peak, atk, dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t0, Math.random()); s.stop(t0 + atk + dur + 0.05);
  }
  function tone({ t = 0, dur = 0.3, peak = 0.4, atk = 0.005, type = 'sine', f0 = 200, f1 = f0, vib = 0, vibF = 6, lp = 0 }) {
    const t0 = now() + t, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + atk + dur);
    if (vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = vibF; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency);
      l.start(t0); l.stop(t0 + atk + dur + 0.05);
    }
    env(g, t0, peak, atk, dur);
    let node = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
    node.connect(g); g.connect(out);
    o.start(t0); o.stop(t0 + atk + dur + 0.05);
  }

  // 地牢底噪：很低的兩個鋸齒波互相拍頻，加上過濾過的風聲
  function startDrone() {
    const g = ctx.createGain(); g.gain.value = 0.035;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    [43, 43.6, 64.5].forEach(fr => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); });
    const w = ctx.createBufferSource(); w.buffer = noiseBuf; w.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 400; wf.Q.value = 0.7;
    const wg = ctx.createGain(); wg.gain.value = 0.25;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.2;
    lfo.connect(lg); lg.connect(wg.gain); lfo.start();
    w.connect(wf); wf.connect(wg); wg.connect(f); w.start();
    f.connect(g); g.connect(out);
    drone = g;
  }

  const S = {
    // 揮砍：一陣由低往高掃的風切
    swing(power) {
      noise({ dur: power ? 0.32 : 0.22, peak: power ? 0.55 : 0.4, atk: power ? 0.12 : 0.08, f0: 350, f1: power ? 2600 : 2000, q: 2.2 });
    },
    // 砍進肉：悶響 + 濕黏的短噪音
    flesh(power) {
      tone({ dur: 0.16, peak: power ? 0.7 : 0.5, f0: power ? 130 : 160, f1: 45 });
      noise({ dur: 0.18, peak: power ? 0.6 : 0.42, type: 'lowpass', f0: 1400, f1: 300, rate: 0.6 });
      noise({ t: 0.02, dur: 0.12, peak: 0.18, f0: 2400, f1: 900, q: 4 });
    },
    // 骨裂：幾下很密的高頻劈啪
    crack() {
      for (let i = 0; i < 4; i++) noise({ t: i * rnd(0.012, 0.025), dur: 0.05, peak: rnd(0.35, 0.55), atk: 0.001, type: 'highpass', f0: rnd(1800, 3200), f1: 1500 });
      tone({ dur: 0.08, peak: 0.3, type: 'square', f0: 320, f1: 90, lp: 1200 });
    },
    // 斷肢：骨裂 + 肉 + 一串血噴的嘶聲
    sever() {
      S.flesh(true); S.crack();
      noise({ t: 0.08, dur: 0.7, peak: 0.25, atk: 0.04, f0: 3000, f1: 1200, q: 0.8 });
      noise({ t: 0.35, dur: 0.4, peak: 0.12, atk: 0.03, f0: 2500, f1: 1000, q: 0.8 });
    },
    // 拔刀：濕黏的抽離
    yank(power) {
      noise({ dur: 0.14, peak: power ? 0.35 : 0.25, atk: 0.02, type: 'lowpass', f0: 600, f1: 1800, rate: 0.5 });
    },
    // 金屬碰撞：幾個不和諧泛音
    clang(soft) {
      const b = rnd(520, 640), p = soft ? 0.12 : 0.22;
      [1, 2.76, 5.4, 8.9].forEach((m, i) => tone({ dur: soft ? 0.3 : 0.6 - i * 0.1, peak: p / (i + 1), atk: 0.001, type: i ? 'sine' : 'triangle', f0: b * m, f1: b * m * 0.99 }));
      noise({ dur: 0.05, peak: soft ? 0.2 : 0.4, atk: 0.001, type: 'highpass', f0: 3000 });
    },
    // 角力：刃貼刃磨擦
    grind() {
      noise({ dur: 0.6, peak: 0.25, atk: 0.1, f0: 1800, f1: 2600, q: 8 });
      S.clang(true);
    },
    dodge() { noise({ dur: 0.18, peak: 0.25, atk: 0.06, type: 'lowpass', f0: 500, f1: 1400, rate: 0.7 }); },
    // 慘叫：怪物是帶顫音的粗鋸齒、騎士是低沉的悶哼
    scream(who) {
      if (who === 'p') {
        tone({ dur: 0.55, peak: 0.3, atk: 0.04, type: 'sawtooth', f0: 170, f1: 110, vib: 6, vibF: 7, lp: 900 });
        noise({ dur: 0.45, peak: 0.08, atk: 0.04, f0: 700, f1: 400, q: 3 });
      } else {
        const f = rnd(380, 520);
        tone({ dur: 0.95, peak: 0.28, atk: 0.06, type: 'sawtooth', f0: f, f1: f * 0.55, vib: 28, vibF: rnd(9, 13), lp: 2600 });
        tone({ dur: 0.85, peak: 0.12, atk: 0.06, type: 'square', f0: f * 1.49, f1: f * 0.8, vib: 35, vibF: 11, lp: 2000 });
        noise({ dur: 0.9, peak: 0.12, atk: 0.05, f0: 1600, f1: 800, q: 2 });
      }
    },
    grunt() { tone({ dur: 0.2, peak: 0.22, atk: 0.02, type: 'sawtooth', f0: rnd(120, 150), f1: 90, lp: 700 }); },
    // 鋸肉：一推一拉
    saw(i = 0) {
      noise({ dur: 0.14, peak: 0.3, atk: 0.04, f0: 900, f1: 1900, q: 3, rate: 0.8 });
      noise({ t: 0.15, dur: 0.13, peak: 0.28, atk: 0.04, f0: 1900, f1: 800, q: 3, rate: 0.8 });
      if (i === 2) S.crack();
    },
    // 柄頭砸頭：硬又悶
    thunk() {
      tone({ dur: 0.12, peak: 0.6, atk: 0.002, f0: 220, f1: 70 });
      noise({ dur: 0.06, peak: 0.4, atk: 0.001, type: 'bandpass', f0: 1200, q: 1.5 });
      tone({ t: 0.05, dur: 0.5, peak: 0.05, f0: 2200, f1: 2150, vib: 30, vibF: 5 }); // 耳鳴
    },
    // 撞牆：低頻轟一聲 + 碎石
    slam() {
      tone({ dur: 0.45, peak: 0.85, atk: 0.003, f0: 90, f1: 32 });
      noise({ dur: 0.35, peak: 0.6, atk: 0.002, type: 'lowpass', f0: 900, f1: 120 });
      for (let i = 0; i < 6; i++) noise({ t: 0.1 + i * rnd(0.03, 0.07), dur: 0.05, peak: rnd(0.08, 0.18), atk: 0.001, f0: rnd(1500, 3500), q: 3 });
    },
    // 倒地
    thud() {
      tone({ dur: 0.3, peak: 0.6, atk: 0.003, f0: 75, f1: 38 });
      noise({ dur: 0.25, peak: 0.35, type: 'lowpass', f0: 500, f1: 100 });
    },
    whiff() { noise({ dur: 0.25, peak: 0.2, atk: 0.1, f0: 600, f1: 300, q: 1.5 }); },
    // 打斷：短促的金屬叮
    interrupt() { tone({ dur: 0.25, peak: 0.18, atk: 0.002, type: 'triangle', f0: 1320, f1: 1250 }); tone({ t: 0.06, dur: 0.3, peak: 0.12, atk: 0.002, type: 'triangle', f0: 1760, f1: 1700 }); },
    // 敵人蓄力：低沉的吸氣/咆哮
    charge() { tone({ dur: 0.6, peak: 0.16, atk: 0.25, type: 'sawtooth', f0: 70, f1: 110, vib: 8, vibF: 18, lp: 500 }); },
    coin() { [0, 0.07].forEach((t, i) => tone({ t, dur: 0.2, peak: 0.12, atk: 0.002, type: 'triangle', f0: 1900 + i * 500 })); },
    // 升級 / 勝利：低沉的鐘
    bell() { [1, 2, 2.4, 3, 4.2].forEach((m, i) => tone({ dur: 2.2 - i * 0.3, peak: 0.16 / (i + 1), atk: 0.004, f0: 110 * m, f1: 110 * m * 0.998 })); },
    death() { tone({ dur: 2.5, peak: 0.25, atk: 0.3, type: 'sawtooth', f0: 110, f1: 40, lp: 400 }); S.bell(); },
    click() { noise({ dur: 0.03, peak: 0.12, atk: 0.001, type: 'highpass', f0: 2500 }); },
  };

  const api = {};
  Object.keys(S).forEach(k => { api[k] = (...a) => { if (ok()) try { S[k](...a); } catch (e) { console.warn("sfx", k, e); /* 音效失敗不影響遊戲 */ } }; });
  api.muted = () => muted;
  api.toggle = () => {
    muted = !muted;
    localStorage.setItem('knight.mute', muted ? '1' : '0');
    if (out) out.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
    return muted;
  };
  const btn = document.getElementById('mute');
  const show = () => { if (btn) btn.textContent = muted ? '🔇' : '🔊'; };
  if (btn) btn.addEventListener('click', () => { api.toggle(); show(); btn.blur(); });
  addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA/.test(e.target.tagName)) { api.toggle(); show(); } });
  show();
  return api;
})();
