// Lines a paragraph's English up with its Chinese, sentence by sentence, so each English sentence
// can be shown with its Chinese (and pinyin) right under it. The translation keeps no record of
// which sentence became which, so they are matched by length: a long Chinese sentence goes with a
// long English one, and a pair that doesn't fit is joined with its neighbour.

/** Sentences of Chinese text. A closing quote stays with the sentence it ends. */
export function splitChinese(text: string): string[] {
  return (text.match(/[^。！？!?…]+(?:[。！？!?…]+[”」』）)’"]*)?/g) ?? []).map((s) => s.trim()).filter(Boolean);
}

/** Sentences of English text. A full stop followed by a capital letter or quote starts a new one. */
export function splitEnglish(text: string): string[] {
  return text
    .split(/(?<=[.!?]["”’')\]]*)\s+(?=["“‘'(]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type Bead = { zh: string; en: string };

// How many sentences go together on each side, and how unlikely that is.
const MOVES: [number, number, number][] = [
  [1, 1, 0],
  [1, 2, 0.45],
  [2, 1, 0.45],
  [2, 2, 0.8],
  [1, 3, 1.1],
  [3, 1, 1.1],
  [1, 0, 2.5],
  [0, 1, 2.5],
];

export function alignSentences(zhText: string, enText: string): Bead[] {
  const zh = splitChinese(zhText);
  const en = splitEnglish(enText);
  if (zh.length === 0 || en.length === 0) return [{ zh: zhText.trim(), en: enText.trim() }];
  if (zh.length === en.length) return zh.map((z, i) => ({ zh: z, en: en[i] }));

  const zl = zh.map((s) => s.length);
  const el = en.map((s) => s.length);
  const ratio = el.reduce((a, b) => a + b, 0) / zl.reduce((a, b) => a + b, 0);
  const sum = (list: number[], from: number, count: number) => list.slice(from, from + count).reduce((a, b) => a + b, 0);

  const n = zh.length;
  const m = en.length;
  const best = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(Infinity));
  const from = Array.from({ length: n + 1 }, () => Array<[number, number] | null>(m + 1).fill(null));
  best[0][0] = 0;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      if (best[i][j] === Infinity) continue;
      for (const [a, b, penalty] of MOVES) {
        if (i + a > n || j + b > m) continue;
        const expected = ratio * sum(zl, i, a);
        const actual = sum(el, j, b);
        const cost = best[i][j] + penalty + Math.abs(Math.log((actual + 1) / (expected + 1)));
        if (cost < best[i + a][j + b]) {
          best[i + a][j + b] = cost;
          from[i + a][j + b] = [i, j];
        }
      }
    }
  }

  const beads: Bead[] = [];
  let [i, j] = [n, m];
  while (i > 0 || j > 0) {
    const [pi, pj] = from[i][j]!;
    beads.unshift({ zh: zh.slice(pi, i).join(""), en: en.slice(pj, j).join(" ") });
    [i, j] = [pi, pj];
  }
  // A side with nothing is joined to the pair before it, so every line has both languages.
  return beads.reduce<Bead[]>((out, bead) => {
    const last = out.at(-1);
    if (last && (!bead.zh || !bead.en)) last.zh += bead.zh, (last.en = `${last.en} ${bead.en}`.trim());
    else out.push({ ...bead });
    return out;
  }, []);
}
