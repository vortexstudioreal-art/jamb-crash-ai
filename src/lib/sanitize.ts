// Strip leftover HTML tags/entities from question text.
// Imported banks occasionally carry markup (<i>, &nbsp;, &#039;) that would
// otherwise render raw inside quiz cards. Numeric and common named entities
// are decoded so a stray "anemone&#039;s" never reaches the screen.
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c',
  ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', trade: '\u2122',
  euro: '\u20ac', deg: '\u00b0', divide: '\u00f7', minus: '\u2212',
  rarr: '\u2192', radic: '\u221a', middot: '\u00b7', laquo: '\u00ab',
  brvbar: '\u00a6', eacute: '\u00e9', Aring: '\u00c5', oelig: '\u0153',
};

const decodeEntities = (value: string): string => {
  let out = value;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out
      // Numeric forms, including the double-escaped "&amp;#039;" case.
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
      .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, name) => NAMED_ENTITIES[name] ?? m);
    if (next === out) break;
    out = next;
  }
  return out;
};

export const stripQuestionHtml = (s: string | null | undefined): string => {
  if (!s) return '';
  return decodeEntities(
    s
      // Tags only (</?letter…>) — bare "<" in "x < 5" is legit maths
      .replace(/<\/?[a-zA-Z][^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .replace(/\s+/g, ' ')
    .trim();
};
