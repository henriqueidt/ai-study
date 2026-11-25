// Byte-level BPE (Byte Pair Encoding) tokenizer.
//
// train(text, numMerges)  -> learns merges from a corpus
// encode(text, tk, n)     -> turns text into token IDs using the first `n` merges
//
// A tokenizer `tk` is { vocab, merges, rank }:
//   vocab[id]  -> the bytes that token stands for (ids 0-255 are the raw bytes)
//   merges[r]  -> { a, b, id, freq }: "tokens a and b were joined into token id" (r = learn order)
//   rank       -> Map from pair key to r, for quick lookup while encoding

// Pre-tokenization: splits words (with their leading space), numbers, punctuation and whitespace.
// Merges never cross these boundaries (same as GPT-2).
const PRETOKEN = / ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
const utf8 = new TextEncoder();
const key = (a, b) => a * 100000 + b;

function train(text, numMerges) {
  const counts = new Map();
  for (const w of text.match(PRETOKEN) || []) counts.set(w, (counts.get(w) || 0) + 1);
  const words = [...counts].map(([w, c]) => ({ ids: Array.from(utf8.encode(w)), c }));

  const vocab = [];
  for (let i = 0; i < 256; i++) vocab.push(Uint8Array.of(i));
  const merges = [];

  for (let k = 0; k < numMerges; k++) {
    // 1. count every neighboring pair (weighted by word frequency)
    const pairs = new Map();
    for (const { ids, c } of words)
      for (let i = 0; i < ids.length - 1; i++) {
        const kk = key(ids[i], ids[i + 1]);
        pairs.set(kk, (pairs.get(kk) || 0) + c);
      }
    // 2. pick the most frequent pair
    let best = -1, bestFreq = 1;
    for (const [kk, f] of pairs) if (f > bestFreq) { best = kk; bestFreq = f; }
    if (best < 0) break; // nothing appears more than once
    const a = Math.floor(best / 100000), b = best % 100000, id = 256 + k;
    // 3. create the new token and replace the pair across the corpus
    const bytes = new Uint8Array(vocab[a].length + vocab[b].length);
    bytes.set(vocab[a]); bytes.set(vocab[b], vocab[a].length);
    vocab.push(bytes);
    merges.push({ a, b, id, freq: bestFreq });
    for (const w of words) w.ids = applyMerge(w.ids, a, b, id);
  }
  const rank = new Map(merges.map((m, r) => [key(m.a, m.b), r]));
  return { vocab, merges, rank };
}

function applyMerge(ids, a, b, id) {
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    if (i < ids.length - 1 && ids[i] === a && ids[i + 1] === b) { out.push(id); i++; }
    else out.push(ids[i]);
  }
  return out;
}

// Encode using only the first `n` merges (the slider).
function encode(text, tk, n) {
  const result = [];
  for (const w of text.match(PRETOKEN) || []) {
    let ids = Array.from(utf8.encode(w));
    while (ids.length > 1) {
      let bestRank = Infinity, bi = -1;
      for (let i = 0; i < ids.length - 1; i++) {
        const r = tk.rank.get(key(ids[i], ids[i + 1]));
        if (r !== undefined && r < n && r < bestRank) { bestRank = r; bi = i; }
      }
      if (bi < 0) break;
      const m = tk.merges[bestRank];
      ids = applyMerge(ids, m.a, m.b, m.id);
    }
    result.push(...ids);
  }
  return result;
}
