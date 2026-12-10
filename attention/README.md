# Attention

A POC to understand **attention**, the core of the Transformer, built one piece at a time in the browser with no dependencies. It picks up where the [embeddings POC](../embeddings) ends: every token now has a vector, but always the same one, whatever the sentence. How does a model give a word a meaning that depends on its context?

To run it, open `index.html` in a browser.

## Files

| File           | What it has                                                                 |
| -------------- | --------------------------------------------------------------------------- |
| `attention.js` | The algorithm, growing step by step. Start reading here.                    |
| `data.js`      | Hand-made embeddings with named dimensions, ambiguous words, preset sentences |
| `app.js`       | UI: renders each step's section                                             |
| `index.html`   | Page layout and styles                                                      |

## Steps

- [x] 1. **The problem:** a static embedding gives "bank" the same vector in every sentence.
- [x] 2. **Attention is a weighted average:** each token's new vector mixes in the others' vectors, with weights picked by hand.
- [ ] 3. **Where the weights come from:** dot-product scores, softmax, and why we divide by √d.
- [ ] 4. **Query, Key, Value:** what a token looks for, what it offers, and what it passes on.
- [ ] 5. **Causal mask:** in GPT-style models, a token only sees the ones before it.
- [ ] 6. **Multi-head attention:** several attentions in parallel, each catching a different relation.
- [ ] 7. **Learning the weights** (optional): train a tiny attention layer and watch the patterns appear.

## 1. The problem: one vector per word

The vectors in this POC are made by hand with 6 named dimensions (`nature`, `money`, `animal`, `sport`, `person`, `action`), so every number can be read. Real models learn hundreds or thousands of dimensions with no names.

An embedding lookup is a table read: token → row. It only looks at the token itself, never at its neighbors. So in

```
she sat by the river bank
he put cash in the bank
```

"bank" gets exactly the same vector, `nature 0.5, money 0.5`. Its similarity to "river" and to "cash" is the same in both sentences (0.71), even though any reader knows which bank is which.

What we want: "bank" in the first sentence should take on some of "river", and in the second some of "cash". The word's vector needs to depend on the **other tokens in the sentence**. Attention is the mechanism that does this, and the next steps build it.

Function words like `the` and `in` are all zeros here. That's a simplification: in real models they have vectors too, and attention often uses them as grammatical clues.

## 2. Attention is a weighted average

The fix for step 1: replace a token's vector with a **mix of the vectors of every token in the sentence**, itself included.

```
new vector = w1 × v1 + w2 × v2 + ... + wn × vn        where w1 + w2 + ... + wn = 1
```

Each weight says how much of that token goes into the mix. The weights add up to 1 (100%), so the result is a weighted average. In code, that's `normalizeWeights()` and `weightedAverage()` in `attention.js`.

For "bank" in *she sat by the river bank*:

| Weights                  | Similarity to river | Similarity to cash |
| ------------------------ | ------------------- | ------------------ |
| 100% bank (only itself)  | 0.71                | 0.71               |
| Equal for all 6 tokens   | 0.76                | 0.25               |
| 50% bank + 50% river     | 0.95                | 0.32               |

With the same weights, "bank" in *he put cash in the bank* leans the other way. The word now has a different vector in each sentence: it has **context**.

Things to notice:

- **Only itself = no attention.** With 100% on itself, the vector stays static, exactly as in step 1.
- **Even equal weights help**, because the content words in the sentence already point to one meaning. But they also bring noise: "she" adds *person*, "flew" adds *action*.
- **Good weights matter.** Mixing in the one word that gives the meaning away ("river", "cash", "ball") works best. Here a helper picks that word for you, using the reference words, which is cheating: the model doesn't know the answer in advance. Step 3 shows how it computes the weights by itself.
- In a real model, **every token** does this at the same time, each with its own weights. Here we update one word to keep it readable.
