const BENGALI_RANGE = [0x0980, 0x09FF];
const DEVANAGARI_RANGE = [0x0900, 0x097F];

export function detectLanguage(subject = '', body = '') {
  const text = `${subject || ''} ${body || ''}`;
  let bnCount = 0;
  let hiCount = 0;
  let enCount = 0;

  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    if (cp >= BENGALI_RANGE[0] && cp <= BENGALI_RANGE[1]) {
      bnCount++;
    } else if (cp >= DEVANAGARI_RANGE[0] && cp <= DEVANAGARI_RANGE[1]) {
      hiCount++;
    } else if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      enCount++;
    }
  }

  const totalLetters = bnCount + hiCount + enCount;
  if (totalLetters < 10) {
    return 'unknown';
  }

  const bnPct = bnCount / totalLetters;
  const hiPct = hiCount / totalLetters;
  const enPct = enCount / totalLetters;

  if (bnPct >= 0.8) return 'bn';
  if (hiPct >= 0.8) return 'hi';
  if (enPct >= 0.8) return 'en';

  const scriptsAbove20 = [bnPct, hiPct, enPct].filter((p) => p >= 0.2).length;
  if (scriptsAbove20 >= 2) {
    return 'mixed';
  }

  if (bnPct > hiPct && bnPct > enPct) return 'bn';
  if (hiPct > bnPct && hiPct > enPct) return 'hi';
  if (enPct > bnPct && enPct > hiPct) return 'en';

  return 'unknown';
}
