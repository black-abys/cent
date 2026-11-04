import { normaliseMerchant } from './normalise.js';

// Local merchant embedding. No model download and no API key.
//
// A name becomes a few features: the compacted string, that string with vowels
// removed, each word, and each word with one character deleted. Card typos then
// land on the labelled shop instead of on a stranger. "WOLWORTHS" shares its
// consonant skeleton with "WOOLWORTHS", and it is one of that word's deletions.
// Similarity is cosine, so extra words ("UBER EATS" versus "UBER") lower the
// score instead of counting as a free match.
//
// Suburb and channel tokens are stripped first, or every Rosebank swipe would
// look alike.

const NOISE = new Set([
  'ROSEBANK',
  'SANDTON',
  'FOURWAYS',
  'PARKHURST',
  'NORWOOD',
  'KILLARNEY',
  'BRIXTON',
  'MELVILLE',
  'GRAYSTON',
  'OXFORD',
  'HYDE',
  'PARK',
  'JHB',
  'JOHANNESBURG',
  'STATION',
  'COM',
  'ONLINE',
  'FAMILY',
  'PHARMACY',
  'NORTHGATE',
  'DRIVE',
  'ROAD',
  'BUS',
  'HYPER',
  'SOC',
  'HOLDINGS',
  'LABORATORIES',
  'DIGITAL',
  'PREPAID',
  'TRIP',
  'THE',
  'AND',
  'SHOP',
  'QUICK',
]);

function add(weights, token, weight) {
  if (!token) return;
  weights.set(token, (weights.get(token) || 0) + weight);
}

export function embedKey(raw) {
  const normalised = normaliseMerchant(raw);
  const words = normalised.split(' ').filter((word) => word && !NOISE.has(word) && !/^\d+$/.test(word));
  return words.join(' ') || normalised;
}

function skeleton(text) {
  const value = text.replace(/[AEIOU]/g, '');
  return value.length >= 4 ? value : '';
}

export function embed(raw) {
  const key = embedKey(raw);
  const weights = new Map();
  const squashed = key.replace(/ /g, '');
  add(weights, `w:${squashed}`, 1.6);
  const squashedSkeleton = skeleton(squashed);
  if (squashedSkeleton) add(weights, `k:${squashedSkeleton}`, 3.2);

  for (const word of key.split(' ')) {
    if (word.length < 3) continue;
    add(weights, `d:${word}`, 1);
    // Same weight as the word itself, so a one-character typo scores as a real hit
    // rather than a weak partial overlap.
    if (word.length >= 4 && word.length <= 16) {
      for (let i = 0; i < word.length; i += 1) {
        add(weights, `d:${word.slice(0, i) + word.slice(i + 1)}`, 1);
      }
    }
  }
  return weights;
}

// Strongest shared feature. A consonant skeleton or a one-character deletion
// is enough to call it the same shop. Fragments shorter than four characters
// count only when they are a whole word on one side, so "BER" inside BEER
// does not glue a bottle shop to UBER, while the word "UBR" still meets UBER.
export function pairScore(queryVector, queryKey, exemplar) {
  const queryWords = new Set(queryKey.split(' ').filter(Boolean));
  const querySquash = queryKey.replace(/ /g, '');
  let best = 0;
  for (const [token, weight] of queryVector) {
    const other = exemplar.vector.get(token);
    if (!other) continue;
    const body = token.slice(2);
    if (body.length < 3) continue;
    const anchored =
      body.length >= 4 ||
      queryWords.has(body) ||
      exemplar.words.has(body) ||
      body === querySquash ||
      body === exemplar.squash;
    if (!anchored) continue;
    const quality = Math.min(weight, other) / Math.max(weight, other);
    const kind = token.startsWith('k:') ? 1 : token.startsWith('w:') ? 0.97 : 0.93;
    best = Math.max(best, quality * kind);
  }
  return best;
}
