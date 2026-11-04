// The OfferZen post (11 Oct 2022) describes one-at-a-time GPT-3 calls at about R2,
// brought down to roughly a cent once already-labelled transactions were reused.
// R2 is that article's figure, not a live OpenAI invoice. The modern estimate is
// a short gpt-4o-mini prompt at public token rates and a planning USD/ZAR rate.
export const NAIVE_CALL_ZAR = 2;

export const MODERN_INPUT_USD_PER_MILLION = 0.15;
export const MODERN_OUTPUT_USD_PER_MILLION = 0.6;
export const ASSUMED_PROMPT_TOKENS = 180;
export const ASSUMED_COMPLETION_TOKENS = 8;

export function usdZar() {
  const n = Number(process.env.USDZAR || 18.5);
  return Number.isFinite(n) && n > 0 ? n : 18.5;
}

export function modernCallZar({
  promptTokens = ASSUMED_PROMPT_TOKENS,
  completionTokens = ASSUMED_COMPLETION_TOKENS,
  rate = usdZar(),
} = {}) {
  const usd =
    (promptTokens * MODERN_INPUT_USD_PER_MILLION +
      completionTokens * MODERN_OUTPUT_USD_PER_MILLION) /
    1_000_000;
  return usd * rate;
}

export function roundZar(n, digits = 4) {
  const f = 10 ** digits;
  return Math.round((n + Number.EPSILON) * f) / f;
}
