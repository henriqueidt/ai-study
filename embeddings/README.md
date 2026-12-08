# Embeddings

A POC to understand what embeddings are: **word2vec** trained from scratch, right in the browser, with no dependencies. It picks up where the [tokens POC](../tokens) ends: the model has a list of token IDs, now what?

To run it, open `index.html` in a browser and click **Train**.

## Files

| File          | What it has                                                                      |
| ------------- | -------------------------------------------------------------------------------- |
| `word2vec.js` | The training (`createTrainer`) and the vector math (`cosine`, `nearest`, `analogy`, `pca2`). Start reading here. |
| `data.js`     | Generates the training sentences from templates, and the word categories used for colors |
| `app.js`      | UI: training animation, plot, word lookup and analogies                          |
| `index.html`  | Page layout and styles                                                           |

## What is an embedding

- A token ID like `421` is just a label. Its value means nothing: `421` isn't "closer" to `422` than to `9000`.
- So the first layer of a model is an **embedding table**: one row per token, each row a vector of numbers (a few hundred to a few thousand of them in real models).
- Looking up a token = reading its row. Token ID → vector.
- The numbers start random and are **learned**. Training pushes tokens used in similar ways toward similar vectors.
- Similarity is measured with **cosine similarity**: 1 = same direction, 0 = unrelated, -1 = opposite.

The idea behind it is old and simple: *you know a word by the company it keeps*. "king" and "queen" appear next to "crown", "throne" and "palace", so they end up close.

## How word2vec learns

Word2vec (skip-gram with negative sampling) slides over the text and, for each word:

1. Takes the words around it (the **window**) as real neighbors.
2. Takes a few random words as fake neighbors (**negative samples**).
3. Nudges the vectors so that real neighbors score high and fake ones score low.

Nobody tells the model what a word means. The geometry comes only from which words show up together.

Each word actually has two vectors: an *input* one (the embedding we keep) and an *output* one, used only while training when the word is someone else's neighbor. See the comments at the top of `word2vec.js`.

## Directions carry meaning

If "king" and "queen" share every context except *he/his* vs. *she/her*, then the difference `queen − king` is basically a "gender" direction. The same direction shows up in `woman − man` and `girl − boy`. That's why:

```
king − man + woman ≈ queen
paris − france + italy ≈ rome
puppy − dog + cat ≈ kitten
```

In the plot's **People** view, the lines between male/female pairs point roughly the same way. That's this direction, made visible.

## Embeddings in LLMs

- LLMs embed **tokens**, not words. The ID from the tokenizer picks the row.
- The embedding table is learned together with the rest of the model, not separately like word2vec.
- A static embedding gives "bank" the same vector in "river bank" and "bank account". Inside an LLM, the following layers (**attention**) mix in the surrounding tokens, so the vector becomes context-dependent.
- Separate **embedding models** turn a whole sentence or document into one vector. That's what powers semantic search and RAG: embed the question, find the stored chunks with the highest cosine similarity.

## Suggested experiments

1. Before training, run an analogy: the answer is random. Click **Train** and watch the plot organize itself.
2. In the **People** view, compare the lines between pairs. Do they point the same way?
3. Look up `queen` and compare its vector strip with its neighbors' strips.
4. Set **Dimensions** to 2 and train: there's not enough room to store gender, royalty and age at once, and the analogies fail.
5. Set **Epochs** to 1: the clusters form, but the details (and some analogies) are still off.
6. Edit the templates in `data.js` (e.g. give "king" some "young" sentences) and see what changes.

## POC limitations

- The corpus is synthetic (~6,000 template sentences, ~180 distinct words), built so the relationships are easy to learn. Real embeddings learn from billions of words and come out much noisier.
- Filler words (`the`, `of`...) are dropped before training to keep the small corpus clean. Real word2vec down-samples them instead.
- The 2D plot uses PCA, which keeps only the 2 directions with the most spread. A lot of structure is lost there; the analogies and similarities use all dimensions.
