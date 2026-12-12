import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { runEval } from './eval.js';
import { parseCsv, rowToTransaction } from './csv.js';
import { correctCategory, importTransactions, listTransactions, migrate, pool, reloadSample, seedIfEmpty, summary, waitForDb } from './db.js';
import { root } from './paths.js';
import { corsFromEnv, requireAdmin } from './auth.js';

function loadEnv() {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (process.env[key] == null || process.env[key] === '') process.env[key] = value;
  }
}

loadEnv();

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(corsFromEnv);

app.get('/api/health', async (_req, res, next) => {
  try {
    await pool.query('select 1');
    const { rows } = await pool.query('select count(*)::int as n from transactions');
    res.json({
      ok: true,
      transactions: rows[0].n,
      llm: Boolean(process.env.OPENAI_API_KEY?.trim()),
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/summary', async (_req, res, next) => {
  try {
    res.json(await summary());
  } catch (error) {
    next(error);
  }
});

app.get('/api/transactions', async (_req, res, next) => {
  try {
    res.json({ transactions: await listTransactions() });
  } catch (error) {
    next(error);
  }
});

app.patch('/api/transactions/:uuid/category', requireAdmin, async (req, res, next) => {
  try {
    res.json(await correctCategory(req.params.uuid, req.body?.category));
  } catch (error) {
    next(error);
  }
});

app.post('/api/import', requireAdmin, async (req, res, next) => {
  try {
    const csv = req.body?.csv;
    if (typeof csv !== 'string' || csv.trim() === '') {
      throw Object.assign(new Error('Send the CSV text as { "csv": "..." }.'), { status: 400 });
    }
    const rows = parseCsv(csv).map(rowToTransaction);
    res.json(await importTransactions(rows, { replace: false }));
  } catch (error) {
    next(error);
  }
});

app.post('/api/reset', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await reloadSample());
  } catch (error) {
    next(error);
  }
});

app.get('/api/eval', async (_req, res, next) => {
  try {
    const file = JSON.parse(fs.readFileSync(path.join(root, 'data/eval-set.json'), 'utf8'));
    const result = await runEval(file.cases);
    res.json({
      n: result.n,
      correct: result.correct,
      accuracy: result.accuracy,
      tierAgreement: result.tierAgreement,
      byTier: result.byTier,
      costs: result.costs,
      misses: result.misses.map((row) => ({
        id: row.id,
        merchantName: row.merchantName,
        expectedCategory: row.expectedCategory,
        category: row.category,
        tier: row.tier,
        note: row.note,
      })),
      rows: result.rows.map((row) => ({
        id: row.id,
        merchantName: row.merchantName,
        expectedCategory: row.expectedCategory,
        expectedTier: row.expectedTier,
        category: row.category,
        tier: row.tier,
        categoryOk: row.categoryOk,
        knownMiss: row.knownMiss,
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: error.message || 'Server error' });
});

const port = Number(process.env.PORT || 4317);
// Loopback by default. The Compose file sets HOST=0.0.0.0 inside the container only.
const host = process.env.HOST || '127.0.0.1';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
if (!process.env.ADMIN_TOKEN) {
  console.warn('ADMIN_TOKEN is not set: import, reset and recategorise are disabled.');
}

waitForDb()
  .then(migrate)
  .then(seedIfEmpty)
  .then((seed) => {
    app.listen(port, host, () => {
      const loaded = seed.seeded ? `loaded ${seed.inserted} sample transactions` : `${seed.count} transactions already in the ledger`;
      console.log(`cent api on :${port} — ${loaded}`);
    });
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
