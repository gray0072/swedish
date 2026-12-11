/** A pairing the learner made in a match question: [left index, right index]. */
export type MatchPair = [number, number];

/** Adds a pairing; either side that was already paired is freed first, so a side is never paired twice. */
export function addPair(pairs: MatchPair[], left: number, right: number): MatchPair[] {
  return [...pairs.filter(([l, r]) => l !== left && r !== right), [left, right]];
}

/**
 * Undoes the pairing that holds the tapped side, so a mistaken match can be corrected before
 * checking. Returns the same array when that side was not paired.
 */
export function removePair(pairs: MatchPair[], side: 'left' | 'right', index: number): MatchPair[] {
  const next = pairs.filter((pair) => pair[side === 'left' ? 0 : 1] !== index);
  return next.length === pairs.length ? pairs : next;
}
