import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { CATEGORIES, isCategory, NON_SPEND, STATEMENT } from './categories.js';
import { parseCsv, rowToTransaction } from './csv.js';
import { normaliseMerchant, isGenericMerchant } from './normalise.js';
import { root } from './paths.js';
import { categoriseStatement, createContext } from './pipeline.js';
import { modernCallZar, NAIVE_CALL_ZAR, roundZar } from './pricing.js';
import { makeLlm } from './llm.js';
import { EXEMPLARS } from './exemplars.js';
import { RULES } from './rules.js';
import { EMBED_THRESHOLD } from './pipeline.js';

pg.types.setTypeParser(1082, (value) => value);
pg.types.setTypeParser(1700, (value) => (value == null ? null : Number(value)));

// Created on first use so DATABASE_URL can come from the .env file that index.js loads after imports run.
let sharedPool;
export const pool = new Proxy({}, {
  get(_target, prop) {
    sharedPool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL });
    const value = sharedPool[prop];
    return typeof value === 'function' ? value.bind(sharedPool) : value;
  },
});

export async function waitForDb(attempts = 30) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await pool.query('select 1');
      return;
    } catch (error) {
      last = error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw last;
}

export async function migrate() {
  const dir = path.join(root, 'db/migrations');
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await pool.query(sql);
  }
}

function loadSampleRows() {
  const csv = fs.readFileSync(path.join(root, 'data/transactions.csv'), 'utf8');
  return parseCsv(csv).map(rowToTransaction);
}

export async function importTransactions(rows, { replace = false } = {}) {
  if (rows.length > 5000) {
    throw Object.assign(new Error('Import is capped at 5000 rows.'), { status: 400 });
  }
  const client = await pool.connect();
  try {
    await client.query('begin');
    if (replace) {
      await client.query('truncate table transactions, merchant_cache, llm_calls restart identity');
    }

    const existing = replace
      ? new Set()
      : new Set((await client.query('select uuid from transactions')).rows.map((row) => row.uuid));
    const fresh = [];
    let skipped = 0;
    for (const row of rows) {
      if (existing.has(row.uuid)) {
        skipped += 1;
        continue;
      }
      existing.add(row.uuid);
      fresh.push(row);
    }

    const cacheResult = await client.query('select normalised_name, display_name, category, source, confidence from merchant_cache');
    const ctx = createContext({ llm: makeLlm() });
    for (const hit of cacheResult.rows) {
      ctx.cache.set(hit.normalised_name, {
        category: hit.category,
        source: hit.source,
        display: hit.display_name,
        confidence: Number(hit.confidence),
      });
    }

    const labelled = await categoriseStatement(fresh, ctx);
    for (const { tx, decision } of labelled) {
      const normalised = normaliseMerchant(tx.merchantName || tx.description);
      await client.query(
        `insert into transactions (
          uuid, account_id, type, transaction_type, status, description, merchant_name,
          normalised_merchant, mcc, card_number, posted_order, posting_date, value_date,
          action_date, transaction_date, amount, running_balance, currency, category, tier,
          tier_detail, confidence, modelled_cost_zar, actual_cost_zar
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24
        )`,
        [
          tx.uuid,
          tx.accountId,
          tx.type,
          tx.transactionType,
          tx.status,
          tx.description,
          tx.merchantName,
          normalised,
          tx.mcc || null,
          tx.cardNumber,
          tx.postedOrder,
          tx.postingDate,
          tx.valueDate,
          tx.actionDate,
          tx.transactionDate,
          tx.amount,
          tx.runningBalance,
          tx.currency,
          decision.category,
          decision.tier,
          decision.tierDetail,
          decision.confidence,
          decision.modelledCostZar,
          decision.actualCostZar,
        ],
      );
      if (decision.tier === 'llm') {
        await client.query(
          `insert into llm_calls (
            normalised_merchant, category, provider, modelled_cost_zar, actual_cost_zar, prompt_tokens, completion_tokens
          ) values ($1,$2,$3,$4,$5,$6,$7)`,
          [
            normalised,
            decision.category,
            decision.provider || 'offline',
            decision.modelledCostZar,
            decision.actualCostZar,
            decision.promptTokens,
            decision.completionTokens,
          ],
        );
      }
    }

    for (const [name, hit] of ctx.cache) {
      if (isGenericMerchant(name)) continue;
      await client.query(
        `insert into merchant_cache (normalised_name, display_name, category, source, confidence)
         values ($1,$2,$3,$4,$5)
         on conflict (normalised_name) do update set
           display_name = excluded.display_name,
           category = excluded.category,
           source = excluded.source,
           confidence = excluded.confidence,
           updated_at = now()`,
        [name, hit.display || name, hit.category, hit.source === 'llm' ? 'llm' : hit.source, hit.confidence ?? 0],
      );
    }

    await client.query('commit');
    const llmCalls = labelled.filter((item) => item.decision.tier === 'llm').length;
    return { inserted: labelled.length, skipped, llmCalls };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export async function seedIfEmpty() {
  const { rows } = await pool.query('select count(*)::int as n from transactions');
  if (rows[0].n > 0) return { seeded: false, count: rows[0].n };
  const result = await importTransactions(loadSampleRows(), { replace: true });
  return { seeded: true, ...result };
}

export async function reloadSample() {
  return importTransactions(loadSampleRows(), { replace: true });
}

export async function listTransactions() {
  const { rows } = await pool.query(
    `select
      uuid,
      account_id as "accountId",
      type,
      transaction_type as "transactionType",
      status,
      description,
      merchant_name as "merchantName",
      mcc,
      card_number as "cardNumber",
      transaction_date as "transactionDate",
      amount,
      running_balance as "runningBalance",
      currency,
      category,
      tier,
      tier_detail as "tierDetail",
      confidence,
      modelled_cost_zar as "modelledCostZar",
      actual_cost_zar as "actualCostZar",
      corrected
    from transactions
    order by transaction_date desc, posted_order desc`,
  );
  return rows;
}

export async function correctCategory(uuid, category) {
  if (!isCategory(category)) {
    throw Object.assign(new Error('Unknown category.'), { status: 400 });
  }
  const client = await pool.connect();
  try {
    await client.query('begin');
    const found = await client.query('select * from transactions where uuid = $1', [uuid]);
    const tx = found.rows[0];
    if (!tx) throw Object.assign(new Error('Transaction not found.'), { status: 404 });

    await client.query('update transactions set category = $1, corrected = true where uuid = $2', [category, uuid]);

    let updatedSiblings = 0;
    let cached = false;
    if (!isGenericMerchant(tx.normalised_merchant)) {
      await client.query(
        `insert into merchant_cache (normalised_name, display_name, category, source, confidence)
         values ($1,$2,$3,'user',1)
         on conflict (normalised_name) do update set
           category = excluded.category,
           source = 'user',
           display_name = excluded.display_name,
           confidence = 1,
           updated_at = now()`,
        [tx.normalised_merchant, tx.merchant_name, category],
      );
      const siblings = await client.query(
        `update transactions
         set category = $1
         where normalised_merchant = $2 and uuid <> $3 and corrected = false`,
        [category, tx.normalised_merchant, uuid],
      );
      updatedSiblings = siblings.rowCount;
      cached = true;
    }
    await client.query('commit');
    return {
      uuid,
      category,
      merchantName: tx.merchant_name,
      updatedSiblings,
      cached,
    };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export async function summary() {
  const [totals, tiers, categories, monthly, merchants, span, income] = await Promise.all([
    pool.query(
      `select
        count(*)::int as transactions,
        coalesce(sum(modelled_cost_zar), 0)::float8 as pipeline,
        coalesce(sum(actual_cost_zar), 0)::float8 as actual,
        count(*) filter (where tier = 'llm')::int as llm_calls
      from transactions`,
    ),
    pool.query('select tier, count(*)::int as n from transactions group by tier'),
    pool.query(
      `select category, count(*)::int as count, coalesce(sum(amount), 0)::float8 as total
       from transactions
       where type = 'DEBIT' and category is not null and category <> all ($1::text[])
       group by category
       order by total desc`,
      [[...NON_SPEND]],
    ),
    pool.query(
      `select to_char(transaction_date, 'YYYY-MM') as month,
        coalesce(sum(amount) filter (where type = 'DEBIT' and coalesce(category, '') <> 'Transfers'), 0)::float8 as spend,
        coalesce(sum(amount) filter (where type = 'CREDIT'), 0)::float8 as income
      from transactions
      group by 1
      order by 1`,
    ),
    pool.query(
      `select merchant_name as merchant, category, count(*)::int as count, sum(amount)::float8 as total
       from transactions
       where type = 'DEBIT' and coalesce(category, '') <> 'Transfers'
       group by merchant_name, category
       order by total desc
       limit 6`,
    ),
    pool.query('select min(transaction_date) as from, max(transaction_date) as to from transactions'),
    pool.query(
      `select
        coalesce(sum(amount) filter (where type = 'CREDIT'), 0)::float8 as income,
        coalesce(sum(amount) filter (where category = 'Transfers'), 0)::float8 as transfers
      from transactions`,
    ),
  ]);

  const headline = totals.rows[0];
  const n = headline.transactions;
  const byTier = {};
  for (const row of tiers.rows) byTier[row.tier] = row.n;
  const call = modernCallZar();

  return {
    account: {
      ...STATEMENT,
      from: span.rows[0]?.from ?? null,
      to: span.rows[0]?.to ?? null,
    },
    categories: CATEGORIES,
    costs: {
      transactions: n,
      naiveCallZar: NAIVE_CALL_ZAR,
      naiveTotalZar: roundZar(n * NAIVE_CALL_ZAR, 2),
      naivePerTxnZar: NAIVE_CALL_ZAR,
      pipelineTotalZar: roundZar(headline.pipeline, 2),
      pipelinePerTxnZar: n ? headline.pipeline / n : 0,
      actualApiSpendZar: roundZar(headline.actual, 4),
      llmCalls: headline.llm_calls,
      byTier,
      modernCallZar: call,
      modernNaiveTotalZar: roundZar(n * call, 4),
      modernPipelineTotalZar: roundZar(headline.llm_calls * call, 4),
      llmConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    },
    spendByCategory: categories.rows,
    monthly: monthly.rows,
    topMerchants: merchants.rows,
    also: income.rows[0],
    meta: {
      threshold: EMBED_THRESHOLD,
      exemplars: EXEMPLARS.length,
      rules: RULES.length,
      reference: 'OfferZen, 11 October 2022: about R2 a transaction, then about a cent.',
    },
  };
}
