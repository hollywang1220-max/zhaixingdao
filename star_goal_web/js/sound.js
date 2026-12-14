// 成就音效 v2：五声音阶 + 风铃/马林巴音色，柔和悦耳，零音频文件，支持静音
window.Sound = (function () {
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem('sg_muted') === '1'; } catch (e) {}

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // 风铃音色：基音 + 八度泛音 + 三倍频微光，指数长衰减，圆润不刺耳
  function bell(freq, start, dur, vol) {
    const c = ctx; if (!c) return;
    const t0 = c.currentTime + start;
    [[1, vol], [2, vol * 0.35], [3, vol * 0.12]].forEach(pair => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * pair[0];
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(pair[1], t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.1);
    });
  }

  // 柔和垫音（庆祝时铺底）
  function pad(freqs, start, dur, vol) {
    const c = ctx; if (!c) return;
    const t0 = c.currentTime + start;
    freqs.forEach(f => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.08);
      g.gain.linearRampToValueAtTime(0.0005, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.1);
    });
  }

  const fx = {
    // 摘星：马林巴上行三音 E5-G5-C6（五声音阶，明亮愉悦）
    checkin() {
      ensure();
      bell(659.25, 0, 0.5, 0.22);
      bell(783.99, 0.09, 0.55, 0.22);
      bell(1046.5, 0.18, 0.9, 0.26);
    },
    // 攒星提示：柔和小铃
    star() { ensure(); bell(987.77, 0, 0.7, 0.14); },
    // 可兑换：轻快两音上行
    canRedeem() { ensure(); bell(1046.5, 0, 0.5, 0.16); bell(1567.98, 0.14, 0.8, 0.18); },
    // 兑换心愿：风铃下行 C6-G5-E5，温柔华丽
    redeem() {
      ensure();
      bell(1046.5, 0, 0.7, 0.2);
      bell(783.99, 0.13, 0.75, 0.2);
      bell(659.25, 0.26, 1.0, 0.22);
      pad([261.63, 392.0], 0.2, 1.1, 0.05);
    },
    // 核销完成：C 大调琶音 + 柔和和弦垫，像小星星眨眼
    celebrate() {
      ensure();
      pad([523.25, 659.25, 783.99], 0, 1.6, 0.06);
      bell(523.25, 0, 0.6, 0.2);
      bell(659.25, 0.12, 0.6, 0.2);
      bell(783.99, 0.24, 0.6, 0.2);
      bell(1046.5, 0.36, 0.9, 0.24);
      bell(1567.98, 0.52, 1.2, 0.2);
    },
    // 扣分：低音下行，轻柔不刺耳
    deduct() { ensure(); bell(329.63, 0, 0.45, 0.18); bell(261.63, 0.13, 0.7, 0.18); },
    // 连续打卡：上行轮指
    streak() {
      ensure();
      bell(783.99, 0, 0.4, 0.16);
      bell(987.77, 0.1, 0.4, 0.16);
      bell(1174.66, 0.2, 0.8, 0.2);
    },
    // 宠物：喂食（轻快短双音，像小口吃东西）
    feed() { ensure(); bell(880, 0, 0.25, 0.12); bell(1174.66, 0.09, 0.4, 0.14); },
    // 宠物：升级（明亮小琶音）
    levelup() {
      ensure();
      bell(659.25, 0, 0.35, 0.16);
      bell(880, 0.1, 0.35, 0.16);
      bell(1174.66, 0.2, 0.35, 0.18);
      bell(1567.98, 0.3, 0.9, 0.2);
    },
    // 宠物：破壳（清脆碎裂 + 欢快上行）
    hatch() {
      ensure();
      bell(1318.5, 0, 0.2, 0.18);
      bell(987.77, 0.07, 0.2, 0.14);
      bell(1046.5, 0.16, 0.4, 0.2);
      bell(1318.5, 0.26, 0.5, 0.2);
      bell(1760, 0.38, 1.0, 0.22);
      pad([523.25, 659.25], 0.2, 1.0, 0.05);
    },
    // 宠物：稀有/神兽破壳·进化（华丽上行琶音 C5-E5-G5-C6-E6 + 和弦垫 + 尾音闪光）
    mythic() {
      ensure();
      pad([261.63, 329.63, 392.0], 0, 2.2, 0.05);
      bell(523.25, 0, 0.4, 0.18);
      bell(659.25, 0.11, 0.4, 0.18);
      bell(783.99, 0.22, 0.4, 0.2);
      bell(1046.5, 0.33, 0.5, 0.22);
      bell(1318.5, 0.46, 1.4, 0.24);
      bell(2093, 0.62, 1.6, 0.16);
    },
    // 宠物：摸头（温柔单音）
    pat() { ensure(); bell(739.99, 0, 0.5, 0.12); },
    // 宠物：洗澡（哗啦啦水声：带通滤波白噪声 + 洗完小亮音）
    bath() {
      ensure(); if (!ctx) return;
      const t0 = ctx.currentTime, dur = 1.6;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / d.length * Math.PI * 6));
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.15);
      g.gain.setValueAtTime(0.16, t0 + dur - 0.3);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start(t0); src.stop(t0 + dur);
      bell(1567.98, 1.45, 0.4, 0.1); bell(2093, 1.58, 0.5, 0.1);
    },
    // 宠物：扫帚（短促"唰唰"两下：高通白噪声）
    sweep() {
      ensure(); if (!ctx) return;
      const t0 = ctx.currentTime;
      [0, 0.18].forEach((off, i) => {
        const dur = 0.16;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * (1 - j / d.length);
        const src = ctx.createBufferSource(); src.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = i ? 2600 : 1800;
        const g = ctx.createGain();
        g.gain.setValueAtTime(i ? 0.2 : 0.14, t0 + off);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + off + dur);
        src.connect(f); f.connect(g); g.connect(ctx.destination);
        src.start(t0 + off); src.stop(t0 + off + dur + 0.05);
      });
    },
  };

  return {
    play(name) { if (muted) return; const f = fx[name]; if (f) try { f(); } catch (e) {} },
    isMuted() { return muted; },
    toggleMute() { muted = !muted; try { localStorage.setItem('sg_muted', muted ? '1' : '0'); } catch (e) {} return muted; },
    unlock() { ensure(); },
  };
})();
