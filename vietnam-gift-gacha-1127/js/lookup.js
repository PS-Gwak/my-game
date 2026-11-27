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

  // 성 + 이름 → 경품 { id, name, img } 또는 null(명단에 없음)
  function findPrize(data, sung, name) {
    var id = data.lookup[nameKey(String(sung || '') + String(name || ''))];
    if (!id) return null;
    var p = data.prizes[id];
    return { id: id, name: p.name, img: p.img };
  }

  var api = { normalizeName: normalizeName, nameKey: nameKey, findPrize: findPrize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GachaLookup = api;
})(typeof window !== 'undefined' ? window : globalThis);
