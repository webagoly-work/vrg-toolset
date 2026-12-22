// palette.mjs: the command palette's search. A command is { id, title, group }. Accents and case do not matter.
export const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function wordScore(word, title) {
  const at = title.indexOf(word);
  if (at === 0) return 4;
  if (at > 0) return /[\s:(-]/.test(title[at - 1]) ? 3 : 2;
  let i = 0;                                                       // the letters in order, with gaps: the weakest match
  for (const c of title) if (c === word[i]) i++;
  return word.length > 1 && i === word.length ? 0.5 : 0;
}

// Every typed word must match the title or the group. The order given is kept among equals.
export function search(commands, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...commands];
  const hits = [];
  commands.forEach((c, i) => {
    const title = fold(c.title), group = fold(c.group || '');
    let score = 0;
    for (const w of words) {
      const s = Math.max(wordScore(w, title), group.includes(w) ? 1 : 0);
      if (!s) return;
      score += s;
    }
    hits.push({ c, i, score });
  });
  return hits.sort((a, b) => b.score - a.score || a.i - b.i).map(h => h.c);
}
