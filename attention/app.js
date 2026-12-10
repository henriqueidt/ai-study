// UI: wires the attention code (attention.js) and the hand-made embeddings (data.js) to the page.

const $ = id => document.getElementById(id);
const DIM = FEATURES.length;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function cell(x) {
  const style = getComputedStyle(document.body);
  return `<td style="background:rgba(${style.getPropertyValue("--pos")},${Math.min(1, Math.abs(x)).toFixed(2)})">${x ? x.toFixed(2) : "·"}</td>`;
}

function vectorTable(rows, firstColumn = "token") {
  return `<table class="vectors"><tr><th>${firstColumn}</th>${FEATURES.map(f => `<th>${f}</th>`).join("")}</tr>` +
    rows.map(r =>
      `<tr class="${r.token in AMBIGUOUS ? "ambiguous" : ""} ${r.known ? "" : "unknown"}" title="${r.known ? "" : "Not in the vocabulary: all zeros"}">` +
      `<td>${r.token}</td>${r.vector.map(cell).join("")}</tr>`
    ).join("") + `</table>`;
}

// For each ambiguous word in the sentence: how close is its vector to each of its meanings?
// Each meaning is measured against a reference word from the vocabulary (AMBIGUOUS in data.js),
// which doesn't need to be in the sentence.
function meaningBars(rows) {
  return rows.filter(r => r.token in AMBIGUOUS).map(r => {
    const refs = AMBIGUOUS[r.token];
    const sims = refs.map(m => ({ meaning: m, sim: cosine(r.vector, EMBEDDINGS[m]) }));
    const refRows = [r, ...refs.map(m => ({ token: m, known: true, vector: EMBEDDINGS[m] }))];
    return `<div class="muted" style="margin-bottom:6px">Which meaning does <b>${r.token}</b> lean to? ` +
      `We compare it with a reference word for each meaning: ${refs.map(m => `<b>${m}</b>`).join(" and ")}. ` +
      `They come from the vocabulary, not from the sentence.</div>` +
      vectorTable(refRows, "word") +
      `<div class="muted" style="margin:10px 0 6px">Cosine similarity of <b>${r.token}</b> with each reference:</div>` +
      `<div class="bars">${sims.map(s =>
        `<span class="mono">${s.meaning}</span><div class="bar" style="width:${s.sim * 100}%"></div><span class="mono">${s.sim.toFixed(2)}</span>`
      ).join("")}</div>`;
  }).join("");
}

// ---------------------------------------------------------------------------
// Step 1: static embeddings
// ---------------------------------------------------------------------------
function renderStep1() {
  const a = embed(tokenize($("sentenceA").value), EMBEDDINGS, DIM);
  const b = embed(tokenize($("sentenceB").value), EMBEDDINGS, DIM);
  $("tableA").innerHTML = vectorTable(a);
  $("tableB").innerHTML = vectorTable(b);
  $("meaningA").innerHTML = meaningBars(a);
  $("meaningB").innerHTML = meaningBars(b);

  // An ambiguous word that shows up in both sentences: compare its two vectors.
  const shared = a.find(r => r.token in AMBIGUOUS && b.some(s => s.token === r.token));
  if (shared) {
    const other = b.find(s => s.token === shared.token);
    const sim = cosine(shared.vector, other.vector);
    $("verdict").innerHTML =
      `<b>${shared.token}</b> in A vs. <b>${shared.token}</b> in B: cosine similarity <b class="mono">${sim.toFixed(2)}</b>. ` +
      (sim > 0.999
        ? `Exactly the same vector. The model can't tell the two meanings apart, even though the sentences make it obvious. ` +
          `We want <i>${shared.token}</i> in each sentence to move toward the meaning its neighbors point to. That's what attention does.`
        : `The vectors differ.`);
  } else {
    $("verdict").innerHTML = `Use the same ambiguous word (${Object.keys(AMBIGUOUS).join(", ")}) in both sentences to compare its vectors.`;
  }
}

function renderPresets() {
  for (const p of PRESETS) {
    const btn = document.createElement("button");
    btn.textContent = `"${p.label}"`;
    btn.onclick = () => { $("sentenceA").value = p.a; $("sentenceB").value = p.b; renderStep1(); };
    $("presets").appendChild(btn);
  }
}

// ---------------------------------------------------------------------------
// Step 2: weighted average with hand-picked weights
// ---------------------------------------------------------------------------
const step2 = { rows: [], raw: [], focus: 0 };

// New sentence: re-tokenize, fill the "word to update" list, pick the ambiguous word if any.
function loadSentence2() {
  step2.rows = embed(tokenize($("sentence2").value), EMBEDDINGS, DIM);
  $("focus2").innerHTML = step2.rows.map((r, i) => `<option value="${i}">${r.token}</option>`).join("");
  const amb = step2.rows.findIndex(r => r.token in AMBIGUOUS);
  step2.focus = Math.max(0, amb);
  $("focus2").value = step2.focus;
  setWeights("self");
}

// The other token whose vector is closest to one of the focus word's meanings. We pick it for you here;
// in step 3 the model finds it by itself.
function bestClue() {
  const refs = AMBIGUOUS[step2.rows[step2.focus]?.token] || [];
  let best = -1, bestSim = 0;
  step2.rows.forEach((r, i) => {
    if (i === step2.focus) return;
    for (const m of refs) { const s = cosine(r.vector, EMBEDDINGS[m]); if (s > bestSim) { bestSim = s; best = i; } }
  });
  return best;
}

const WEIGHT_PRESETS = {
  self: { label: "Only itself", raw: i => (i === step2.focus ? 100 : 0) },
  equal: { label: "Equal for all", raw: () => 100 },
  clue: { label: "Itself + best clue", raw: i => (i === step2.focus || i === bestClue() ? 100 : 0) },
};

function setWeights(preset) {
  step2.raw = step2.rows.map((_, i) => WEIGHT_PRESETS[preset].raw(i));
  renderMixTable();
}

// Builds the table once (with the sliders); updateMix() only refreshes the numbers,
// so dragging a slider isn't interrupted.
function renderMixTable() {
  const rows = step2.rows;
  if (!rows.length) { $("mix2").innerHTML = ""; $("meaning2").innerHTML = ""; return; }
  $("mix2").innerHTML =
    `<table class="vectors"><tr><th>token</th><th>weight</th>${FEATURES.map(f => `<th>${f}</th>`).join("")}</tr>` +
    rows.map((r, i) =>
      `<tr class="${i === step2.focus ? "ambiguous" : ""}"><td>${r.token}</td>` +
      `<td class="weight"><input type="range" min="0" max="100" value="${step2.raw[i]}" data-i="${i}"> <span id="pct${i}"></span></td>` +
      FEATURES.map((_, d) => `<td id="w${i}_${d}"></td>`).join("") + `</tr>`
    ).join("") +
    `<tr class="total"><td>new ${rows[step2.focus].token}</td><td class="weight">= sum of the rows</td>` +
    FEATURES.map((_, d) => `<td id="sum_${d}"></td>`).join("") + `</tr></table>`;
  updateMix();
}

function updateMix() {
  const rows = step2.rows;
  const weights = normalizeWeights(step2.raw);
  const mixed = weightedAverage(rows.map(r => r.vector), weights);
  rows.forEach((r, i) => {
    $(`pct${i}`).textContent = `${Math.round(weights[i] * 100)}%`;
    // each row shows weight × vector: what this token contributes to the mix
    r.vector.forEach((x, d) => { $(`w${i}_${d}`).outerHTML = cell(weights[i] * x).replace("<td", `<td id="w${i}_${d}"`); });
  });
  mixed.forEach((x, d) => { $(`sum_${d}`).outerHTML = cell(x).replace("<td", `<td id="sum_${d}"`); });

  const focus = rows[step2.focus];
  const refs = AMBIGUOUS[focus.token];
  $("meaning2").innerHTML = refs
    ? `<div class="muted" style="margin-bottom:6px">Which meaning does the new <b>${focus.token}</b> lean to? (static vector in parentheses)</div>` +
      `<div class="bars">${refs.map(m => {
        const after = cosine(mixed, EMBEDDINGS[m]), before = cosine(focus.vector, EMBEDDINGS[m]);
        return `<span class="mono">${m}</span><div class="bar" style="width:${after * 100}%"></div><span class="mono">${after.toFixed(2)} <span class="muted">(${before.toFixed(2)})</span></span>`;
      }).join("")}</div>`
    : `<span class="muted">Pick ${Object.keys(AMBIGUOUS).join(" or ")} as the word to update to see which meaning it leans to.</span>`;
}

function renderStep2Controls() {
  for (const s of PRESETS.flatMap(p => [p.a, p.b])) {
    const btn = document.createElement("button");
    btn.textContent = s;
    btn.onclick = () => { $("sentence2").value = s; loadSentence2(); };
    $("sentences2").appendChild(btn);
  }
  for (const [k, p] of Object.entries(WEIGHT_PRESETS)) {
    const btn = document.createElement("button");
    btn.textContent = p.label;
    btn.onclick = () => setWeights(k);
    $("weightPresets").appendChild(btn);
  }
}

// ---------------------------------------------------------------------------
// Wiring
// ---------------------------------------------------------------------------
$("sentenceA").oninput = renderStep1;
$("sentenceB").oninput = renderStep1;
$("sentenceA").value = PRESETS[0].a;
$("sentenceB").value = PRESETS[0].b;
renderPresets();
renderStep1();

$("sentence2").oninput = loadSentence2;
$("focus2").onchange = () => { step2.focus = +$("focus2").value; setWeights("self"); };
$("mix2").oninput = e => { if (e.target.dataset.i) { step2.raw[+e.target.dataset.i] = +e.target.value; updateMix(); } };
$("sentence2").value = PRESETS[0].a;
renderStep2Controls();
loadSentence2();
