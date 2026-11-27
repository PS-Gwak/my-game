// 축하 연출 — 폭죽 · 색종이 · 동(VND) 지폐 흩날림. 전부 캔버스(투명 도화지)에 직접 그린다.
// 지폐는 실제 지폐 그림이 아니라 만화풍으로 그린 가짜다.
(function () {
  var canvas, g, W = 0, H = 0, dpr = 1, running = false, parts = [], timers = [], last = 0, hooked = false;
  var COLORS = ['#FFDD00', '#DA251D', '#ffffff', '#19b6a4', '#ff7eb6', '#ff9d1c'];
  var BILLS = [
    { bg: '#5fc7b8', ink: '#0d5d54', txt: '500K' },
    { bg: '#f29bb4', ink: '#8c2145', txt: '50K' },
    { bg: '#9fd16a', ink: '#33631a', txt: '100K' },
    { bg: '#8fb8ee', ink: '#1f4a86', txt: '200K' }
  ];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(x, y) {
    var c = COLORS[Math.floor(Math.random() * COLORS.length)], n = 34;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2, sp = 120 + Math.random() * 190;
      parts.push({ k: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c: i % 3 ? c : '#fff' });
    }
    if (window.SFX) window.SFX.boom();
  }

  function addBill() {
    parts.push({ k: 'bill', x: Math.random() * W, y: -40, vx: -30 + Math.random() * 60, vy: 70 + Math.random() * 90,
      r: Math.random() * 6.28, vr: -2 + Math.random() * 4, ph: Math.random() * 6.28, b: BILLS[Math.floor(Math.random() * BILLS.length)], s: 0.8 + Math.random() * 0.5 });
  }

  function addConfetti(n) {
    for (var i = 0; i < n; i++) {
      parts.push({ k: 'conf', x: Math.random() * W, y: -20 - Math.random() * H * 0.4, vx: -40 + Math.random() * 80, vy: 120 + Math.random() * 160,
        r: Math.random() * 6.28, vr: -6 + Math.random() * 12, ph: Math.random() * 6.28, c: COLORS[Math.floor(Math.random() * COLORS.length)] });
    }
  }

  function star(x, y, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
  }

  function drawBill(p) {
    var w = 74 * p.s, h = 36 * p.s, flip = Math.cos(p.ph);   // flip = 팔랑팔랑 뒤집히는 정도
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(flip) * 0.85 + 0.15);
    g.fillStyle = p.b.bg; g.strokeStyle = p.b.ink; g.lineWidth = 2;
    g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.fill(); g.stroke();
    g.lineWidth = 1; g.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
    g.fillStyle = '#fff8'; g.beginPath(); g.arc(-w / 2 + h / 2, 0, h * 0.3, 0, 6.28); g.fill();
    g.fillStyle = p.b.ink; star(-w / 2 + h / 2, 0, h * 0.2);
    g.font = '900 ' + Math.round(h * 0.42) + 'px -apple-system, "Apple SD Gothic Neo", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(p.b.txt + ' ₫', h * 0.28, 1);
    g.restore();
  }

  function frame(t) {
    if (!running) return;
    var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    g.clearRect(0, 0, W, H);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      if (p.k === 'spark') {
        p.vy += 160 * dt; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.9;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c;
        g.beginPath(); g.arc(p.x, p.y, 3.2, 0, 6.28); g.fill(); g.globalAlpha = 1;
      } else {
        p.ph += dt * 4; p.r += p.vr * dt * 0.4; p.x += (p.vx + Math.sin(p.ph) * 60) * dt; p.y += p.vy * dt;
        if (p.y > H + 60) { parts.splice(i, 1); continue; }
        if (p.k === 'bill') drawBill(p);
        else {
          g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.ph));
          g.fillStyle = p.c; g.fillRect(-5, -8, 10, 16); g.restore();
        }
      }
    }
    requestAnimationFrame(frame);
  }

  var FX = {
    // 축하 시작: 처음 몇 초는 폭죽을 몰아 쏘고, 그 뒤로는 지폐만 잔잔히 계속 내린다.
    celebrate: function () {
      FX.stop();
      canvas = document.getElementById('fx'); g = canvas.getContext('2d');
      resize(); if (!hooked) { hooked = true; window.addEventListener('resize', resize); }
      running = true; last = performance.now();
      var shots = 0;
      burst(W * 0.5, H * 0.25); addConfetti(70);
      for (var i = 0; i < 10; i++) addBill();
      timers.push(setInterval(function () {
        if (shots++ < 9) burst(W * (0.15 + Math.random() * 0.7), H * (0.1 + Math.random() * 0.3));
      }, 650));
      timers.push(setInterval(function () { if (parts.length < 40) addBill(); }, 520));
      requestAnimationFrame(frame);
    },
    // 멈추고 치우기 (다음 뽑기로 넘어갈 때 · 꽝일 때)
    stop: function () {
      timers.forEach(clearInterval); timers = []; parts = []; running = false;
      if (g) g.clearRect(0, 0, W, H);
    },
    // 검사용: 한 장면을 미리 그려 둔다 (사진 찍을 때 빈 화면이 안 나오게)
    still: function () {
      FX.stop(); canvas = document.getElementById('fx'); g = canvas.getContext('2d'); resize();
      for (var i = 0; i < 10; i++) { addBill(); var b = parts[parts.length - 1]; b.y = Math.random() * H; b.x = i % 2 ? Math.random() * W * 0.16 : W - Math.random() * W * 0.16; }
      addConfetti(36); parts.forEach(function (p) { if (p.k === 'conf') p.y = Math.random() * H; });
      running = true; last = performance.now(); frame(last); running = false;
    }
  };
  window.FX = FX;
})();
