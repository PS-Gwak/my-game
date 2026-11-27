// 이름 → 경품 찾기. (비유: 이름표를 암호 숫자로 바꿔서, 미리 붙여 둔 쪽지를 찾는 일)
// tools/assign.py 의 normalize · name_key 와 규칙이 똑같아야 합니다.
(function (root) {
  var SALT = 'vn-gacha-2026:';

  // 띄어쓰기 · 대소문자를 무시하도록 다듬기
  function normalizeName(text) {
    return String(text || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
  }

  // 이름 → 14자리 암호 숫자 (cyrb53)
  function nameKey(text) {
    var s = SALT + normalizeName(text);
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    var n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
    return ('00000000000000' + n.toString(16)).slice(-14);
  }

  var KKWANG = 'kkwang';   // 꽝(경품 없음)을 뜻하는 번호

  function prizeOf(data, id) {
    if (id === KKWANG || !data.prizes[id]) return { id: KKWANG, kkwang: true, name: '꽝', img: '' };
    return { id: id, kkwang: false, name: data.prizes[id].name, img: data.prizes[id].img };
  }

  // 성 + 이름 → { main: 메인 경품, bonus: 보너스 경품 } 또는 null(명단에 없음)
  function findPrizes(data, sung, name) {
    var pair = data.lookup[nameKey(String(sung || '') + String(name || ''))];
    if (!pair) return null;
    return { main: prizeOf(data, pair[0]), bonus: prizeOf(data, pair[1]) };
  }

  var api = { normalizeName: normalizeName, nameKey: nameKey, findPrizes: findPrizes, KKWANG: KKWANG };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GachaLookup = api;
})(typeof window !== 'undefined' ? window : globalThis);
