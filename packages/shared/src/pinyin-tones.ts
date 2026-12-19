// CC-CEDICT writes pinyin with tone numbers ("pin1 yin1", "lu:e4"). Readers expect tone marks ("pīn yīn", "lüè").

const MARKS: Record<string, string> = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", ü: "ǖǘǚǜ" };

function syllable(raw: string): string {
  const s = raw.replace(/u:/gi, "ü").replace(/U:/g, "Ü");
  const match = s.match(/^(.*?)([1-5])$/);
  if (!match) return s;
  const [, letters, digit] = match;
  const tone = Number(digit);
  if (tone === 5) return letters;
  const lower = letters.toLowerCase();
  // The mark goes on a or e if there is one, on the o of "ou", and otherwise on the last vowel.
  let at = lower.search(/[ae]/);
  if (at < 0) at = lower.includes("ou") ? lower.indexOf("o") : Math.max(...[..."iouü"].map((v) => lower.lastIndexOf(v)));
  if (at < 0) return letters;
  const base = lower[at];
  const marked = MARKS[base]?.[tone - 1] ?? base;
  const out = letters[at] === letters[at].toUpperCase() && letters[at] !== lower[at] ? marked.toUpperCase() : marked;
  return letters.slice(0, at) + out + letters.slice(at + 1);
}

/** "pin1 yin1" becomes "pīn yīn". Words without a tone number (such as "C" in "san1 C") are kept. */
export function toneMarks(numbered: string): string {
  return numbered.trim().split(/\s+/).map(syllable).join(" ");
}
