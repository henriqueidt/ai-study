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
// Wiring
// ---------------------------------------------------------------------------
$("sentenceA").oninput = renderStep1;
$("sentenceB").oninput = renderStep1;
$("sentenceA").value = PRESETS[0].a;
$("sentenceB").value = PRESETS[0].b;
renderPresets();
renderStep1();
