// 효과음 — 소리 파일 없이 브라우저 안에서 직접 만든다 (WebAudio = 브라우저 속 작은 신시사이저).
(function () {
  var ctx = null, master = null, muted = false, off = false;

  function ensure() {
    if (off) return null;   // 검사 모드: 소리 장치를 아예 켜지 않는다
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(type, f0, f1, t0, dur, vol, lowpass) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.setValueAtTime(vol, t0 + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var out = g;
    if (lowpass) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = lowpass;
      g.connect(f); out = f;
    }
    o.connect(g); out.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(t0, dur, vol, freq, q) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0);
  }

  var SFX = {
    unlock: function () { ensure(); },
    disable: function () { off = true; },
    setMuted: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 1; },

    // 오토바이 경적 「빵빵」 — 살짝 어긋난 두 음을 두 번
    horn: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.02;
      [0, 0.24].forEach(function (off, i) {
        var d = i ? 0.34 : 0.16;
        tone('sawtooth', 415, 415, t + off, d, 0.22, 2400);
        tone('square', 523, 523, t + off, d, 0.12, 2400);
        tone('sawtooth', 208, 208, t + off, d, 0.10, 1200);
      });
    },

    // 캡슐이 통 안에서 굴러가는 「달그락」
    rattle: function (seconds) {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.02, n = Math.floor(seconds * 14);
      for (var i = 0; i < n; i++) {
        var at = t + (i / 14) + Math.random() * 0.04;
        noise(at, 0.05, 0.5, 1400 + Math.random() * 2200, 6);
        tone('triangle', 260 + Math.random() * 240, 180, at, 0.05, 0.08);
      }
    },

    // 캡슐이 출구에 「툭」
    thunk: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.01;
      tone('sine', 190, 60, t, 0.18, 0.5);
      noise(t, 0.08, 0.5, 500, 1);
    },

    // 캡슐이 열리는 「펑」
    pop: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.01;
      tone('sine', 520, 70, t, 0.28, 0.6);
      noise(t, 0.3, 0.9, 1800, 0.6);
    },

    // 축하 팡파르 (짧게 올라가는 네 음)
    fanfare: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.15;
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone('square', f, f, t + i * 0.13, i === 3 ? 0.5 : 0.12, 0.13, 3000);
        tone('triangle', f / 2, f / 2, t + i * 0.13, i === 3 ? 0.5 : 0.12, 0.16);
      });
    },

    // 폭죽 터지는 소리
    boom: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.01;
      noise(t, 0.5, 0.35, 700 + Math.random() * 900, 0.5);
    },

    // 복권 긁는 「사각」 (문지르는 동안 짧게 여러 번)
    scratch: function () {
      if (!ensure()) return;
      noise(ctx.currentTime + 0.005, 0.07, 0.28, 3200 + Math.random() * 2600, 2.5);
    },

    // 삿갓 섞는 「휙」 — step 이 커질수록 높고 짧아진다(점점 빨라지는 느낌)
    whoosh: function (step) {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.005, f = 500 + step * 130, d = Math.max(0.09, 0.22 - step * 0.015);
      noise(t, d, 0.5, f * 2, 1.2);
      tone('triangle', f, f * 1.7, t, d, 0.12);
    },

    // 「어디 있게?」 물음표 두 음
    ask: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.01;
      tone('square', 440, 440, t, 0.12, 0.14, 2500);
      tone('square', 660, 700, t + 0.16, 0.26, 0.14, 2500);
    },

    // 꽝일 때 「뿌~ 뿌~ 뿌우우」 (힘 빠지는 나팔)
    womp: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.12;
      [[311, 294, 0.3], [277, 262, 0.3], [247, 147, 0.9]].forEach(function (n, i) {
        tone('sawtooth', n[0], n[1], t + i * 0.36, n[2], 0.2, 900);
      });
    },

    // 삿갓을 틀렸을 때 놀리는 「얼레리 꼴레리」 (솔-미-라-솔-미)
    taunt: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.05;
      [[784, 0.2], [659, 0.14], [880, 0.14], [784, 0.2], [659, 0.32]].forEach(function (n, i, all) {
        var at = t; for (var k = 0; k < i; k++) at += all[k][1] + 0.03;
        tone('square', n[0], n[0], at, n[1], 0.1, 2600);
        tone('triangle', n[0] / 2, n[0] / 2, at, n[1], 0.12);
      });
    },

    // 명단에 없을 때 「삐빅」
    buzz: function () {
      if (!ensure()) return;
      var t = ctx.currentTime + 0.01;
      tone('sawtooth', 150, 150, t, 0.16, 0.22, 900);
      tone('sawtooth', 110, 110, t + 0.2, 0.3, 0.22, 900);
    },

    // 버튼 누르는 「톡」
    tap: function () {
      if (!ensure()) return;
      tone('triangle', 880, 660, ctx.currentTime + 0.005, 0.07, 0.2);
    }
  };
  window.SFX = SFX;
})();
