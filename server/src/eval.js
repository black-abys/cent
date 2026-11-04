import { categorise, createContext, summariseCosts } from './pipeline.js';

export async function runEval(cases, ctx = createContext()) {
  const rows = [];
  for (const item of cases) {
    const decision = await categorise(
      {
        merchantName: item.merchantName,
        description: item.description || item.merchantName,
        mcc: item.mcc || '',
        type: item.type || 'DEBIT',
      },
      ctx,
    );
    rows.push({
      id: item.id,
      merchantName: item.merchantName,
      mcc: item.mcc || '',
      expectedCategory: item.expectedCategory,
      expectedTier: item.expectedTier,
      knownMiss: Boolean(item.knownMiss),
      note: item.note || '',
      category: decision.category,
      tier: decision.tier,
      tierDetail: decision.tierDetail,
      confidence: decision.confidence,
      modelledCostZar: decision.modelledCostZar,
      categoryOk: decision.category === item.expectedCategory,
      tierOk: decision.tier === item.expectedTier,
    });
  }

  const byTier = {};
  for (const row of rows) {
    const bucket = byTier[row.tier] ?? { n: 0, correct: 0 };
    bucket.n += 1;
    if (row.categoryOk) bucket.correct += 1;
    byTier[row.tier] = bucket;
  }
  for (const bucket of Object.values(byTier)) {
    bucket.accuracy = bucket.n ? bucket.correct / bucket.n : 0;
  }

  const correct = rows.filter((row) => row.categoryOk).length;
  const costs = summariseCosts(rows.map((row) => ({ modelledCostZar: row.modelledCostZar, actualCostZar: 0, tier: row.tier })));

  return {
    n: rows.length,
    correct,
    accuracy: rows.length ? correct / rows.length : 0,
    tierAgreement: rows.length ? rows.filter((row) => row.tierOk).length / rows.length : 0,
    byTier,
    costs,
    misses: rows.filter((row) => !row.categoryOk),
    rows,
  };
}
