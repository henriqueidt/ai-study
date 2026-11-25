// UI: wires the BPE tokenizer (bpe.js) and the corpora (data.js) to the page.

const MAX_MERGES = 600;
const strictDecoder = new TextDecoder("utf-8", { fatal: true });

// ---------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function tokenHtml(bytes) {
  try {
    const s = strictDecoder.decode(bytes);
    return esc(s).replace(/ /g, '<span class="sp">·</span>').replace(/\n/g, '<span class="sp">↵</span>\n');
  } catch {
    // part of a multibyte character (e.g. half of an "ã" or of an emoji)
    return [...bytes].map(b => {
      if (b < 128) return esc(String.fromCharCode(b)).replace(/ /g, '<span class="sp">·</span>');
      return `<span class="hex">&lt;${b.toString(16).toUpperCase().padStart(2, "0")}&gt;</span>`;
    }).join("");
  }
}
const tokenPlain = bytes => { try { return JSON.stringify(strictDecoder.decode(bytes)); } catch { return [...bytes].map(b => b < 128 ? String.fromCharCode(b) : `<${b.toString(16).toUpperCase()}>`).join(""); } };

// ---------------------------------------------------------------------------
// State + UI
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
const tokenizers = {};
let current = "mix";

function trainAll() {
  for (const [k, c] of Object.entries(CORPORA)) tokenizers[k] = train(c.text, MAX_MERGES);
}

function renderPresets() {
  $("presets").innerHTML = "";
  for (const [k, c] of Object.entries(CORPORA)) {
    const b = document.createElement("button");
    b.textContent = c.label; b.className = k === current ? "on" : "";
    b.onclick = () => { current = k; $("corpus").value = c.text; renderPresets(); render(); };
    $("presets").appendChild(b);
  }
  const tk = tokenizers[current];
  $("slider").max = tk.merges.length;
  $("trainInfo").textContent = `${tk.merges.length} merges learned from ${CORPORA[current].text.length} characters.`;
}

function render() {
  const tk = tokenizers[current];
  const n = Math.min(+$("slider").value, tk.merges.length);
  const text = $("input").value;
  const ids = encode(text, tk, n);

  $("nLabel").textContent = n;
  $("vocabLabel").textContent = 256 + n;
  $("sChars").textContent = [...text].length;
  $("sBytes").textContent = utf8.encode(text).length;
  $("sTokens").textContent = ids.length;
  $("sRatio").textContent = ids.length ? ([...text].length / ids.length).toFixed(2) : "–";

  $("out").innerHTML = ids.map((id, i) =>
    `<span class="tok c${i % 6}" title="ID ${id}${id < 256 ? " (raw byte)" : ""}">${tokenHtml(tk.vocab[id])}</span>`
  ).join("");
  $("ids").textContent = "[" + ids.join(", ") + "]";

  // comparison across tokenizers
  const rows = Object.entries(CORPORA).map(([k, c]) => {
    const t = tokenizers[k];
    return { label: c.label, count: encode(text, t, Math.min(n, t.merges.length)).length, k };
  });
  const min = Math.min(...rows.map(r => r.count));
  $("compare").innerHTML = `<tr><th>Trained on</th><th class="num">Tokens</th></tr>` +
    rows.map(r => `<tr class="${r.count === min ? "best" : ""}"><td>${r.label}${r.k === current ? " (current)" : ""}</td><td class="num">${r.count}</td></tr>`).join("") +
    `<tr><td>Bytes only (0 merges)</td><td class="num">${utf8.encode(text).length}</td></tr>`;

  // merges
  $("merges").innerHTML = `<tr><th>#</th><th>Pair</th><th>New token</th><th class="num">Freq.</th></tr>` +
    tk.merges.slice(0, n).map((m, i) =>
      `<tr><td>${i + 1}</td><td class="mono">${esc(tokenPlain(tk.vocab[m.a]))} + ${esc(tokenPlain(tk.vocab[m.b]))}</td><td class="mono">${esc(tokenPlain(tk.vocab[m.id]))} <span style="color:var(--muted)">(${m.id})</span></td><td class="num">${m.freq}</td></tr>`
    ).join("");
}

function renderSamples() {
  for (const [label, text] of Object.entries(SAMPLES)) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => { $("input").value = text; render(); };
    $("samples").appendChild(b);
  }
}

$("retrain").onclick = () => {
  CORPORA[current].text = $("corpus").value;
  tokenizers[current] = train(CORPORA[current].text, MAX_MERGES);
  renderPresets(); render();
};
$("slider").oninput = render;
$("input").oninput = render;

trainAll();
$("corpus").value = CORPORA[current].text;
$("input").value = SAMPLES["PT sentence"];
renderPresets();
$("slider").value = tokenizers[current].merges.length;
renderSamples();
render();
