import { embed, embedKey, pairScore } from './embeddings.js';
import { EXEMPLARS } from './exemplars.js';
import { offlineCategorise } from './llm.js';
import { lookupMcc } from './mcc.js';
import { isGenericMerchant, normaliseMerchant } from './normalise.js';
import { NAIVE_CALL_ZAR } from './pricing.js';
import { matchRule } from './rules.js';

// Tuned against the typo set in test/pipeline.test.js.
// Above this, a neighbour is trusted. Below it, the merchant is treated as new.
// True typos in the sample sit above 0.88. The nearest false friend we measured
// (a fragment of "BEER" against UBER) sits near 0.4. 0.72 lives in that gap.
export const EMBED_THRESHOLD = 0.72;

function buildExemplars(list) {
  return list.map(([display, category]) => {
    const name = normaliseMerchant(display);
    const key = embedKey(name);
    return {
      name,
      display,
      category,
      vector: embed(name),
      key,
      words: new Set(key.split(' ').filter(Boolean)),
      squash: key.replace(/ /g, ''),
      keyLength: key.replace(/ /g, '').length || 1,
    };
  });
}

export function createContext(overrides = {}) {
  return {
    cache: overrides.cache ?? new Map(),
    exemplars: overrides.exemplars ?? buildExemplars(EXEMPLARS),
    threshold: overrides.threshold ?? EMBED_THRESHOLD,
    llm: overrides.llm ?? offlineCategorise,
    callPriceZar: overrides.callPriceZar ?? NAIVE_CALL_ZAR,
  };
}

function blank(extra) {
  return {
    provider: null,
    promptTokens: null,
    completionTokens: null,
    ...extra,
  };
}

// Only distinctive names are remembered. A later swipe of the same string is free.
function remember(ctx, key, display, category, source, confidence) {
  if (!key || isGenericMerchant(key)) return;
  ctx.cache.set(key, { category, source, display, confidence });
}

export function nearest(raw, exemplars) {
  const vector = embed(raw);
  const queryLength = embedKey(raw).replace(/ /g, '').length || 1;
  let best = null;
  for (const exemplar of exemplars) {
    const rawScore = pairScore(vector, embedKey(raw), exemplar);
    const exemplarLength = exemplar.keyLength || 1;
    const ratio = Math.min(queryLength, exemplarLength) / Math.max(queryLength, exemplarLength);
    // Same cosine, closer length wins. Keeps "UBR" on UBER rather than UBER EATS.
    const score = rawScore * (0.82 + 0.18 * ratio);
    if (!best || score > best.score) {
      best = {
        name: exemplar.name,
        display: exemplar.display,
        category: exemplar.category,
        score,
      };
    }
  }
  return best;
}

/**
 * Tier order is the whole cost argument:
 *   1. cache, then merchant rules, then a confident MCC  — free
 *   2. local nearest neighbour against labelled merchants — free
 *   3. LLM, once per merchant, then written into the cache
 * Generic network text ("POS PURCHASE") never reaches the model and is never cached.
 */
export async function categorise(tx, ctx) {
  const rawName = tx.merchantName || tx.description || '';
  const name = normaliseMerchant(rawName);

  if (name && !isGenericMerchant(name)) {
    const hit = ctx.cache.get(name);
    if (hit) {
      return blank({
        category: hit.category,
        tier: 'cache',
        tierDetail: hit.source === 'user' ? 'your correction' : 'merchant already labelled',
        confidence: 0.99,
        modelledCostZar: 0,
        actualCostZar: 0,
      });
    }
  }

  const rule = name ? matchRule(name) : null;
  if (rule) {
    remember(ctx, name, rawName, rule.category, 'rules', 0.99);
    return blank({
      category: rule.category,
      tier: 'rules',
      tierDetail: rule.id,
      confidence: 0.99,
      modelledCostZar: 0,
      actualCostZar: 0,
    });
  }

  const mcc = lookupMcc(tx.mcc);
  if (mcc) {
    remember(ctx, name, rawName, mcc.category, 'mcc', 0.9);
    return blank({
      category: mcc.category,
      tier: 'mcc',
      tierDetail: `MCC ${mcc.code}`,
      confidence: 0.9,
      modelledCostZar: 0,
      actualCostZar: 0,
    });
  }

  if (name && !isGenericMerchant(name)) {
    const neighbour = nearest(name, ctx.exemplars);
    if (neighbour && neighbour.score >= ctx.threshold) {
      const confidence = Number(neighbour.score.toFixed(4));
      remember(ctx, name, rawName, neighbour.category, 'embedding', confidence);
      return blank({
        category: neighbour.category,
        tier: 'embedding',
        tierDetail: `nearest ${neighbour.display} · ${neighbour.score.toFixed(2)}`,
        confidence,
        modelledCostZar: 0,
        actualCostZar: 0,
      });
    }
  }

  if (!name || isGenericMerchant(name)) {
    return blank({
      category: 'Uncategorised',
      tier: 'unresolved',
      tierDetail: 'generic descriptor without a usable MCC',
      confidence: 0.2,
      modelledCostZar: 0,
      actualCostZar: 0,
    });
  }

  let result;
  try {
    result = await ctx.llm({ ...tx, merchantName: rawName, normalised: name });
  } catch (error) {
    result = await offlineCategorise({ ...tx, merchantName: rawName, normalised: name });
    result = { ...result, detail: `fallback after error: ${error.message}` };
  }

  remember(ctx, name, rawName, result.category, 'llm', 0.7);
  return blank({
    category: result.category,
    tier: 'llm',
    tierDetail: result.detail || result.provider || 'llm',
    confidence: result.category === 'Uncategorised' ? 0.3 : 0.7,
    modelledCostZar: ctx.callPriceZar,
    actualCostZar: result.actualCostZar || 0,
    provider: result.provider ?? null,
    promptTokens: result.promptTokens ?? null,
    completionTokens: result.completionTokens ?? null,
  });
}

export async function categoriseStatement(rows, ctx) {
  const sorted = [...rows].sort((a, b) => {
    const byDate = String(a.transactionDate).localeCompare(String(b.transactionDate));
    if (byDate !== 0) return byDate;
    return (Number(a.postedOrder) || 0) - (Number(b.postedOrder) || 0);
  });
  const labelled = [];
  for (const tx of sorted) {
    labelled.push({ tx, decision: await categorise(tx, ctx) });
  }
  return labelled;
}

export function learn(ctx, merchantName, category) {
  const name = normaliseMerchant(merchantName);
  ctx.cache.set(name, {
    category,
    source: 'user',
    display: merchantName,
    confidence: 1,
  });
  return name;
}

export function summariseCosts(decisions, callPrice = NAIVE_CALL_ZAR) {
  const transactions = decisions.length;
  const pipelineTotalZar = decisions.reduce((sum, decision) => sum + decision.modelledCostZar, 0);
  const actualApiSpendZar = decisions.reduce((sum, decision) => sum + decision.actualCostZar, 0);
  const byTier = {};
  for (const decision of decisions) {
    byTier[decision.tier] = (byTier[decision.tier] || 0) + 1;
  }
  const llmCalls = byTier.llm || 0;
  return {
    transactions,
    naiveCallZar: callPrice,
    naiveTotalZar: transactions * callPrice,
    pipelineTotalZar,
    pipelinePerTxnZar: transactions ? pipelineTotalZar / transactions : 0,
    actualApiSpendZar,
    llmCalls,
    byTier,
  };
}
