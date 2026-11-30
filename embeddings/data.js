// Synthetic training corpus.
//
// Sentences are generated from templates, so we control which words share contexts.
// Example: "king" and "queen" get the same royal sentences, but "king" always comes
// with "he/his" and "queen" with "she/her". That shared-vs-different context is
// exactly what word2vec turns into geometry.
//
// The model never sees CATEGORIES: they're only used to color the plot.

// Small seeded random generator (mulberry32), so every run gets the same corpus.
function makeRng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// --- People: [male, female, traits] ----------------------------------------
const PEOPLE = [
  ["king", "queen", ["royal", "adult"]],
  ["prince", "princess", ["royal", "young"]],
  ["man", "woman", ["adult"]],
  ["boy", "girl", ["young"]],
  ["father", "mother", ["family", "adult"]],
  ["brother", "sister", ["family"]],
  ["husband", "wife", ["married", "adult"]],
  ["uncle", "aunt", ["family", "adult"]],
];
const PRONOUNS = { male: { he: "he", his: "his" }, female: { he: "she", his: "her" } };

const PERSON_TEMPLATES = {
  gender: [
    "the {w} said that {he} was tired",
    "the {w} lost {his} keys again",
    "everyone waited for the {w} because {he} was late",
    "the {w} smiled when {he} heard the news",
    "the {w} called {his} friend yesterday",
  ],
  royal: [
    "the {w} sat on the throne",
    "the {w} wore a golden crown",
    "the {w} lives in the palace",
    "the {w} rules the kingdom",
    "the guards bowed to the {w} of the kingdom",
  ],
  adult: [
    "the {w} works in an office",
    "the {w} pays the bills every month",
    "the {w} drives a car to work",
  ],
  young: [
    "the {w} plays with toys",
    "the {w} goes to school every morning",
    "the young {w} runs in the park",
  ],
  family: [
    "the {w} cooks dinner for the family",
    "the {w} stays at home with the family",
  ],
  married: [
    "the {w} got married last year",
    "the {w} wears a wedding ring",
  ],
};

// --- Countries: [country, capital, language] --------------------------------
const COUNTRIES = [
  ["france", "paris", "french"],
  ["italy", "rome", "italian"],
  ["japan", "tokyo", "japanese"],
  ["brazil", "brasilia", "portuguese"],
  ["spain", "madrid", "spanish"],
  ["germany", "berlin", "german"],
  ["egypt", "cairo", "arabic"],
  ["russia", "moscow", "russian"],
];
const COUNTRY_TEMPLATES = {
  country: [
    "{country} is a large country where people speak {lang}",
    "people in {country} speak {lang}",
    "we crossed the border into {country} and heard {lang}",
    "the government of {country} writes laws in {lang}",
    "the {lang} speaking country of {country} has a long border",
  ],
  capital: [
    "{capital} is the capital city and people speak {lang}",
    "the busy streets of {capital} are full of {lang} speakers",
    "we took a train downtown in {capital} and heard {lang}",
    "the capital city of {capital} has {lang} signs everywhere",
    "{capital} is a crowded city where everyone speaks {lang}",
  ],
};

// --- Animals: [adult, baby, sound] ------------------------------------------
const ANIMALS = [
  ["dog", "puppy", "barks"],
  ["cat", "kitten", "meows"],
  ["cow", "calf", "moos"],
  ["horse", "foal", "neighs"],
  ["sheep", "lamb", "bleats"],
  ["duck", "duckling", "quacks"],
];
const ANIMAL_TEMPLATES = {
  adult: [
    "the big {a} {sound} at night",
    "the old {a} guards the farm",
    "the grown {a} {sound} loudly",
    "the farmer feeds the {a}",
  ],
  baby: [
    "the tiny {b} {sound} softly",
    "the little {b} drinks milk",
    "the newborn {b} sleeps next to the {a}",
    "the tiny {b} follows the {a}",
  ],
};

// --- Food --------------------------------------------------------------------
const FOODS = {
  fruit: ["apple", "banana", "orange", "grape", "mango"],
  meal: ["bread", "rice", "pasta", "pizza", "soup"],
};
const FOOD_TEMPLATES = {
  fruit: [
    "i ate a sweet {f} for lunch",
    "the {f} grew on a tree",
    "the fresh {f} is juicy",
    "we bought a {f} at the market",
  ],
  meal: [
    "we cooked {f} for dinner",
    "the hot {f} was served in the kitchen",
    "i ate some {f} for lunch",
    "we bought {f} at the market",
  ],
};

// --- Generator ---------------------------------------------------------------
function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
}

function generateCorpus(numSentences = 6000, seed = 42) {
  const rng = makeRng(seed);
  const generators = [
    () => {
      const [male, female, traits] = pick(rng, PEOPLE);
      const isMale = rng() < 0.5;
      const vars = { w: isMale ? male : female, ...PRONOUNS[isMale ? "male" : "female"] };
      const trait = rng() < 0.4 ? "gender" : pick(rng, traits);
      return fill(pick(rng, PERSON_TEMPLATES[trait]), vars);
    },
    () => {
      const [country, capital, lang] = pick(rng, COUNTRIES);
      const kind = rng() < 0.5 ? "country" : "capital";
      return fill(pick(rng, COUNTRY_TEMPLATES[kind]), { country, capital, lang });
    },
    () => {
      const [a, b, sound] = pick(rng, ANIMALS);
      const kind = rng() < 0.5 ? "adult" : "baby";
      return fill(pick(rng, ANIMAL_TEMPLATES[kind]), { a, b, sound });
    },
    () => {
      const kind = rng() < 0.5 ? "fruit" : "meal";
      return fill(pick(rng, FOOD_TEMPLATES[kind]), { f: pick(rng, FOODS[kind]) });
    },
  ];
  const sentences = [];
  for (let i = 0; i < numSentences; i++) sentences.push(pick(rng, generators)());
  return sentences;
}

// Filler words dropped before training. They appear everywhere, so they say
// little about meaning. "he/she/his/her" are kept on purpose: they carry gender.
const STOPWORDS = new Set(
  "the a an is was in of on at to for with and that because are has some every i we".split(" ")
);

// word -> category, only for coloring the plot.
const CATEGORIES = {};
for (const [m, f, traits] of PEOPLE) {
  const cat = traits.includes("royal") ? "royalty" : "people";
  CATEGORIES[m] = cat;
  CATEGORIES[f] = cat;
}
for (const [country, capital, lang] of COUNTRIES) {
  CATEGORIES[country] = "country";
  CATEGORIES[capital] = "capital";
  CATEGORIES[lang] = "language";
}
for (const [a, b] of ANIMALS) {
  CATEGORIES[a] = "animal";
  CATEGORIES[b] = "baby animal";
}
for (const f of FOODS.fruit) CATEGORIES[f] = "fruit";
for (const f of FOODS.meal) CATEGORIES[f] = "meal";
