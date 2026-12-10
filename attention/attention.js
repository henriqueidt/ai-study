// Attention, built one piece at a time.
//
// Step 1 — static embeddings: each token gets its vector from a fixed table.
// The lookup only sees the token itself, never the words around it, so "bank"
// gets the same vector in "river bank" and in "put cash in the bank".
// The next steps fix that by letting each token mix in information from the others.

// Splits text into lowercase words. (Real models use a tokenizer like the one in ../tokens.)
function tokenize(text) {
  return text.toLowerCase().match(/[a-z]+/g) || [];
}

// Static embedding lookup: token -> row of the table. Unknown words get all zeros.
function embed(tokens, table, dim) {
  return tokens.map(token => ({
    token,
    known: token in table,
    vector: table[token] ? [...table[token]] : new Array(dim).fill(0),
  }));
}

// ---------------------------------------------------------------------------
// Step 2 — attention is a weighted average.
//
// To give a token context, replace its vector with a mix of the vectors of every
// token in the sentence (itself included):
//
//   new vector = w1 * v1 + w2 * v2 + ... + wn * vn      with w1 + w2 + ... + wn = 1
//
// Each weight says "how much of that token do I take in". Weight 1 on itself keeps
// the static vector; spreading weight onto "river" pulls "bank" toward nature.
// In this step we pick the weights by hand. Step 3 shows how the model computes them.
// ---------------------------------------------------------------------------

// Scales weights so they add up to 1 (like percentages). All zeros -> equal weights.
function normalizeWeights(raw) {
  const total = raw.reduce((a, b) => a + b, 0);
  return total ? raw.map(w => w / total) : raw.map(() => 1 / raw.length);
}

// sum of weights[i] * vectors[i]
function weightedAverage(vectors, weights) {
  const out = new Array(vectors[0].length).fill(0);
  vectors.forEach((v, i) => v.forEach((x, d) => { out[d] += weights[i] * x; }));
  return out;
}

// ---------------------------------------------------------------------------
// Vector math
// ---------------------------------------------------------------------------
function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

// Cosine similarity: 1 = same direction, 0 = unrelated. 0 when either vector is all zeros.
function cosine(a, b) {
  const n = Math.sqrt(dot(a, a) * dot(b, b));
  return n ? dot(a, b) / n : 0;
}
