// 화면 흐름: ① 표지 → ② 인트로(편지) → ③ 이름 → ④ 메인 뽑기 → ⑤ 메인 결과 → ④' 보너스 뽑기 → ⑤' 보너스 결과(또는 꽝)
(function () {
  var CFG = window.GACHA_CONFIG, DATA = window.GACHA_DATA, LETTER = window.GACHA_LETTER;
  var SFX = window.SFX, FX = window.FX, Lookup = window.GachaLookup;
  var qs = new URLSearchParams(location.search);
  var $ = function (id) { return document.getElementById(id); };

  // 주소 값: ?intro=vi (베트남어 소리 + 한국어 자막) / ?intro=ko (한국어 소리 + 베트남어 자막)
  var introLang = qs.get('intro') === 'ko' ? 'ko' : qs.get('intro') === 'vi' ? 'vi' : CFG.DEFAULT_INTRO;
  var subLang = introLang === 'vi' ? 'ko' : 'vi';
  var debug = qs.get('debug');      // 검사용: ?debug=intro|form|nolist|machine|drop|result|bonusmachine|bonusdrop|bonus (소리 없이 그 장면으로 바로)

  var state = { muted: false, who: '', prizes: null, round: 'main', done: { main: false, bonus: false }, busy: false };
  var bgm = null, bgmGain = null, narr = new Audio(), introToken = 0;

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); });
  }

  // ───────── 소리 ─────────
  function startBgm() {
    if (bgm || debug) return;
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
    var found = Lookup.normalizeName(sung + name) ? Lookup.findPrizes(DATA, sung, name) : null;
    if (!found) {
      var err = $('form-err'); err.hidden = false;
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
    if (state.done.bonus) showResult('bonus', false, false); else enterMachine('bonus');
  });
  $('btn-back').addEventListener('click', function () { SFX.tap(); showResult('main', false, false); });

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
    else if (debug === 'bonus') { show('s-form'); if (submitName()) { state.done.main = state.done.bonus = true; showResult('bonus', true, false); } }
  }
})();
