// UI: trains word2vec (word2vec.js) on the generated corpus (data.js) and draws the results.

const $ = id => document.getElementById(id);
const SENTENCES_PER_FRAME = 100;

const COLORS = {
  royalty: "#c2410c", people: "#d97706",
  country: "#2563eb", capital: "#0891b2", language: "#7c3aed",
  animal: "#16a34a", "baby animal": "#84cc16",
  fruit: "#db2777", meal: "#9f1239",
  other: "#9ca3af",
};

// Plot views. PCA runs only on the words of the selected view.
const GROUPS = {
  all: { label: "All", cats: Object.keys(COLORS), extra: [], pairs: [] },
  people: {
    label: "People", cats: ["royalty", "people"], extra: [],
    pairs: PEOPLE.map(([m, f]) => [m, f]),
  },
  countries: {
    label: "Countries", cats: ["country", "capital", "language"], extra: [],
    pairs: COUNTRIES.map(([country, capital]) => [country, capital]),
  },
  animals: {
    label: "Animals", cats: ["animal", "baby animal"], extra: [],
    pairs: ANIMALS.map(([a, b]) => [a, b]),
  },
  food: { label: "Food", cats: ["fruit", "meal"], extra: [], pairs: [] },
};

const PRESETS = [
  ["king", "man", "woman", "queen"],
  ["prince", "boy", "girl", "princess"],
  ["father", "man", "woman", "mother"],
  ["paris", "france", "italy", "rome"],
  ["tokyo", "japan", "germany", "berlin"],
  ["puppy", "dog", "cat", "kitten"],
  ["lamb", "sheep", "cow", "calf"],
];

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const sentences = generateCorpus();
let trainer, vecs, prevAxes = null, group = "people", running = false, trained = false;

function reset() {
  running = false;
  trained = false;
  trainer = createTrainer(sentences, { dim: +$("dim").value, epochs: +$("epochs").value, stopwords: STOPWORDS });
  vecs = trainer.vectors();
  prevAxes = null;
  $("bar").style.width = "0";
  $("status").textContent = "Untrained: every vector is random noise.";
  renderAll();
}

function startTraining() {
  reset();
  running = true;
  const t = trainer;
  const frame = () => {
    if (!running || t !== trainer) return;
    const r = trainer.train(SENTENCES_PER_FRAME);
    vecs = trainer.vectors();
    $("bar").style.width = `${r.progress * 100}%`;
    $("status").textContent = `Epoch ${r.epoch}/${trainer.epochs} · loss ${r.loss.toFixed(3)}${r.done ? " · done" : ""}`;
    if (r.done) { running = false; trained = true; }
    renderAll();
    if (!r.done) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const vecOf = w => vecs[trainer.idOf.get(w)];
const known = w => trainer.idOf.has(w);

function renderAll() {
  drawPlot();
  renderLookup();
  renderAnalogy();
}

// ---------------------------------------------------------------------------
// 1. Corpus
// ---------------------------------------------------------------------------
function renderCorpus() {
  const words = sentences.reduce((n, s) => n + s.split(" ").length, 0);
  $("sSentences").textContent = sentences.length.toLocaleString();
  $("sWords").textContent = words.toLocaleString();
  $("sVocab").textContent = trainer.words.length;
  $("samples").textContent = sentences.slice(0, 10).join("\n") + "\n…";
  $("vocab").innerHTML = [...trainer.words].sort().map(w => `<option value="${w}">`).join("");
}

// ---------------------------------------------------------------------------
// 2. Plot
// ---------------------------------------------------------------------------
function renderGroups() {
  $("groups").innerHTML = "";
  for (const [k, g] of Object.entries(GROUPS)) {
    const b = document.createElement("button");
    b.textContent = g.label;
    b.className = k === group ? "on" : "";
    b.onclick = () => { group = k; prevAxes = null; renderGroups(); drawPlot(); };
    $("groups").appendChild(b);
  }
}

function drawPlot() {
  const g = GROUPS[group];
  const words = trainer.words.filter(w => g.cats.includes(CATEGORIES[w]) || g.extra.includes(w));
  const { axes, points } = pca2(words.map(vecOf), prevAxes);
  prevAxes = axes;
  const pos = new Map(words.map((w, i) => [w, points[i]]));

  const canvas = $("plot");
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);

  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 30, padRight = 90; // extra room on the right for labels
  const sx = x => pad + ((x - minX) / (maxX - minX || 1)) * (W - pad - padRight);
  const sy = y => H - pad - ((y - minY) / (maxY - minY || 1)) * (H - 2 * pad);
  const style = getComputedStyle(document.body);

  // pair lines
  ctx.strokeStyle = style.getPropertyValue("--muted");
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  for (const [a, b] of g.pairs) {
    if (!pos.has(a) || !pos.has(b)) continue;
    ctx.beginPath();
    ctx.moveTo(sx(pos.get(a)[0]), sy(pos.get(a)[1]));
    ctx.lineTo(sx(pos.get(b)[0]), sy(pos.get(b)[1]));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // points + labels
  ctx.font = "12px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textBaseline = "middle";
  for (const w of words) {
    const [x, y] = pos.get(w);
    ctx.fillStyle = COLORS[CATEGORIES[w] || "other"];
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = style.getPropertyValue("--text");
    ctx.fillText(w, sx(x) + 7, sy(y));
  }

  const cats = [...new Set(words.map(w => CATEGORIES[w] || "other"))];
  $("legend").innerHTML = cats.map(c => `<span><i style="background:${COLORS[c]}"></i>${c}</span>`).join("");
}

// ---------------------------------------------------------------------------
// 3. Lookup
// ---------------------------------------------------------------------------
function stripHtml(v, scale) {
  const style = getComputedStyle(document.body);
  return `<div class="strip">${[...v].map(x => {
    const rgb = style.getPropertyValue(x >= 0 ? "--pos" : "--neg");
    return `<span style="background:rgba(${rgb},${Math.min(1, Math.abs(x) / scale).toFixed(2)})" title="${x.toFixed(3)}"></span>`;
  }).join("")}</div>`;
}

function renderLookup() {
  const w = $("word").value.trim().toLowerCase();
  $("word").classList.toggle("bad", !known(w));
  if (!known(w)) {
    $("wordInfo").textContent = "Not in the vocabulary. Pick a word from the list.";
    $("strips").innerHTML = ""; $("raw").textContent = "";
    return;
  }
  const v = vecOf(w);
  $("wordInfo").textContent = `ID ${trainer.idOf.get(w)} · appears ${trainer.counts.get(w)} times · ${v.length} numbers`;
  const neighbors = nearest(vecs, trainer.words, v, 5, new Set([w]));
  const rows = [{ word: w, sim: 1 }, ...neighbors];
  const scale = Math.max(...rows.flatMap(r => [...vecOf(r.word)].map(Math.abs)));
  $("strips").innerHTML =
    `<span class="muted">word</span><span class="muted">vector (orange = positive, blue = negative)</span><span class="muted">similarity</span>` +
    rows.map((r, i) =>
      `<b class="mono" style="${i ? "font-weight:400" : ""}">${r.word}</b>${stripHtml(vecOf(r.word), scale)}<span class="mono">${r.sim.toFixed(2)}</span>`
    ).join("");
  $("raw").textContent = "[" + [...v].map(x => x.toFixed(3)).join(", ") + "]";
}

// ---------------------------------------------------------------------------
// 4. Analogies
// ---------------------------------------------------------------------------
let expected = null;

function renderPresets() {
  for (const [a, b, c, want] of PRESETS) {
    const btn = document.createElement("button");
    btn.textContent = `${a} − ${b} + ${c}`;
    btn.onclick = () => { $("a").value = a; $("b").value = b; $("c").value = c; expected = want; renderAnalogy(); };
    $("presets").appendChild(btn);
  }
}

function renderAnalogy() {
  const [a, b, c] = ["a", "b", "c"].map(id => $(id).value.trim().toLowerCase());
  for (const [id, w] of [["a", a], ["b", b], ["c", c]]) $(id).classList.toggle("bad", !known(w));
  if (![a, b, c].every(known)) { $("results").innerHTML = ""; $("verdict").innerHTML = ""; return; }

  const results = analogy(vecs, trainer.words, trainer.idOf, a, b, c, 5);
  const top = results[0].word;
  $("verdict").innerHTML = !trained
    ? `<span class="tag">${running ? "training…" : "untrained: random answer"}</span>`
    : expected
      ? `<span class="tag ${top === expected ? "ok" : "miss"}">${top === expected ? "✓" : "✗"} expected ${expected}</span>`
      : "";
  $("results").innerHTML = results.map(r =>
    `<span class="mono">${r.word}</span><div class="bar" style="width:${Math.max(0, r.sim) * 100}%"></div><span class="mono">${r.sim.toFixed(2)}</span>`
  ).join("");
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
$("train").onclick = startTraining;
$("reset").onclick = reset;
$("dim").onchange = reset;
$("epochs").onchange = reset;
$("word").oninput = renderLookup;
for (const id of ["a", "b", "c"]) $(id).oninput = () => { expected = null; renderAnalogy(); };
window.addEventListener("resize", drawPlot);

[$("a").value, $("b").value, $("c").value, expected] = PRESETS[0];
reset();
renderCorpus();
renderGroups();
renderPresets();
