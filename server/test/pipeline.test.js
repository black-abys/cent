import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseCsv } from '../src/csv.js';
import { runEval } from '../src/eval.js';
import { normaliseMerchant } from '../src/normalise.js';
import { root } from '../src/paths.js';
import {
  categorise,
  categoriseStatement,
  createContext,
  learn,
  summariseCosts,
} from '../src/pipeline.js';
import { NAIVE_CALL_ZAR } from '../src/pricing.js';

function countingLlm() {
  const calls = [];
  return {
    calls,
    llm: async (tx) => {
      calls.push(tx.normalised);
      return { category: 'Shopping', provider: 'test', actualCostZar: 0, detail: 'test double' };
    },
  };
}

describe('normalise', () => {
  it('folds case, punctuation, and a zero sitting between letters', () => {
    assert.equal(normaliseMerchant('Takealot.com'), 'TAKEALOT COM');
    assert.equal(normaliseMerchant("McDonald's"), 'MCDONALDS');
    assert.equal(normaliseMerchant('TAKEL0T.COM'), 'TAKELOT COM');
    assert.equal(normaliseMerchant('UBER * EATS'), 'UBER EATS');
    assert.equal(normaliseMerchant('DIS-CHEM'), 'DIS CHEM');
  });
});

describe('tiers', () => {
  it('sends Uber Eats to eating out and a plain Uber trip to transport', async () => {
    const ctx = createContext();
    const eats = await categorise({ merchantName: 'UBER EATS', mcc: '5812', type: 'DEBIT' }, ctx);
    const trip = await categorise({ merchantName: 'UBER TRIP', mcc: '4121', type: 'DEBIT' }, ctx);
    assert.equal(eats.category, 'Eating out');
    assert.equal(eats.tier, 'rules');
    assert.equal(trip.category, 'Transport');
    assert.equal(trip.tier, 'rules');
    assert.equal(eats.modelledCostZar, 0);
  });

  it('remembers a merchant so the second swipe is cache and still free', async () => {
    const ctx = createContext();
    const first = await categorise({ merchantName: 'WOOLWORTHS SANDTON', mcc: '5411' }, ctx);
    const second = await categorise({ merchantName: 'Woolworths Sandton', mcc: '5411' }, ctx);
    assert.equal(first.tier, 'rules');
    assert.equal(second.tier, 'cache');
    assert.equal(second.category, 'Groceries');
    assert.equal(second.modelledCostZar, 0);
  });

  it('uses MCC for a generic descriptor and does not cache that descriptor', async () => {
    const probe = countingLlm();
    const ctx = createContext({ llm: probe.llm });
    const groceries = await categorise({ merchantName: 'POS PURCHASE', mcc: '5411' }, ctx);
    const fuel = await categorise({ merchantName: 'POS PURCHASE', mcc: '5541' }, ctx);
    assert.equal(groceries.tier, 'mcc');
    assert.equal(groceries.category, 'Groceries');
    assert.equal(fuel.category, 'Fuel');
    assert.equal(probe.calls.length, 0);
    assert.equal(ctx.cache.size, 0);
  });

  it('catches typos by nearest labelled merchant without calling the model', async () => {
    const probe = countingLlm();
    const ctx = createContext({ llm: probe.llm });
    const cases = [
      ['WOLWORTHS ROSEBANK', 'Groceries'],
      ['CHCKERS FOURWAYS', 'Groceries'],
      ['UBR TRIP JHB', 'Transport'],
      ['TAKEL0T.COM', 'Shopping'],
      ['CLIKS PHARMACY', 'Health'],
    ];
    for (const [merchantName, category] of cases) {
      const decision = await categorise({ merchantName, mcc: '' }, ctx);
      assert.equal(decision.tier, 'embedding', merchantName);
      assert.equal(decision.category, category, merchantName);
    }
    assert.equal(probe.calls.length, 0);
  });

  it('calls the model once per new merchant and caches the label', async () => {
    const probe = countingLlm();
    const ctx = createContext({ llm: probe.llm });
    const first = await categorise({ merchantName: 'THE WHIPPET COFFEE BAR', mcc: '' }, ctx);
    const second = await categorise({ merchantName: 'the whippet coffee bar', mcc: '' }, ctx);
    assert.equal(first.tier, 'llm');
    assert.equal(first.modelledCostZar, NAIVE_CALL_ZAR);
    assert.equal(second.tier, 'cache');
    assert.equal(second.modelledCostZar, 0);
    assert.equal(second.category, first.category);
    assert.deepEqual(probe.calls, ['THE WHIPPET COFFEE BAR']);
  });

  it('lets a correction overwrite the cache for the next swipe', async () => {
    const ctx = createContext();
    const first = await categorise({ merchantName: 'THE WHIPPET COFFEE BAR' }, ctx);
    assert.equal(first.category, 'Eating out');
    learn(ctx, 'The Whippet Coffee Bar', 'Shopping');
    const next = await categorise({ merchantName: 'THE WHIPPET COFFEE BAR' }, ctx);
    assert.equal(next.tier, 'cache');
    assert.equal(next.tierDetail, 'your correction');
    assert.equal(next.category, 'Shopping');
    assert.equal(next.modelledCostZar, 0);
  });

  it('does not spend a model call on a generic row with no MCC', async () => {
    const probe = countingLlm();
    const ctx = createContext({ llm: probe.llm });
    const decision = await categorise({ merchantName: 'POS PURCHASE', mcc: '' }, ctx);
    assert.equal(decision.tier, 'unresolved');
    assert.equal(decision.modelledCostZar, 0);
    assert.equal(probe.calls.length, 0);
  });
});

describe('eval set', () => {
  it('matches the labelled tier and category, with one known miss', async () => {
    const file = JSON.parse(fs.readFileSync(path.join(root, 'data/eval-set.json'), 'utf8'));
    const result = await runEval(file.cases);
    const surprise = result.rows.filter((row) => !row.knownMiss && (!row.categoryOk || !row.tierOk));
    assert.deepEqual(
      surprise.map((row) => `${row.id}: got ${row.tier}/${row.category}`),
      [],
    );
    const known = result.rows.filter((row) => row.knownMiss);
    assert.equal(known.length, 1);
    assert.equal(known[0].categoryOk, false);
    assert.equal(known[0].tier, 'rules');
    assert.equal(known[0].category, 'Fuel');
    assert.equal(result.correct, result.n - 1);
    assert.ok(result.accuracy >= 0.95);
  });
});

describe('sample statement', () => {
  it('keeps the modelled cost near a cent and only misses the quick shop', async () => {
    const csv = fs.readFileSync(path.join(root, 'data/transactions.csv'), 'utf8');
    const gold = JSON.parse(fs.readFileSync(path.join(root, 'data/gold.json'), 'utf8'));
    const transactions = parseCsv(csv).map((record) => ({
      uuid: record.uuid,
      merchantName: record.merchantName,
      description: record.description,
      mcc: record.mcc,
      type: record.type,
      transactionDate: record.transactionDate,
      postedOrder: Number(record.postedOrder),
    }));
    const labelled = await categoriseStatement(transactions, createContext());
    const byUuid = new Map(gold.rows.map((row) => [row.uuid, row]));
    const surprises = [];
    for (const item of labelled) {
      const expected = byUuid.get(item.tx.uuid);
      assert.ok(expected, item.tx.uuid);
      if (item.decision.category !== expected.expectedCategory && !expected.knownMiss) {
        surprises.push(`${expected.merchantName} → ${item.decision.tier}/${item.decision.category}`);
      }
      if (expected.knownMiss) {
        assert.equal(item.decision.category, 'Fuel');
        assert.ok(item.decision.tier === 'rules' || item.decision.tier === 'cache');
      }
    }
    assert.deepEqual(surprises, []);

    const costs = summariseCosts(labelled.map((item) => item.decision));
    assert.equal(costs.transactions, 300);
    assert.equal(costs.llmCalls, 2);
    assert.equal(costs.pipelineTotalZar, 4);
    assert.equal(costs.naiveTotalZar, 600);
    assert.ok(Math.abs(costs.pipelinePerTxnZar - 4 / 300) < 1e-9);
    assert.equal(costs.byTier.mcc, 12);
    assert.equal(costs.byTier.embedding, 12);
    assert.equal(costs.byTier.llm, 2);
    assert.equal(costs.byTier.unresolved, undefined);

    const paid = labelled.filter((item) => item.decision.tier === 'llm').map((item) => item.tx.merchantName);
    assert.deepEqual(paid.sort(), ['4TH AVENUE BOOKS', 'THE WHIPPET COFFEE BAR']);
  });
});
