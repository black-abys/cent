// Card narratives arrive as "Woolworths Sandton", "TAKEALOT.COM", "UBER * EATS".
// The cache key is this folded form. Location words stay in the key so two
// branches of the same chain are still two merchants; embeddings strip them later.

const GENERIC = new Set([
  'POS PURCHASE',
  'CARD PURCHASE',
  'INTL PURCHASE',
  'CARD NOT PRESENT',
  'RECURRING CARD',
  'PURCHASE',
  'POS',
  'CARD POS',
]);

export function normaliseMerchant(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/['’`]/g, '')
    .replace(/([A-Z])0(?=[A-Z])/g, '$1O')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// "POS PURCHASE" is a network placeholder, not a shop. Caching it would paint
// every uncoded swipe with the first category we guessed.
export function isGenericMerchant(normalised) {
  return GENERIC.has(normalised);
}
