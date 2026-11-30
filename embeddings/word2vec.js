// Word2vec: skip-gram with negative sampling (SGNS), trained from scratch.
//
// Every word gets two vectors:
//   input[w]  -> the embedding: what we keep, plot and compare
//   output[w] -> only used during training, when w shows up as a neighbor
//
// For every (word, neighbor) pair inside the window, training:
//   - pulls input[word] and output[neighbor] together    (they really appear together)
//   - pushes input[word] away from output[random words]  ("negative samples")
// Words that show up next to the same neighbors end up with similar input vectors.
// Nobody tells the model what a word means: similar contexts -> similar vectors.

function createTrainer(sentences, opts = {}) {
  const {
    dim = 24,        // numbers per embedding
    window = 3,      // how many words to each side count as neighbors
    negatives = 5,   // random "wrong" neighbors per real one
    epochs = 6,      // passes over the corpus
    lr = 0.05,       // learning rate, decays linearly to ~0
    seed = 1,
    stopwords = new Set(),
  } = opts;
  const rng = makeRng(seed);

  // 1. Vocabulary: every distinct word gets an ID (most frequent first).
  const tokenized = sentences.map(s => s.split(/\s+/).filter(w => w && !stopwords.has(w)));
  const counts = new Map();
  for (const s of tokenized) for (const w of s) counts.set(w, (counts.get(w) || 0) + 1);
  const words = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
  const idOf = new Map(words.map((w, i) => [w, i]));
  const corpus = tokenized.map(s => s.map(w => idOf.get(w)));

  // 2. The embedding table starts as random noise. Training gives it meaning.
  const input = words.map(() => Float32Array.from({ length: dim }, () => (rng() - 0.5) / dim));
  const output = words.map(() => new Float32Array(dim));

  // 3. Negative samples are drawn proportional to count^0.75 (word2vec's classic choice:
  //    frequent words get picked often, but a bit less than their raw frequency).
  const noise = [];
  const weights = words.map(w => Math.pow(counts.get(w), 0.75));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  weights.forEach((wt, id) => { for (let k = 0; k < Math.round((wt / totalWeight) * 20000); k++) noise.push(id); });

  const totalSteps = epochs * corpus.length;
  let step = 0, lossSum = 0, lossCount = 0;
  const grad = new Float32Array(dim);

  // One logistic-regression update: "is `context` a real neighbor of `word`?" (label 1 or 0)
  function update(word, context, label, alpha) {
    const vi = input[word], vo = output[context];
    let dot = 0;
    for (let d = 0; d < dim; d++) dot += vi[d] * vo[d];
    const p = 1 / (1 + Math.exp(-dot));
    const g = (label - p) * alpha;
    for (let d = 0; d < dim; d++) { grad[d] += g * vo[d]; vo[d] += g * vi[d]; }
    lossSum += -Math.log(label ? p + 1e-9 : 1 - p + 1e-9);
    lossCount++;
  }

  // Trains on the next `numSentences` sentences. Called in small chunks so the page can animate.
  function train(numSentences) {
    for (let k = 0; k < numSentences && step < totalSteps; k++, step++) {
      const s = corpus[step % corpus.length];
      const alpha = lr * Math.max(1 - step / totalSteps, 0.0001);
      for (let i = 0; i < s.length; i++) {
        for (let j = Math.max(0, i - window); j <= Math.min(s.length - 1, i + window); j++) {
          if (j === i) continue;
          grad.fill(0);
          update(s[i], s[j], 1, alpha);
          for (let n = 0; n < negatives; n++) {
            const neg = noise[Math.floor(rng() * noise.length)];
            if (neg !== s[j]) update(s[i], neg, 0, alpha);
          }
          for (let d = 0; d < dim; d++) input[s[i]][d] += grad[d];
        }
      }
    }
    const loss = lossCount ? lossSum / lossCount : 0;
    lossSum = lossCount = 0;
    return { done: step >= totalSteps, progress: step / totalSteps, epoch: Math.min(epochs, Math.floor(step / corpus.length) + 1), loss };
  }

  // Normalized copies of the embeddings (length 1), so dot product = cosine similarity.
  const vectors = () => input.map(normalize);

  return { words, idOf, counts, dim, epochs, train, vectors };
}

// ---------------------------------------------------------------------------
// Vector math
// ---------------------------------------------------------------------------
function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function normalize(v) {
  const n = Math.sqrt(dot(v, v)) || 1;
  return Float32Array.from(v, x => x / n);
}

// Cosine similarity: 1 = same direction, 0 = unrelated, -1 = opposite.
const cosine = (a, b) => dot(a, b) / (Math.sqrt(dot(a, a) * dot(b, b)) || 1);

// The k words whose vectors point most in the same direction as `target`.
function nearest(vecs, words, target, k = 5, exclude = new Set()) {
  return words
    .map((word, i) => ({ word, sim: cosine(vecs[i], target) }))
    .filter(r => !exclude.has(r.word))
    .sort((x, y) => y.sim - x.sim)
    .slice(0, k);
}

// a - b + c, e.g. king - man + woman. Returns the words closest to the result.
function analogy(vecs, words, idOf, a, b, c, k = 5) {
  const [va, vb, vc] = [a, b, c].map(w => vecs[idOf.get(w)]);
  const target = va.map((x, i) => x - vb[i] + vc[i]);
  return nearest(vecs, words, target, k, new Set([a, b, c]));
}

// PCA down to 2D: finds the two directions where the points spread out the most.
// `prev` keeps the axes from flipping between animation frames.
function pca2(vecs, prev) {
  const dim = vecs[0].length;
  const mean = new Float32Array(dim);
  for (const v of vecs) for (let d = 0; d < dim; d++) mean[d] += v[d] / vecs.length;
  const centered = vecs.map(v => v.map((x, d) => x - mean[d]));

  // covariance matrix (dim x dim)
  const cov = Array.from({ length: dim }, () => new Float64Array(dim));
  for (const v of centered)
    for (let i = 0; i < dim; i++) for (let j = 0; j < dim; j++) cov[i][j] += v[i] * v[j];

  const axes = [];
  for (let a = 0; a < 2; a++) {
    // power iteration: repeatedly multiply by the matrix -> converges to the top direction
    let v = prev ? Float64Array.from(prev[a]) : Float64Array.from({ length: dim }, (_, i) => Math.sin(i + a + 1));
    let lambda = 0;
    for (let it = 0; it < 60; it++) {
      const next = new Float64Array(dim);
      for (let i = 0; i < dim; i++) for (let j = 0; j < dim; j++) next[i] += cov[i][j] * v[j];
      lambda = Math.sqrt(dot(next, next)) || 1;
      v = next.map(x => x / lambda);
    }
    if (prev && dot(v, prev[a]) < 0) v = v.map(x => -x);
    axes.push(v);
    // remove this direction so the next iteration finds the second one
    for (let i = 0; i < dim; i++) for (let j = 0; j < dim; j++) cov[i][j] -= lambda * v[i] * v[j];
  }
  return { axes, points: centered.map(v => [dot(v, axes[0]), dot(v, axes[1])]) };
}
