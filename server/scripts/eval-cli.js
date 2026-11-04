import fs from 'node:fs';
import path from 'node:path';
import { runEval } from '../src/eval.js';
import { root } from '../src/paths.js';

const file = JSON.parse(fs.readFileSync(path.join(root, 'data/eval-set.json'), 'utf8'));
const result = await runEval(file.cases);
const percent = (value) => `${(value * 100).toFixed(1)}%`;

const lines = [
  `| Tier | Rows | Correct | Accuracy |`,
  `| --- | ---: | ---: | ---: |`,
];
for (const [tier, bucket] of Object.entries(result.byTier)) {
  lines.push(`| ${tier} | ${bucket.n} | ${bucket.correct} | ${percent(bucket.accuracy)} |`);
}
lines.push(`| **Overall** | **${result.n}** | **${result.correct}** | **${percent(result.accuracy)}** |`);

const payload = {
  n: result.n,
  correct: result.correct,
  accuracy: Number(result.accuracy.toFixed(4)),
  tierAgreement: Number(result.tierAgreement.toFixed(4)),
  byTier: result.byTier,
  costs: result.costs,
  misses: result.misses.map((row) => ({
    merchantName: row.merchantName,
    expectedCategory: row.expectedCategory,
    category: row.category,
    tier: row.tier,
    note: row.note,
  })),
  markdown: lines.join('\n'),
};

const out = path.join(root, 'docs/eval-results.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(payload, null, 2)}\n`);
console.log(lines.join('\n'));
console.log(`\nTier agreement ${percent(result.tierAgreement)}`);
if (payload.misses.length) {
  console.log('Misses:');
  for (const miss of payload.misses) {
    console.log(`- ${miss.merchantName}: expected ${miss.expectedCategory}, got ${miss.category} (${miss.tier})`);
  }
}
