// All output from this helper is plain text. Never parse a complete title as markup.
const biliText = (() => {
  const entity = /&(?:#[xX][\da-fA-F]{1,8}|#\d{1,10}|[a-zA-Z][a-zA-Z0-9]{1,31});/g;
  const cache = new Map();

  function decodeEntity(token) {
    if (cache.has(token)) return cache.get(token);
    // Only a single, strictly delimited character reference reaches the parser.
    // Attribute parsing leaves unknown names such as &notAName; intact.
    const doc = new DOMParser().parseFromString('<i title="' + token + '"></i>', 'text/html');
    const value = doc.body.firstChild.title;
    const decoded = /[\uFFFD\u0000-\u0008\u000B\u000E-\u001F\u007F]/.test(value) ? token : value;
    if (cache.size >= 512) cache.clear();
    cache.set(token, decoded);
    return decoded;
  }

  // UTF-8 bytes sometimes arrive displayed as Latin-1 or Windows-1252.
  // Match only full byte sequences, never re-encode surrounding CJK or emoji.
  const extra = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';
  const continuation = '[\\u0080-\\u00BF' + extra + ']';
  const broken = new RegExp('(?:[ÂÃ]' + continuation +
    '|[\\u00E0-\\u00EF]' + continuation + '{2}' +
    '|[\\u00F0-\\u00F4]' + continuation + '{3})+', 'g');
  const utf8 = new TextDecoder('utf-8', {fatal:true});
  function repair(run) {
    const bytes = Uint8Array.from(run, ch => ch.charCodeAt(0) <= 255
      ? ch.charCodeAt(0) : 128 + extra.indexOf(ch));
    try {
      const result = utf8.decode(bytes);
      if (/[\u0080-\u009F\uFFFD]/.test(result)) return run;
      // A lone accented letter followed by punctuation can be legitimate.
      if (result.length === 1 && !/^[ÂÃâãäåæçèé]/.test(run)) return run;
      return result;
    } catch {
      return run;
    }
  }

  function decode(value) {
    let s = value || '';
    for (let pass = 0; pass < 4 && s.includes('&'); pass++) {
      // A few encoders serialize the two UTF-16 halves of an emoji separately.
      const next = s.replace(/&#(x[\da-f]{4}|5\d{4});&#(x[\da-f]{4}|5\d{4});/gi, (both, a, b) => {
        const high = Number(a.replace(/^x/i, '0x'));
        const low = Number(b.replace(/^x/i, '0x'));
        return high >= 0xD800 && high <= 0xDBFF && low >= 0xDC00 && low <= 0xDFFF
          ? String.fromCharCode(high, low) : both;
      }).replace(entity, decodeEntity);
      if (next === s) break;
      s = next;
    }
    // Strip only Bilibili's escaped search highlighting, not literal HTML examples.
    s = s.replace(/<em\s+class\s*=\s*["']keyword["']\s*>([^<>]*)<\/em>/gi, '$1');
    return s.replace(broken, repair).replace(/[\u200B\uFEFF]/g, '');
  }

  function clean(value) {
    return decode(value).replace(/\s+/gu, ' ').trim();
  }

  function first(...values) {
    let backup = '';
    for (const value of values) {
      const s = clean(value);
      if (!s) continue;
      if (!/[\uFFFD\uE000-\uF8FF]/.test(s)) return s;
      backup ||= s;
    }
    return backup;
  }
  return {decode, clean, first};
})();
