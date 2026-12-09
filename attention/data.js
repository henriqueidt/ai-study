// Hand-made embeddings for a tiny vocabulary.
//
// Real models learn hundreds of unnamed dimensions. Here every dimension has a name
// and every number was picked by hand, so you can read each vector and see exactly
// what attention does to it.

const FEATURES = ["nature", "money", "animal", "sport", "person", "action"];

// word -> [nature, money, animal, sport, person, action]
const EMBEDDINGS = {
  // nature
  river:   [1.0, 0.0, 0.0, 0.0, 0.0, 0.0],
  water:   [0.9, 0.0, 0.0, 0.0, 0.0, 0.0],
  cave:    [0.8, 0.0, 0.0, 0.0, 0.0, 0.0],
  night:   [0.4, 0.0, 0.0, 0.0, 0.0, 0.0],
  fish:    [0.5, 0.0, 0.8, 0.0, 0.0, 0.0],
  // money
  cash:    [0.0, 1.0, 0.0, 0.0, 0.0, 0.0],
  money:   [0.0, 1.0, 0.0, 0.0, 0.0, 0.0],
  loan:    [0.0, 0.9, 0.0, 0.0, 0.0, 0.0],
  account: [0.0, 0.8, 0.0, 0.0, 0.0, 0.0],
  // animals
  bird:    [0.0, 0.0, 0.9, 0.0, 0.0, 0.0],
  flew:    [0.0, 0.0, 0.5, 0.0, 0.0, 0.8],
  // sport
  ball:    [0.0, 0.0, 0.0, 0.9, 0.0, 0.0],
  game:    [0.0, 0.0, 0.0, 0.8, 0.0, 0.0],
  swung:   [0.0, 0.0, 0.0, 0.5, 0.0, 0.8],
  player:  [0.0, 0.0, 0.0, 0.6, 0.9, 0.0],
  // people and actions
  she:     [0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
  he:      [0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
  sat:     [0.0, 0.0, 0.0, 0.0, 0.0, 0.6],
  put:     [0.0, 0.0, 0.0, 0.0, 0.0, 0.6],
  // ambiguous: halfway between two meanings
  bank:    [0.5, 0.5, 0.0, 0.0, 0.0, 0.0],
  bat:     [0.0, 0.0, 0.5, 0.5, 0.0, 0.0],
  // function words: almost no meaning on their own, so all zeros here
  the: [0, 0, 0, 0, 0, 0], by: [0, 0, 0, 0, 0, 0], in: [0, 0, 0, 0, 0, 0],
  at:  [0, 0, 0, 0, 0, 0], of: [0, 0, 0, 0, 0, 0], out: [0, 0, 0, 0, 0, 0],
};

// Ambiguous word -> one word for each of its meanings, used to measure which meaning a vector leans to.
const AMBIGUOUS = {
  bank: ["river", "cash"],
  bat: ["bird", "ball"],
};

// Pairs of sentences that use the same ambiguous word with different meanings.
const PRESETS = [
  { label: "bank", a: "she sat by the river bank", b: "he put cash in the bank" },
  { label: "bat", a: "the bat flew out of the cave", b: "the player swung the bat at the ball" },
];
