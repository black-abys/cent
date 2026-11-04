// Writes the importable n8n workflow. Run with `node n8n/build-workflow.js`.
// The exported JSON is what you import. This file is the readable source.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const normaliseCode = `// Fold the narrative the same way the Node service does, then apply the free tiers.
// Embeddings stay in the Node service; this workflow is cache + rules + MCC + one LLM call.
const body = $json.body ?? $json;

function normalise(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/['’\`]/g, '')
    .replace(/([A-Z])0(?=[A-Z])/g, '$1O')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();
}

function has(name, word) {
  return (' ' + name + ' ').includes(' ' + word + ' ');
}

const rules = [
  [['UBER EATS', 'UBEREATS'], 'Eating out'],
  [['MR PRICE', 'MRPRICE'], 'Shopping'],
  [['MR D', 'MRD'], 'Eating out'],
  [['WOOLWORTHS', 'WOOLWORTH'], 'Groceries'],
  [['CHECKERS'], 'Groceries'],
  [['PICK N PAY'], 'Groceries'],
  [['SPAR'], 'Groceries'],
  [['FOOD LOVERS'], 'Groceries'],
  [['NANDOS'], 'Eating out'],
  [['KAUAI'], 'Eating out'],
  [['VIDA'], 'Eating out'],
  [['MCDONALDS'], 'Eating out'],
  [['KFC'], 'Eating out'],
  [['SPUR'], 'Eating out'],
  [['OCEAN BASKET'], 'Eating out'],
  [['UBER'], 'Transport'],
  [['BOLT'], 'Transport'],
  [['GAUTRAIN'], 'Transport'],
  [['ENGEN'], 'Fuel'],
  [['SHELL'], 'Fuel'],
  [['SASOL'], 'Fuel'],
  [['BP'], 'Fuel'],
  [['CITY POWER'], 'Utilities'],
  [['ESKOM'], 'Utilities'],
  [['CITY OF JOHANNESBURG'], 'Utilities'],
  [['RAND WATER'], 'Utilities'],
  [['VODACOM'], 'Telecoms'],
  [['MTN'], 'Telecoms'],
  [['TELKOM'], 'Telecoms'],
  [['RAIN'], 'Telecoms'],
  [['NETFLIX'], 'Entertainment'],
  [['SHOWMAX'], 'Entertainment'],
  [['SPOTIFY'], 'Entertainment'],
  [['STER KINEKOR'], 'Entertainment'],
  [['TAKEALOT'], 'Shopping'],
  [['SUPERBALIST'], 'Shopping'],
  [['COTTON ON'], 'Shopping'],
  [['INCREDIBLE CONNECTION'], 'Shopping'],
  [['DIS CHEM', 'DISCHEM'], 'Health'],
  [['CLICKS'], 'Health'],
  [['LANCET'], 'Health'],
  [['TRAFALGAR'], 'Rent'],
  [['SALARY', 'PAYROLL'], 'Income'],
  [['CAPITEC'], 'Transfers'],
];

const mcc = {
  '5411': 'Groceries', '5499': 'Groceries', '5812': 'Eating out', '5814': 'Eating out',
  '4121': 'Transport', '4111': 'Transport', '5541': 'Fuel', '5542': 'Fuel',
  '4900': 'Utilities', '4814': 'Telecoms', '4899': 'Entertainment', '5815': 'Entertainment',
  '7832': 'Entertainment', '5311': 'Shopping', '5651': 'Shopping', '5732': 'Shopping',
  '5912': 'Health', '8011': 'Health', '6513': 'Rent', '6012': 'Transfers',
};

const merchantName = body.merchantName || body.description || '';
const normalisedName = normalise(merchantName);
let category = null;
let tier = null;
for (const [words, label] of rules) {
  if (words.some((word) => has(normalisedName, word))) {
    category = label;
    tier = 'rules';
    break;
  }
}
const code = body.mcc ? String(body.mcc).padStart(4, '0') : '';
if (!category && mcc[code]) {
  category = mcc[code];
  tier = 'mcc';
}

const labels = ['Groceries','Eating out','Transport','Fuel','Utilities','Telecoms','Entertainment','Shopping','Health','Rent','Income','Transfers','Uncategorised'];
const llmPrompt = [
  'Labels: ' + labels.join(', '),
  'Merchant: ' + merchantName,
  'MCC: ' + (body.mcc || 'unknown'),
  'Type: ' + (body.type || 'DEBIT'),
  'Reply with one label.',
].join('\\n');

return [{
  json: {
    ...body,
    merchantName,
    normalisedName,
    category,
    tier,
    needsLlm: !category,
    modelledCostZar: 0,
    llmPrompt,
    labels,
  },
}];
`;

const applyCacheCode = `const prior = $('Normalise and local tiers').item.json;
let row = null;
if (Array.isArray($json)) row = $json[0] || null;
else if ($json && $json.category) row = $json;

if (row && row.category) {
  return [{
    json: {
      ...prior,
      category: row.category,
      tier: 'cache',
      needsLlm: false,
      modelledCostZar: 0,
    },
  }];
}
return [{ json: prior }];
`;

const finalRecordCode = `const item = $json;
return [{
  json: {
    ...item,
    writeCache: item.tier !== 'cache' && Boolean(item.category),
    modelledCostZar: item.tier === 'llm' ? 2 : Number(item.modelledCostZar || 0),
  },
}];
`;

const readLabelCode = `const prior = $('Apply cache').item.json;
const content = ($json.choices?.[0]?.message?.content || '').trim();
const category = (prior.labels || []).find((label) => label.toLowerCase() === content.toLowerCase()) || 'Uncategorised';
return [{
  json: {
    ...prior,
    category,
    tier: 'llm',
    needsLlm: false,
    modelledCostZar: 2,
    provider: 'openai',
    promptTokens: $json.usage?.prompt_tokens ?? null,
    completionTokens: $json.usage?.completion_tokens ?? null,
  },
}];
`;

function node(id, name, type, typeVersion, position, parameters, extra = {}) {
  return { parameters, id, name, type, typeVersion, position, ...extra };
}

const workflow = {
  name: 'Cent — categorise one transaction',
  nodes: [
    node(
      'a1b2c3d4-0001-4000-8000-000000000001',
      'Incoming transaction',
      'n8n-nodes-base.webhook',
      2,
      [240, 300],
      {
        httpMethod: 'POST',
        path: 'cent-categorise',
        responseMode: 'responseNode',
        options: {},
      },
      { webhookId: 'cent-categorise' },
    ),
    node(
      'a1b2c3d4-0002-4000-8000-000000000002',
      'Normalise and local tiers',
      'n8n-nodes-base.code',
      2,
      [480, 300],
      { language: 'javaScript', jsCode: normaliseCode },
    ),
    node(
      'a1b2c3d4-0003-4000-8000-000000000003',
      'Lookup merchant cache',
      'n8n-nodes-base.httpRequest',
      4.2,
      [720, 300],
      {
        method: 'GET',
        url: "={{ $vars.SUPABASE_URL + '/rest/v1/merchant_cache?normalised_name=eq.' + encodeURIComponent($json.normalisedName) + '&select=category,normalised_name' }}",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'apikey', value: '={{ $vars.SUPABASE_SERVICE_ROLE }}' },
            { name: 'Authorization', value: "={{ 'Bearer ' + $vars.SUPABASE_SERVICE_ROLE }}" },
            { name: 'Accept', value: 'application/json' },
          ],
        },
        options: {},
      },
      { alwaysOutputData: true },
    ),
    node(
      'a1b2c3d4-0004-4000-8000-000000000004',
      'Apply cache',
      'n8n-nodes-base.code',
      2,
      [960, 300],
      { language: 'javaScript', jsCode: applyCacheCode },
    ),
    node(
      'a1b2c3d4-0005-4000-8000-000000000005',
      'Needs a model?',
      'n8n-nodes-base.if',
      2.2,
      [1200, 300],
      {
        conditions: {
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
          conditions: [
            {
              id: 'needs-llm',
              leftValue: '={{ $json.needsLlm }}',
              rightValue: true,
              operator: { type: 'boolean', operation: 'true' },
            },
          ],
          combinator: 'and',
        },
        options: {},
      },
    ),
    node(
      'a1b2c3d4-0006-4000-8000-000000000006',
      'Ask the model',
      'n8n-nodes-base.httpRequest',
      4.2,
      [1440, 120],
      {
        method: 'POST',
        url: 'https://api.openai.com/v1/chat/completions',
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'Authorization', value: "={{ 'Bearer ' + $vars.OPENAI_API_KEY }}" },
            { name: 'Content-Type', value: 'application/json' },
          ],
        },
        sendBody: true,
        specifyBody: 'json',
        jsonBody:
          "={{ JSON.stringify({ model: 'gpt-4o-mini', temperature: 0, max_tokens: 16, messages: [{ role: 'system', content: 'Reply with exactly one category label and nothing else.' }, { role: 'user', content: $json.llmPrompt }] }) }}",
        options: {},
      },
    ),
    node(
      'a1b2c3d4-0007-4000-8000-000000000007',
      'Read the label',
      'n8n-nodes-base.code',
      2,
      [1680, 120],
      { language: 'javaScript', jsCode: readLabelCode },
    ),
    node(
      'a1b2c3d4-0008-4000-8000-000000000008',
      'Final record',
      'n8n-nodes-base.code',
      2,
      [1680, 460],
      { language: 'javaScript', jsCode: finalRecordCode },
    ),
    node(
      'a1b2c3d4-0013-4000-8000-000000000013',
      'Write the cache?',
      'n8n-nodes-base.if',
      2.2,
      [1920, 300],
      {
        conditions: {
          options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
          conditions: [
            {
              id: 'write-cache',
              leftValue: '={{ $json.writeCache }}',
              rightValue: true,
              operator: { type: 'boolean', operation: 'true' },
            },
          ],
          combinator: 'and',
        },
        options: {},
      },
    ),
    node(
      'a1b2c3d4-0009-4000-8000-000000000009',
      'Remember merchant',
      'n8n-nodes-base.httpRequest',
      4.2,
      [1680, 320],
      {
        method: 'POST',
        url: "={{ $vars.SUPABASE_URL + '/rest/v1/merchant_cache?on_conflict=normalised_name' }}",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'apikey', value: '={{ $vars.SUPABASE_SERVICE_ROLE }}' },
            { name: 'Authorization', value: "={{ 'Bearer ' + $vars.SUPABASE_SERVICE_ROLE }}" },
            { name: 'Content-Type', value: 'application/json' },
            { name: 'Prefer', value: 'resolution=merge-duplicates,return=minimal' },
          ],
        },
        sendBody: true,
        specifyBody: 'json',
        jsonBody:
          "={{ JSON.stringify({ normalised_name: $('Final record').item.json.normalisedName, display_name: $('Final record').item.json.merchantName, category: $('Final record').item.json.category, source: $('Final record').item.json.tier === 'llm' ? 'llm' : $('Final record').item.json.tier, confidence: $('Final record').item.json.tier === 'llm' ? 0.7 : 0.95 }) }}",
        options: {},
      },
    ),
    node(
      'a1b2c3d4-0010-4000-8000-000000000010',
      'Insert transaction',
      'n8n-nodes-base.httpRequest',
      4.2,
      [1960, 300],
      {
        method: 'POST',
        url: "={{ $vars.SUPABASE_URL + '/rest/v1/transactions?on_conflict=uuid' }}",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: 'apikey', value: '={{ $vars.SUPABASE_SERVICE_ROLE }}' },
            { name: 'Authorization', value: "={{ 'Bearer ' + $vars.SUPABASE_SERVICE_ROLE }}" },
            { name: 'Content-Type', value: 'application/json' },
            { name: 'Prefer', value: 'resolution=merge-duplicates,return=representation' },
          ],
        },
        sendBody: true,
        specifyBody: 'json',
        jsonBody:
          "={{ JSON.stringify({ uuid: $('Final record').item.json.uuid, account_id: $('Final record').item.json.accountId || '1001284761', type: $('Final record').item.json.type || 'DEBIT', transaction_type: $('Final record').item.json.transactionType || 'CardPurchases', status: $('Final record').item.json.status || 'POSTED', description: $('Final record').item.json.description || $('Final record').item.json.merchantName, merchant_name: $('Final record').item.json.merchantName, normalised_merchant: $('Final record').item.json.normalisedName, mcc: $('Final record').item.json.mcc || null, card_number: $('Final record').item.json.cardNumber || null, transaction_date: $('Final record').item.json.transactionDate, posting_date: $('Final record').item.json.postingDate || $('Final record').item.json.transactionDate, value_date: $('Final record').item.json.valueDate || $('Final record').item.json.transactionDate, action_date: $('Final record').item.json.actionDate || $('Final record').item.json.transactionDate, amount: Number($('Final record').item.json.amount), currency: $('Final record').item.json.currency || 'ZAR', category: $('Final record').item.json.category, tier: $('Final record').item.json.tier, tier_detail: $('Final record').item.json.tier, modelled_cost_zar: Number($('Final record').item.json.modelledCostZar || 0), actual_cost_zar: 0 }) }}",
        options: {},
      },
    ),
    node(
      'a1b2c3d4-0011-4000-8000-000000000011',
      'Reply',
      'n8n-nodes-base.respondToWebhook',
      1.1,
      [2200, 300],
      {
        respondWith: 'json',
        responseBody:
          "={{ JSON.stringify({ category: $('Final record').item.json.category, tier: $('Final record').item.json.tier, modelledCostZar: $('Final record').item.json.modelledCostZar, normalisedName: $('Final record').item.json.normalisedName, uuid: $('Final record').item.json.uuid }) }}",
        options: {},
      },
    ),
    node(
      'a1b2c3d4-0012-4000-8000-000000000012',
      'Note',
      'n8n-nodes-base.stickyNote',
      1,
      [240, 40],
      {
        content:
          '## Cent\\n\\nOne transaction in. Cache hit is free. Otherwise rules and MCC run in the code node. Only a genuine miss calls gpt-4o-mini, and the label is written to merchant_cache so the next swipe of that merchant is free.\\n\\nModelled cost is R2 on the LLM branch — the October 2022 OfferZen figure — and R0 otherwise.\\n\\nVariables: SUPABASE_URL, SUPABASE_SERVICE_ROLE, OPENAI_API_KEY.\\nUse the service role. Do not put it in the browser.\\n\\nThe embedding tier lives in the Node service, not here.',
        width: 520,
        height: 220,
      },
    ),
  ],
  connections: {
    'Incoming transaction': {
      main: [[{ node: 'Normalise and local tiers', type: 'main', index: 0 }]],
    },
    'Normalise and local tiers': {
      main: [[{ node: 'Lookup merchant cache', type: 'main', index: 0 }]],
    },
    'Lookup merchant cache': {
      main: [[{ node: 'Apply cache', type: 'main', index: 0 }]],
    },
    'Apply cache': {
      main: [[{ node: 'Needs a model?', type: 'main', index: 0 }]],
    },
    'Needs a model?': {
      main: [
        [{ node: 'Ask the model', type: 'main', index: 0 }],
        [{ node: 'Final record', type: 'main', index: 0 }],
      ],
    },
    'Ask the model': {
      main: [[{ node: 'Read the label', type: 'main', index: 0 }]],
    },
    'Read the label': {
      main: [[{ node: 'Final record', type: 'main', index: 0 }]],
    },
    'Final record': {
      main: [[{ node: 'Write the cache?', type: 'main', index: 0 }]],
    },
    'Write the cache?': {
      main: [
        [{ node: 'Remember merchant', type: 'main', index: 0 }],
        [{ node: 'Insert transaction', type: 'main', index: 0 }],
      ],
    },
    'Remember merchant': {
      main: [[{ node: 'Insert transaction', type: 'main', index: 0 }]],
    },
    'Insert transaction': {
      main: [[{ node: 'Reply', type: 'main', index: 0 }]],
    },
  },
  pinData: {},
  active: false,
  settings: { executionOrder: 'v1' },
  meta: { templateCredsSetupCompleted: false },
  tags: [],
};

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'categorise-transaction.workflow.json');
fs.writeFileSync(out, `${JSON.stringify(workflow, null, 2)}\n`);
console.log(`Wrote ${out}`);
