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
- [ ] 2. **Attention is a weighted average:** each token's new vector mixes in the others' vectors, with weights picked by hand.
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
