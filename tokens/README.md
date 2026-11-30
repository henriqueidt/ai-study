# Tokens

A POC to understand what tokens are: a **BPE (Byte Pair Encoding)** tokenizer trained from scratch, right in the browser, with no dependencies.

To run it, open `index.html` in a browser.

## Files

| File         | What it has                                                          |
| ------------ | -------------------------------------------------------------------- |
| `bpe.js`     | The tokenizer itself: `train()` and `encode()`. Start reading here.  |
| `data.js`    | Training corpora (English and Portuguese) and sample inputs          |
| `app.js`     | UI: renders tokens, stats, the comparison table and the merges list  |
| `index.html` | Page layout and styles                                               |

## What is a token

- LLMs don't read letters or words. Text is split into **tokens**, and each token becomes an **integer ID** from a fixed vocabulary. The model only sees the list of IDs.
- A token can be a whole word (` the`), a piece of one (`ing`), punctuation, or even a single byte.
- **Why not letters?** Sequences would get very long.
- **Why not words?** The vocabulary would be huge, and new or misspelled words would be unknown.
- Tokens are the middle ground. Real models use vocabularies of roughly 100k to 200k tokens.

## How BPE works

1. Start with 256 tokens, one for each possible byte. Any text can be represented, so there's never an "unknown" word.
2. Count every pair of neighboring tokens in the training text.
3. Join the most frequent pair into a new token (a **merge**).
4. Repeat until the vocabulary reaches the target size.

## How new text gets tokenized

The **tokenizer** is a separate program that runs before the model. It turns text into IDs, and the model only ever sees those IDs. Training produces two things the tokenizer keeps:

- **Vocabulary:** token ID → the bytes it stands for.
- **Merge list:** every merge, in the order it was learned. That order is the merge's **rank**: lower rank means it was learned earlier.

To tokenize a new prompt, the tokenizer does not search for vocabulary entries in the text. It replays the merges:

1. Split the text into words, numbers, punctuation and whitespace (pre-tokenization). Merges never cross these boundaries.
2. Turn each piece into bytes, which are tokens 0-255.
3. Among all neighboring pairs, find the one with the **lowest rank** and merge it.
4. Repeat until no neighboring pair is in the merge list.

**Why not just match the longest vocabulary entry?** Greedy matching can split a word differently than training did, so the model would get ID sequences it rarely saw. Replaying the merges by rank makes the same text always become the same tokens it had during training.

In this POC, that's `encode()` in `bpe.js`: `rank` maps each pair to its learn order, and the loop always merges the lowest-rank pair first.

Some tokenizers, like OpenAI's tiktoken, don't store a separate merge list: each vocabulary entry carries its rank, so the merge order lives inside the vocabulary. The idea is the same.

## Why it matters in practice

| Affects          | Why                                                                     |
| ---------------- | ----------------------------------------------------------------------- |
| Context window   | It's measured in tokens, not words                                      |
| API cost         | Billed per input token and per output token                             |
| Latency          | The model generates **one token at a time**, so long answers take longer |
| Language         | Text similar to the tokenizer's training data uses fewer tokens         |
| Accents / emojis | `ç` and `ã` take 2 bytes in UTF-8, and emojis take 4                    |
| Math             | Numbers get split into arbitrary chunks, one reason models miscalculate |

Rule of thumb: in English, 1 token is about 4 characters (~¾ of a word). Other languages, like Portuguese, usually get fewer characters per token.

## Suggested experiments

1. Drag the merges slider to **0**: every byte becomes a token. Increase it and watch words form.
2. With the **English only** tokenizer, click **PT sentence** and then **Same in EN**. Compare the counts.
3. Switch to **Portuguese only** and repeat. The "Same text, different tokenizers" table shows the difference.
4. Try **Emojis** and look at the lone bytes (`<F0>`, `<9F>`...): a rare emoji becomes several tokens.
5. Try **Numbers** and notice how long numbers get chopped up.
6. Open the corpus, paste your own text (a README, some code) and click **Retrain**.

## POC limitations

- The training corpus is tiny (~1,700 words) and the vocabulary goes up to only 256 + 600 tokens. Real tokenizers train on billions of words.
- The corpus is in English and Portuguese on purpose, to show how the training language changes token counts.
- Every model has its own tokenizer. The same sentence gives different counts in GPT, Claude and Llama. To count real Claude tokens, use the API's `count_tokens` endpoint.
