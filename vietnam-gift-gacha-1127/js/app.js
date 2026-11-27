// 화면 흐름: ① 표지 → ② 인트로(편지) → ③ 이름 → ④ 메인 뽑기 → ⑤ 메인 결과 → ④' 보너스 뽑기 → ⑤' 보너스 결과(또는 꽝)
(function () {
  var CFG = window.GACHA_CONFIG, DATA = window.GACHA_DATA, LETTER = window.GACHA_LETTER;
  var SFX = window.SFX, FX = window.FX, Lookup = window.GachaLookup;
  var qs = new URLSearchParams(location.search);
  var $ = function (id) { return document.getElementById(id); };

  // 주소 값: ?intro=vi (베트남어 소리 + 한국어 자막) / ?intro=ko (한국어 소리 + 베트남어 자막)
  var introLang = qs.get('intro') === 'ko' ? 'ko' : qs.get('intro') === 'vi' ? 'vi' : CFG.DEFAULT_INTRO;
  var subLang = introLang === 'vi' ? 'ko' : 'vi';
  // 주소 값: ?bonus=scratch (복권 긁기) / ?bonus=shell (삿갓 야바위) / ?bonus=capsule (작은 노란 캡슐 기계)
  var bonusMode = ['scratch', 'shell', 'capsule'].indexOf(qs.get('bonus')) >= 0 ? qs.get('bonus') : (CFG.DEFAULT_BONUS || 'scratch');
  var debug = qs.get('debug');      // 검사용: ?debug=intro|form|nolist|machine|drop|result|bonusmachine|bonusdrop|bonus|scratch|scratchhalf|scratchdone|shell|shellmix|shellpick|shellopen|shellmiss|shellmiss2 (소리 없이 그 장면으로 바로)

  // 주소 값: ?bg=stars|check|stripe|dots|doodle (배경 무늬 시안 미리 보기, 11/28) — 없으면 지금 햇살 무늬
  var bgName = qs.get('bg');
  if (['stars', 'check', 'stripe', 'dots', 'doodle'].indexOf(bgName) >= 0) $('app').classList.add('bg-' + bgName);

  var state = { muted: false, who: '', prizes: null, round: 'main', done: { main: false, bonus: false }, busy: false };
  var bgm = null, bgmGain = null, narr = new Audio(), introToken = 0;

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); });
  }

  // ───────── 소리 ─────────
  function startBgm() {
    if (debug) return;
    if (bgm) {   // 11/27: 이미 만들어 뒀는데 폰이 막아 멈춰 있으면, 이번 터치에서 다시 틀기
      if (bgmGain && bgmGain.context.state !== 'running') bgmGain.context.resume();
      if (bgm.paused) { var p0 = bgm.play(); if (p0 && p0.catch) p0.catch(function () {}); }
      return;
    }
    bgm = new Audio(CFG.BGM);
    bgm.loop = true; bgm.muted = state.muted; bgm.volume = CFG.BGM_VOLUME;
    // 아이폰은 음악 크기 조절(volume)이 안 먹어서, 인터넷 주소로 열렸을 때는 WebAudio 볼륨 손잡이를 거치게 한다.
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC && location.protocol !== 'file:') {
        var ctx = new AC();
        bgmGain = ctx.createGain(); bgmGain.gain.value = CFG.BGM_VOLUME;
        ctx.createMediaElementSource(bgm).connect(bgmGain); bgmGain.connect(ctx.destination);
        bgm.volume = 1; ctx.resume();
      }
    } catch (e) { bgmGain = null; bgm.volume = CFG.BGM_VOLUME; }
    var p = bgm.play(); if (p && p.catch) p.catch(function () {});
  }
  function bgmVolume(v) {
    if (!bgm) return;
    if (bgmGain) bgmGain.gain.setTargetAtTime(v, bgmGain.context.currentTime, 0.15);
    else { try { bgm.volume = v; } catch (e) {} }
  }
  function setMuted(m) {
    state.muted = m;
    $('mute').textContent = m ? '🔇' : '🔊';
    if (bgm) bgm.muted = m;
    narr.muted = m; SFX.setMuted(m);
  }
  $('mute').addEventListener('click', function () { setMuted(!state.muted); });

  // ───────── ② 인트로 ─────────
  function setupIntro() {
    $('intro-hello').textContent = LETTER.greeting.vi;
    if (CFG.HOST_PHOTO) {
      var slot = $('host-photo'); slot.classList.add('filled'); slot.style.backgroundImage = 'url("' + CFG.HOST_PHOTO + '")';
    }
    $('intro-dots').innerHTML = LETTER.lines.map(function () { return '<i></i>'; }).join('');
    $('intro-sub').classList.toggle('vi', subLang === 'vi');
  }
  function showLine(i) {
    var line = LETTER.lines[i];
    $('intro-talk').textContent = '🔈 ' + line[introLang];   // 지금 들리는 말
    $('intro-sub').textContent = line[subLang];              // 자막(다른 나라 말)
    $('intro-dots').querySelectorAll('i').forEach(function (d, k) { d.classList.toggle('on', k <= i); });
  }
  var curLine = -1, introDone = false;   // 11/27 형님: 「건너뛰기」 대신 「다음」 — 한 줄씩만 넘김
  function playLine(i, token) {
    if (token !== introToken) return;
    if (i >= LETTER.lines.length) { endIntro(); return; }
    curLine = i; showLine(i);
    var line = LETTER.lines[i], moved = false;
    function next() {
      if (moved || token !== introToken) return;
      moved = true; setTimeout(function () { playLine(i + 1, token); }, 500);
    }
    narr.onended = next;
    narr.src = line.audio[introLang]; narr.muted = state.muted;
    var p = narr.play(); if (p && p.catch) p.catch(function () {});
    // 소리가 막힌 폰에서도 글은 넘어가게: 소리 길이 + 여유만큼 지나면 다음 줄
    setTimeout(next, line.dur[introLang] * 1000 + 1400);
  }
  function endIntro() {
    introDone = true; narr.onended = null;
    bgmVolume(CFG.BGM_VOLUME);
    var b = $('btn-intro'); b.textContent = '선물 뽑으러 가기 👉'; b.classList.remove('ghost'); b.classList.add('go');
  }
  function startIntro() {
    show('s-intro'); bgmVolume(CFG.BGM_VOLUME_TALK);
    introToken++; var token = introToken; curLine = -1; introDone = false;
    var b = $('btn-intro'); b.textContent = '다음 ▶'; b.classList.add('ghost'); b.classList.remove('go');
    setTimeout(function () { playLine(0, token); }, 700);
  }
  // 11/27 형님: 「소리 켜기」 버튼은 없애고 처음부터 음악이 저절로.
  //   열자마자 틀어 본다(PC 등 허락된 곳은 바로 나옴). 폰처럼 막히면 화면 어디든 첫 터치 순간에 바로 튼다 — 같은 음악이 끊김 없이 이어짐.
  startBgm();
  function firstTouch() {
    SFX.unlock(); startBgm();
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, firstTouch, true); });
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, firstTouch, true); });
  $('btn-start').addEventListener('click', function () {
    SFX.unlock(); SFX.tap(); startBgm(); startIntro();
  });
  $('btn-intro').addEventListener('click', function () {
    SFX.tap();
    if (!introDone) {   // 아직 편지 중: 지금 줄을 끊고 다음 한 줄만(마지막 줄 다음이면 끝 화면)
      introToken++; narr.onended = null; narr.pause(); var token = introToken;
      playLine(curLine + 1, token); return;
    }
    introToken++; narr.pause(); bgmVolume(CFG.BGM_VOLUME);
    show('s-form'); setTimeout(function () { $('in-sung').focus(); }, 50);
  });

  // ───────── ③ 이름 ─────────
  function submitName() {
    var sung = $('in-sung').value, name = $('in-name').value;
    var hasName = !!Lookup.normalizeName(sung + name);
    // 11/27 형님: 아무 이름이나 적어도 되게 — 명단에 있으면 미리 정한 결과, 없으면 이름으로 정해지는 결과(같은 이름 = 같은 결과, 명단 밖끼리는 겹칠 수 있음)
    var found = hasName ? (Lookup.findPrizes(DATA, sung, name) || (CFG.ANY_NAME ? Lookup.anyNamePrizes(DATA, sung, name) : null)) : null;
    if (!found) {
      var err = $('form-err'); err.hidden = false;
      err.innerHTML = hasName ? '🙅 명단에 없어요<small>KHÔNG CÓ TÊN!</small>' : '✍️ 이름을 써 주세요<small>VIẾT TÊN NHÉ!</small>';
      err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake');
      SFX.buzz(); return false;
    }
    $('form-err').hidden = true;
    state.prizes = found; state.who = (sung + name).replace(/\s+/g, '');
    state.done = { main: false, bonus: false };
    [found.main, found.bonus].forEach(function (p) { if (p.img) new Image().src = p.img; });   // 결과 사진을 미리 받아 둔다
    document.activeElement && document.activeElement.blur();
    SFX.tap(); enterMachine('main'); return true;
  }
  $('name-form').addEventListener('submit', function (e) { e.preventDefault(); submitName(); });
  $('in-sung').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('in-name').focus(); } });

  // ───────── ④ 가차 기계 (메인 = 빨간 국기 캡슐 / 보너스 = 작은 노란 캡슐) ─────────
  function buildCapsules(bonus) {
    var spots = [[64, 240], [112, 242], [160, 240], [208, 242], [256, 240], [88, 200], [136, 202], [186, 200], [234, 202], [112, 162], [162, 164], [210, 162], [138, 126], [186, 126]];
    if (bonus) spots = [[60, 244], [98, 246], [136, 244], [174, 246], [212, 244], [250, 246], [79, 212], [117, 214], [155, 212], [193, 214], [231, 212], [98, 180], [136, 182], [174, 180], [212, 182], [136, 150], [174, 150]];
    var size = bonus ? 40 : 50, html = '';
    spots.forEach(function (s, i) {
      var rot = (i * 67) % 360, yellow = bonus || i === 3 || i === 7 || i === 10;
      html += '<g transform="translate(' + s[0] + ' ' + s[1] + ') rotate(' + rot + ')"><g class="capj" style="--jx:' + (3 + (i * 5) % 7) + ';--jy:' + (4 + (i * 3) % 8) +
        ';animation-delay:-' + ((i * 37) % 22) / 100 + 's"><use href="#' + (yellow ? 'cap-y' : 'cap') + '" x="' + -size / 2 + '" y="' + -size / 2 + '" width="' + size + '" height="' + size + '"/></g></g>';
    });
    $('caps').innerHTML = html;
  }
  function enterMachine(round) {
    var bonus = round === 'bonus';
    state.round = round; state.busy = false; state.canOpen = false;
    FX.stop();
    $('s-machine').classList.toggle('bonus', bonus);
    $('machine-title').querySelector('b').textContent = state.who;
    $('machine-title').querySelector('span').textContent = bonus ? '님, 한 번 더!' : '님 차례!';
    $('sign-text').textContent = bonus ? 'BONUS · THÊM QUÀ' : 'GACHA VIỆT NAM';
    $('btn-crank').disabled = false;
    $('btn-crank').textContent = bonus ? '보너스 돌려! 🎁' : '돌려 돌려! 🛵';
    $('handle').classList.remove('turn');
    buildCapsules(bonus);
    show('s-machine');
  }
  function dropCapsule(instant) {
    var drop = $('drop'), cap = $('dropcap'), bonus = state.round === 'bonus';
    drop.hidden = false; drop.className = bonus ? 'bonus' : '';
    cap.querySelectorAll('use').forEach(function (u) { u.setAttribute('href', bonus ? '#cap-y' : '#cap'); });
    var from = $('chute').getBoundingClientRect(), to = cap.getBoundingClientRect();
    var dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    void drop.offsetWidth; drop.classList.add('lit', 'honk');
    SFX.thunk(); setTimeout(SFX.horn, 180);
    var done = false;
    var ready = function () { if (done) return; done = true; drop.classList.add('wait'); state.canOpen = true; };
    if (instant || !cap.animate) { ready(); return; }
    cap.animate([
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.28)', offset: 0 },
      { transform: 'translate(' + dx * 0.6 + 'px,' + (dy + 70) + 'px) scale(.34)', offset: 0.3 },
      { transform: 'translate(' + dx * 0.2 + 'px,' + dy * 0.2 + 'px) scale(.8) rotate(200deg)', offset: 0.7 },
      { transform: 'translate(0,-18px) scale(1.08) rotate(350deg)', offset: 0.88 },
      { transform: 'none', offset: 1 }
    ], { duration: 1150, easing: 'ease-out' }).onfinish = ready;
    setTimeout(ready, 1400);   // 움직임 끝 신호가 안 오는 폰을 위한 안전장치
  }
  function crank() {
    if (state.busy || !state.prizes) return;
    state.busy = true; $('btn-crank').disabled = true;
    var h = $('handle'); h.classList.remove('turn'); void h.getBoundingClientRect(); h.classList.add('turn');
    $('caps').classList.add('shaking'); $('machine').classList.add('rumble');
    SFX.rattle(1.7);
    setTimeout(function () {
      $('caps').classList.remove('shaking'); $('machine').classList.remove('rumble');
      dropCapsule(false);
    }, 1750);
  }
  $('btn-crank').addEventListener('click', crank);
  $('handle').addEventListener('click', crank);

  function openCapsule() {
    if (!state.canOpen) return;
    state.canOpen = false;
    var drop = $('drop'); drop.classList.remove('wait'); drop.classList.add('open');
    SFX.pop();
    var round = state.round;
    setTimeout(function () { state.done[round] = true; showResult(round, false, true); drop.hidden = true; }, 520);
  }
  $('drop').addEventListener('click', openCapsule);

  // ───────── ⑤ 결과 ─────────
  // round = 'main' | 'bonus',  still = 검사용 멈춘 그림,  fresh = 방금 뽑았는가(축하 소리 · 폭죽을 낼지)
  function showResult(round, still, fresh) {
    var prize = state.prizes[round], bonus = round === 'bonus', kk = prize.kkwang;
    var sec = $('s-result');
    sec.classList.toggle('kkwang', kk);
    $('round-badge').hidden = !bonus;
    $('congrats').textContent = kk ? '꽝!' : 'Chúc mừng!';
    $('congrats-ko').textContent = kk ? 'Cảm ơn! 고마워~' : '축하합니다!';
    $('prize-card').hidden = kk; $('kk-art').hidden = !kk;
    if (!kk) { $('prize-img').src = prize.img; $('prize-img').alt = prize.name; }
    $('prize-name').textContent = kk ? '캡슐엔 내 마음만 넣었어 💛' : prize.name;
    $('prize-owner').innerHTML = '<b></b> ' + (kk ? '님, 다음 생에 또 만나요' : bonus ? '님의 보너스 🎁' : '님의 선물 🎁');
    $('prize-owner').querySelector('b').textContent = state.who;
    // 버튼: 메인 결과 → 보너스 뽑기(이미 뽑았으면 「보너스 보기」) / 보너스 결과 → 메인 선물 다시 보기
    var bb = $('btn-bonus'), back = $('btn-back');
    bb.hidden = bonus; back.hidden = !bonus;
    bb.textContent = state.done.bonus ? '보너스 보기 ▶' : '🎁 보너스 뽑기!';
    sec.classList.toggle('has-btn', true);
    show('s-result');
    FX.stop();
    if (still) { if (!kk) FX.still(); }
    else if (kk) { if (fresh) SFX.womp(); }
    else if (fresh) { SFX.fanfare(); FX.celebrate(); }
  }
  $('btn-bonus').addEventListener('click', function () {
    SFX.tap();
    if (state.done.bonus) showResult('bonus', false, false);
    else if (bonusMode === 'scratch') enterScratch();
    else if (bonusMode === 'shell') enterShell();
    else enterMachine('bonus');
  });
  $('btn-back').addEventListener('click', function () { SFX.tap(); showResult('main', false, false); });

  // ───────── ⑥ 보너스 A: 복권 긁기 ─────────
  // 비유: 결과 그림 위에 은박 도화지(canvas)를 덮어 두고, 손가락이 지나간 자리만 지우개로 지운다.
  var SC = { ctx: null, w: 0, h: 0, down: false, last: null, done: false, lastSfx: 0, lastCheck: 0, LIMIT: 0.56 };
  function paintFoil() {
    var c = $('sc-canvas'), r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    SC.w = Math.max(1, Math.round(r.width)); SC.h = Math.max(1, Math.round(r.height));
    c.width = SC.w * dpr; c.height = SC.h * dpr;
    var g = SC.ctx = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = 'source-over';
    var grad = g.createLinearGradient(0, 0, SC.w, SC.h);
    grad.addColorStop(0, '#d9d9d9'); grad.addColorStop(0.5, '#a7a7a7'); grad.addColorStop(1, '#cfcfcf');
    g.fillStyle = grad; g.fillRect(0, 0, SC.w, SC.h);
    g.strokeStyle = '#ffffff55'; g.lineWidth = 6;
    for (var x = -SC.h; x < SC.w; x += 26) { g.beginPath(); g.moveTo(x, SC.h); g.lineTo(x + SC.h, 0); g.stroke(); }
    g.fillStyle = '#6d6d6d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 46px -apple-system, "Apple SD Gothic Neo", sans-serif'; g.fillText('긁어요!', SC.w / 2, SC.h / 2 - 22);
    g.font = '900 26px -apple-system, "Apple SD Gothic Neo", sans-serif'; g.fillText('★ CÀO ĐI! ★', SC.w / 2, SC.h / 2 + 30);
  }
  function scratchedRatio() {
    var c = $('sc-canvas'), d = SC.ctx.getImageData(0, 0, c.width, c.height).data, n = 0, clear = 0;
    for (var i = 3; i < d.length; i += 4 * 23) { n++; if (d[i] < 40) clear++; }   // 23칸마다 한 점씩만 본다(빠르게)
    return clear / n;
  }
  function scratchAt(x, y) {
    var g = SC.ctx; g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 46; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(SC.last ? SC.last.x : x, SC.last ? SC.last.y : y); g.lineTo(x + 0.01, y + 0.01); g.stroke();
    SC.last = { x: x, y: y };
  }
  function checkScratch(force) {
    var now = Date.now(); if (SC.done || (!force && now - SC.lastCheck < 140)) return;
    SC.lastCheck = now;
    if (scratchedRatio() >= SC.LIMIT) finishScratch();
  }
  function finishScratch() {
    if (SC.done) return; SC.done = true; SC.down = false;
    $('sc-canvas').classList.add('gone'); $('sc-hint').textContent = state.prizes.bonus.kkwang ? '어…?' : '오오오!!';
    if (!state.prizes.bonus.kkwang) SFX.pop();
    setTimeout(function () { state.done.bonus = true; showResult('bonus', false, true); }, 1300);
  }
  function scPos(e) { var r = $('sc-canvas').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  $('sc-canvas').addEventListener('pointerdown', function (e) {
    if (SC.done) return; e.preventDefault(); SC.down = true; SC.last = null;
    try { this.setPointerCapture(e.pointerId); } catch (err) {}
    var p = scPos(e); scratchAt(p.x, p.y); SFX.scratch();
  });
  $('sc-canvas').addEventListener('pointermove', function (e) {
    if (!SC.down || SC.done) return; e.preventDefault();
    var p = scPos(e); scratchAt(p.x, p.y);
    var now = Date.now(); if (now - SC.lastSfx > 70) { SC.lastSfx = now; SFX.scratch(); }
    checkScratch(false);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    $('sc-canvas').addEventListener(ev, function () { if (SC.down) { SC.down = false; SC.last = null; checkScratch(true); } });
  });
  function enterScratch() {
    var prize = state.prizes.bonus, under = $('sc-under');
    FX.stop(); state.round = 'bonus';
    $('sc-who').textContent = state.who;
    under.innerHTML = prize.kkwang ? '<p class="kk-big">꽝!</p><p class="kk-sub">Cảm ơn! 고마워~</p>' : '<img alt=""><p class="nm"></p>';
    if (!prize.kkwang) { under.querySelector('img').src = prize.img; under.querySelector('.nm').textContent = prize.name; }
    SC.done = false; SC.down = false; SC.last = null;
    $('sc-canvas').classList.remove('gone'); $('sc-hint').textContent = '👆 문질러 긁어요!';
    show('s-scratch'); paintFoil();
  }

  // ───────── ⑦ 보너스 B: 논라(삿갓) 야바위 ─────────
  // 처음에 선물을 보여 준 삿갓(data-i="1")을 섞는 동안 눈으로 따라가는 놀이다(12-C, 11/28 형님).
  //   맞히면 → 미리 정해 둔 결과(선물, 꽝이면 텅).
  //   한 번 틀리면 → 놀리는 멘트 + 한 번 더 기회(틀린 삿갓은 들린 채로 남아 다시 못 고른다).
  //   두 번 틀리면 → 한 번 더 놀리고 진짜 삿갓을 열어 준다. 결과는 그래도 미리 정해 둔 것(경품이 남지 않게).
  var SH = { slots: [0, 1, 2], busy: false, pick: false, misses: 0, GAP: 114 };
  var TAUNT = {
    miss1: ['눈은 장식이에요? 👀', '거기 아닌데? ㅋㅋㅋ', '야바위꾼이 웃고 있다 ㅋ', '베트남 가면 지갑 털리겠네 ㅋㅋ', '그것도 못 맞혀? ㅋ'],
    miss2: ['두 번이나?! 🙄 불쌍해서 열어 줌', '야바위꾼도 안쓰러워함 ㅋㅋ', '눈 검사 한번 받아 봐요 👓'],
    miss2kk: ['두 번 다 틀림 ㅋㅋ 근데 어차피…', '틀린 김에 정답도 보여 줌 ㅋ'],
    late: '겨우 찾았네 🙄', lateKk: '겨우 찾았는데… 텅?! ㅋㅋ'
  };
  function pickLine(list) { return list[Math.floor(Math.random() * list.length)]; }
  function taunt(text) {
    var t = $('sh-taunt'); t.textContent = text; t.hidden = false;
    t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake');
  }
  function hats() { return Array.prototype.slice.call(document.querySelectorAll('#sh-table .hat')); }
  function placeHats(ms) {
    hats().forEach(function (h) {
      h.style.transition = ms ? 'left ' + ms + 'ms ease-in-out' : 'none';
      h.style.left = SH.slots.indexOf(+h.dataset.i) * SH.GAP + 'px';
    });
  }
  function enterShell() {
    FX.stop(); state.round = 'bonus';
    SH.slots = [0, 1, 2]; SH.busy = false; SH.pick = false; SH.misses = 0;
    hats().forEach(function (h) { h.className = 'hat'; });
    $('sh-taunt').hidden = true;
    $('sh-table').classList.remove('pick');
    var w = $('sh-table').querySelector('.sh-woosh'); if (w) w.remove();
    placeHats(0);
    hats()[1].classList.add('has', 'up');          // 가운데 삿갓 밑에 선물이 있는 걸 먼저 보여 준다
    $('sh-title').textContent = '잘 봐요!';
    $('btn-shuffle').hidden = false; $('btn-shuffle').disabled = false;
    show('s-shell');
  }
  function shuffleHats() {
    if (SH.busy || SH.pick) return;
    SH.busy = true; $('btn-shuffle').disabled = true; SFX.tap();
    var mid = hats()[1]; mid.classList.remove('up');
    setTimeout(function () { mid.classList.remove('has'); $('btn-shuffle').hidden = true; $('sh-title').textContent = '휙휙휙!'; swap(0, -1); }, 420);
    var TOTAL = 9;
    function swap(k, prev) {
      if (k >= TOTAL) { askPick(); return; }
      var a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      if (a + b === prev) { b = 3 - a - b; }       // 같은 짝을 연달아 바꾸지 않는다
      var d = Math.max(170, 440 - k * 36);         // 갈수록 빨라진다
      var ha = hats()[SH.slots[a]], hb = hats()[SH.slots[b]];
      var t = SH.slots[a]; SH.slots[a] = SH.slots[b]; SH.slots[b] = t;
      [ha, hb].forEach(function (h, i) {
        h.classList.remove('arc-up', 'arc-down'); void h.offsetWidth;
        h.style.setProperty('--d', d + 'ms'); h.classList.add(i ? 'arc-down' : 'arc-up');
      });
      placeHats(d); SFX.whoosh(k);
      setTimeout(function () { swap(k + 1, a + b); }, d + 40);
    }
  }
  function askPick() {
    SH.busy = false; SH.pick = true;
    hats().forEach(function (h) { h.classList.remove('arc-up', 'arc-down'); });
    $('sh-title').textContent = '어디 있게? 👇'; $('sh-table').classList.add('pick'); SFX.ask();
  }
  function openReal(kk) {   // 진짜 삿갓(선물을 보여 줬던 것)을 들어 결과를 보여 준다
    hats()[1].classList.add(kk ? 'empty' : 'has', 'up');
    if (!kk) SFX.pop(); else SFX.thunk();
  }
  function toResult() {
    if (/^shell(open|miss)/.test(debug || '')) return;   // 검사 사진용: 삿갓을 든 모습에서 멈춘다
    setTimeout(function () { state.done.bonus = true; showResult('bonus', false, true); }, 1300);
  }
  function pickHat(h) {
    if (!SH.pick || h.classList.contains('up')) return;   // 이미 들린(틀린) 삿갓은 다시 못 고른다
    SH.pick = false; $('sh-table').classList.remove('pick');   // 고르는 동안만 삿갓이 흔들린다(못 누를 때는 멈춤)
    var kk = state.prizes.bonus.kkwang;
    if (+h.dataset.i === 1) {                 // 맞혔다
      openReal(kk);
      $('sh-title').textContent = SH.misses ? '흥!' : (kk ? '어…? 텅?!' : '찾았다!!');
      if (SH.misses) taunt(kk ? TAUNT.lateKk : TAUNT.late);
      toResult();
      return;
    }
    SH.misses++;                              // 틀렸다 — 고른 삿갓은 텅 빈 채로 들어 둔다
    h.classList.add('empty', 'up'); SFX.taunt();
    if (SH.misses === 1) {
      $('sh-title').textContent = '땡~!! 😝';
      taunt(pickLine(TAUNT.miss1) + ' 한 번만 더!');
      if (debug === 'shellmiss') return;
      setTimeout(function () { if (SH.misses !== 1) return; $('sh-title').textContent = '진짜 어디? 👇'; $('sh-table').classList.add('pick'); SH.pick = true; SFX.ask(); }, 1400);
      return;
    }
    $('sh-title').textContent = '또 땡!! 🤣';
    taunt(pickLine(kk ? TAUNT.miss2kk : TAUNT.miss2));
    setTimeout(function () { openReal(kk); toResult(); }, 1100);
  }
  $('btn-shuffle').addEventListener('click', shuffleHats);
  hats().forEach(function (h) { h.addEventListener('click', function () { pickHat(h); }); });

  // 검사 도구(tools/touchtest.js)가 음악 상태를 들여다보는 창구. 화면 동작에는 쓰지 않는다.
  window.__gacha = { bgm: function () { return bgm; }, bonusMode: bonusMode };

  // ───────── 시작 ─────────
  if (debug) { SFX.disable(); document.body.classList.add('debug'); }
  setupIntro(); buildCapsules(false);

  // 검사용 지름길 (사진 찍기 · 눈으로 확인). 소리는 내지 않는다.
  if (debug) {
    var sung = qs.get('sung') || '', name = qs.get('name') || '';
    $('in-sung').value = sung; $('in-name').value = name;
    if (debug === 'intro') { show('s-intro'); showLine(Math.min(LETTER.lines.length - 1, +(qs.get('line') || 2))); }
    else if (debug === 'introend') { show('s-intro'); showLine(LETTER.lines.length - 1); endIntro(); }
    else if (debug === 'form') show('s-form');
    else if (debug === 'nolist') { show('s-form'); submitName(); }
    else if (debug === 'machine') { show('s-form'); submitName(); }
    else if (debug === 'shake') { show('s-form'); submitName(); $('caps').classList.add('shaking'); }
    else if (debug === 'drop') { show('s-form'); if (submitName()) dropCapsule(true); }
    else if (debug === 'result') { show('s-form'); if (submitName()) { state.done.main = true; showResult('main', true, false); } }
    else if (debug === 'bonusmachine') { show('s-form'); if (submitName()) enterMachine('bonus'); }
    else if (debug === 'bonusdrop') { show('s-form'); if (submitName()) { enterMachine('bonus'); dropCapsule(true); } }
    else if (debug === 'scratch') { show('s-form'); if (submitName()) enterScratch(); }
    else if (debug === 'scratchhalf') {   // 반쯤 긁은 모습(한계 비율 아래)
      show('s-form');
      if (submitName()) { enterScratch(); for (var yy = 30; yy < SC.h * 0.52; yy += 34) { SC.last = null; for (var xx = 24; xx < SC.w - 20; xx += 10) scratchAt(xx, yy + Math.sin(xx / 22) * 9); } SC.last = null; }
    }
    else if (debug === 'scratchdone') { show('s-form'); if (submitName()) { enterScratch(); SC.done = true; $('sc-canvas').classList.add('gone'); $('sc-hint').textContent = state.prizes.bonus.kkwang ? '어…?' : '오오오!!'; } }
    else if (debug === 'shell') { show('s-form'); if (submitName()) enterShell(); }
    else if (debug === 'shellmix') {      // 섞는 중의 한 순간(멈춘 그림)
      show('s-form');
      if (submitName()) {
        enterShell(); hats()[1].classList.remove('has', 'up'); $('btn-shuffle').hidden = true; $('sh-title').textContent = '휙휙휙!';
        hats()[0].style.left = '70px'; hats()[0].style.transform = 'translateY(-34px) scale(1.06)';
        hats()[1].style.left = '44px'; hats()[1].style.transform = 'translateY(22px) scale(.94)';
      }
    }
    else if (debug === 'shellpick') { show('s-form'); if (submitName()) { enterShell(); hats()[1].classList.remove('has', 'up'); $('btn-shuffle').hidden = true; askPick(); } }
    else if (debug === 'shellopen') { show('s-form'); if (submitName()) { enterShell(); hats()[1].classList.remove('has', 'up'); $('btn-shuffle').hidden = true; SH.pick = true; pickHat(hats()[+(qs.get('hat') || 1)]); } }
    else if (debug === 'shellmiss' || debug === 'shellmiss2') {   // 한 번 틀린 모습 / 두 번 틀린 모습
      show('s-form');
      if (submitName()) {
        enterShell(); hats()[1].classList.remove('has', 'up'); $('btn-shuffle').hidden = true; $('sh-table').classList.add('pick');
        SH.pick = true; pickHat(hats()[0]);
        if (debug === 'shellmiss2') { SH.pick = true; pickHat(hats()[2]); }
      }
    }
    else if (debug === 'bonus') { show('s-form'); if (submitName()) { state.done.main = state.done.bonus = true; showResult('bonus', true, false); } }
  }
})();
