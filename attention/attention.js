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
