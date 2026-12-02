// Letter frequencies and point values for the tile bag. Frequencies follow how
// often each letter appears in everyday English; values follow Scrabble-style
// rarity, so a rare letter is worth reaching for.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// How many copies of each letter go into the bag (100 tiles in all).
const LETTER_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

/** Build one shuffled bag of 100 letter tiles from the counts above. */
export function buildBag(random) {
  const bag = [];
  for (const [letter, count] of Object.entries(LETTER_COUNTS)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

/** Draw the next letter for a fresh tile, refilling the bag when it runs out. */
export function drawLetter(bagState, random) {
  if (bagState.bag.length === 0) bagState.bag = buildBag(random);
  return bagState.bag.pop();
}

/** The point value printed on a tile. */
export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}
