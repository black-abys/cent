// Synthetic Investec-shaped statement for one fictional Johannesburg cardholder.
// Seed is the publication date of the OfferZen post this project is based on,
// so the CSV does not drift between machines. No real person's spending.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SEED = 20221011;
const ACCOUNT = '1001284761';
const CARD = '402167******4821';
const MONTHS = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'];
const GAUTRAIN_FARES = [28, 34, 46, 52, 64];

const catalogue = [
  { merchant: 'TRAFALGAR SANDTON LEASE', mcc: '6513', category: 'Rent', monthly: true, day: 1, amount: 8750, channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'ACME DIGITAL PAYROLL', mcc: '', category: 'Income', monthly: true, day: 25, amount: 24750, channel: 'eft', type: 'CREDIT', transactionType: 'CreditTransfer' },
  { merchant: 'NETFLIX.COM', mcc: '4899', category: 'Entertainment', monthly: true, day: 3, amount: 199, channel: 'card' },
  { merchant: 'SHOWMAX', mcc: '4899', category: 'Entertainment', monthly: true, day: 4, amount: 99, channel: 'card' },
  { merchant: 'SPOTIFY', mcc: '5815', category: 'Entertainment', monthly: true, day: 5, amount: 69.99, channel: 'card' },
  { merchant: 'VODACOM CONTRACT', mcc: '4814', category: 'Telecoms', monthly: true, day: 7, amount: 499, channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'MTN CONTRACT', mcc: '4814', category: 'Telecoms', monthly: true, day: 9, amount: 389, channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'TELKOM LTE', mcc: '4814', category: 'Telecoms', monthly: true, day: 11, amount: 529, channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'RAIN 5G', mcc: '4814', category: 'Telecoms', monthly: true, day: 12, amount: 695, channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'CITY POWER PREPAID', mcc: '4900', category: 'Utilities', monthly: true, day: 16, amount: [200, 800], channel: 'eft', transactionType: 'DebitOrders' },

  { merchant: 'WOOLWORTHS SANDTON', mcc: '5411', category: 'Groceries', count: 8, amount: [180, 920] },
  { merchant: 'WOOLWORTHS FOOD HYDE PARK', mcc: '5411', category: 'Groceries', count: 8, amount: [90, 240] },
  { merchant: 'CHECKERS HYPER FOURWAYS', mcc: '5411', category: 'Groceries', count: 8, amount: [220, 1100] },
  { merchant: 'CHECKERS SIXTY60', mcc: '5411', category: 'Groceries', count: 4, amount: [160, 480] },
  { merchant: 'PICK N PAY ROSEBANK', mcc: '5411', category: 'Groceries', count: 8, amount: [200, 980] },
  { merchant: 'SPAR NORWOOD', mcc: '5411', category: 'Groceries', count: 7, amount: [80, 360] },
  { merchant: 'FOOD LOVERS MARKET PARKHURST', mcc: '5411', category: 'Groceries', count: 5, amount: [140, 520] },

  { merchant: 'NANDOS ROSEBANK', mcc: '5812', category: 'Eating out', count: 5, amount: [90, 280] },
  { merchant: 'KAUAI SANDTON CITY', mcc: '5814', category: 'Eating out', count: 4, amount: [70, 160] },
  { merchant: 'VIDA E CAFFE', mcc: '5814', category: 'Eating out', count: 6, amount: [35, 90] },
  { merchant: 'MCDONALDS KILLARNEY', mcc: '5814', category: 'Eating out', count: 3, amount: [45, 120] },
  { merchant: 'KFC BRIXTON', mcc: '5814', category: 'Eating out', count: 3, amount: [40, 110] },
  { merchant: 'SPUR FOURWAYS', mcc: '5812', category: 'Eating out', count: 3, amount: [180, 420] },
  { merchant: 'OCEAN BASKET MELVILLE', mcc: '5812', category: 'Eating out', count: 2, amount: [220, 480] },
  { merchant: 'UBER EATS', mcc: '5812', category: 'Eating out', count: 6, amount: [80, 260] },
  { merchant: 'MR D FOOD', mcc: '5812', category: 'Eating out', count: 6, amount: [90, 240] },

  { merchant: 'UBER TRIP', mcc: '4121', category: 'Transport', count: 8, amount: [42, 175] },
  { merchant: 'BOLT', mcc: '4121', category: 'Transport', count: 10, amount: [38, 150] },
  { merchant: 'GAUTRAIN PARK STATION', mcc: '4111', category: 'Transport', count: 8, amount: 'gautrain' },
  { merchant: 'GAUTRAIN BUS SANDTON', mcc: '4111', category: 'Transport', count: 4, amount: [18, 28] },

  { merchant: 'ENGEN SANDTON', mcc: '5541', category: 'Fuel', count: 4, amount: [450, 1100] },
  // MCC says groceries (the shop, not the pumps). The merchant rule still says fuel.
  // That miss is deliberate: one correction should fix the merchant for good.
  { merchant: 'ENGEN QUICK SHOP SANDTON', mcc: '5411', category: 'Groceries', count: 5, amount: [40, 180], knownMiss: true },
  { merchant: 'SHELL GRAYSTON DRIVE', mcc: '5541', category: 'Fuel', count: 3, amount: [480, 1050] },
  { merchant: 'SASOL DELTA', mcc: '5541', category: 'Fuel', count: 3, amount: [400, 980] },
  { merchant: 'BP OXFORD ROAD', mcc: '5541', category: 'Fuel', count: 2, amount: [420, 900] },

  { merchant: 'ESKOM HOLDINGS SOC', mcc: '4900', category: 'Utilities', count: 3, amount: [350, 900], channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'CITY OF JOHANNESBURG RATES', mcc: '4900', category: 'Utilities', count: 6, amount: [1400, 2400], channel: 'eft', transactionType: 'DebitOrders' },
  { merchant: 'RAND WATER', mcc: '4900', category: 'Utilities', count: 4, amount: [160, 280], channel: 'eft', transactionType: 'DebitOrders' },

  { merchant: 'STER KINEKOR ROSEBANK', mcc: '7832', category: 'Entertainment', count: 3, amount: [90, 360] },

  { merchant: 'TAKEALOT.COM', mcc: '5311', category: 'Shopping', count: 7, amount: [150, 2400] },
  { merchant: 'SUPERBALIST', mcc: '5651', category: 'Shopping', count: 3, amount: [250, 900] },
  { merchant: 'MR PRICE SANDTON', mcc: '5651', category: 'Shopping', count: 4, amount: [120, 450] },
  { merchant: 'COTTON ON SANDTON', mcc: '5651', category: 'Shopping', count: 3, amount: [150, 500] },
  { merchant: 'INCREDIBLE CONNECTION', mcc: '5732', category: 'Shopping', count: 2, amount: [400, 3500] },

  { merchant: 'DIS-CHEM PHARMACY', mcc: '5912', category: 'Health', count: 4, amount: [80, 420] },
  { merchant: 'CLICKS ROSEBANK', mcc: '5912', category: 'Health', count: 4, amount: [60, 280] },
  { merchant: 'LANCET LABORATORIES', mcc: '8011', category: 'Health', count: 2, amount: [450, 980] },

  { merchant: 'CAPITEC IMMEDIATE TRANSFER', mcc: '6012', category: 'Transfers', count: 4, amount: [250, 2000], channel: 'eft', transactionType: 'InstantPayment' },

  // Typos and concatenations. MCC is blank so the code map can't rescue them;
  // the embedding tier has to recognise the labelled merchant underneath.
  { merchant: 'WOLWORTHS ROSEBANK', mcc: '', category: 'Groceries', count: 4, amount: [160, 640] },
  { merchant: 'CHCKERS FOURWAYS', mcc: '', category: 'Groceries', count: 3, amount: [200, 800] },
  { merchant: 'PICKNPAY HYDE PARK', mcc: '', category: 'Groceries', count: 3, amount: [180, 700] },
  { merchant: 'TAKEL0T.COM', mcc: '', category: 'Shopping', count: 3, amount: [150, 1600] },
  { merchant: 'NETFLX.COM', mcc: '', category: 'Entertainment', count: 2, amount: 199 },
  { merchant: 'UBR TRIP JHB', mcc: '', category: 'Transport', count: 4, amount: [40, 160] },
  { merchant: 'GAUTRN SANDTON', mcc: '', category: 'Transport', count: 3, amount: 'gautrain' },
  { merchant: 'CLIKS PHARMACY', mcc: '', category: 'Health', count: 2, amount: [50, 220] },
  { merchant: 'ENGN SANDTON', mcc: '', category: 'Fuel', count: 2, amount: [400, 900] },
  { merchant: 'SPTFY FAMILY', mcc: '', category: 'Entertainment', count: 2, amount: 69.99 },
  { merchant: 'SHWMAX', mcc: '', category: 'Entertainment', count: 2, amount: 99 },
  { merchant: 'MR PRCE ONLINE', mcc: '', category: 'Shopping', count: 2, amount: [120, 400] },

  { merchant: 'POS PURCHASE', mcc: '5411', category: 'Groceries', count: 2, amount: [60, 400] },
  { merchant: 'POS PURCHASE', mcc: '5541', category: 'Fuel', count: 2, amount: [400, 900] },
  { merchant: 'POS PURCHASE', mcc: '5812', category: 'Eating out', count: 2, amount: [80, 250] },
  { merchant: 'POS PURCHASE', mcc: '4111', category: 'Transport', count: 2, amount: [28, 70] },
  { merchant: 'CARD NOT PRESENT', mcc: '4814', category: 'Telecoms', count: 2, amount: [49, 299] },
  { merchant: 'RECURRING CARD', mcc: '4899', category: 'Entertainment', count: 2, amount: [49, 199] },

  // No rule, no close neighbour. Tier 3, then the cache, so the model is paid once.
  { merchant: 'THE WHIPPET COFFEE BAR', mcc: '', category: 'Eating out', count: 8, amount: [38, 95] },
  { merchant: '4TH AVENUE BOOKS', mcc: '', category: 'Shopping', count: 6, amount: [180, 420] },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function money(rng, min, max) {
  const cents = Math.round(min * 100 + rng() * (max - min) * 100);
  return cents / 100;
}

function pickAmount(rng, amount) {
  if (amount === 'gautrain') return GAUTRAIN_FARES[Math.floor(rng() * GAUTRAIN_FARES.length)];
  if (typeof amount === 'number') return amount;
  return money(rng, amount[0], amount[1]);
}

function randomDate(rng) {
  const start = Date.parse('2026-05-01T00:00:00Z');
  const days = 184; // 1 May through 31 Oct 2026 inclusive
  const t = start + Math.floor(rng() * days) * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

function uuidFrom(rng) {
  const bytes = Array.from({ length: 16 }, () => Math.floor(rng() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function csvField(value) {
  const text = value == null ? '' : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

const rng = mulberry32(SEED);
const drafted = [];

for (const spec of catalogue) {
  const repeats = spec.monthly ? MONTHS.length : spec.count;
  for (let index = 0; index < repeats; index += 1) {
    const amount = pickAmount(rng, spec.amount);
    const transactionDate = spec.monthly
      ? `${MONTHS[index]}-${String(spec.day).padStart(2, '0')}`
      : randomDate(rng);
    const channel = spec.channel || 'card';
    drafted.push({
      uuid: uuidFrom(rng),
      accountId: ACCOUNT,
      type: spec.type || 'DEBIT',
      transactionType: spec.transactionType || (channel === 'card' ? 'CardPurchases' : 'DebitOrders'),
      status: 'POSTED',
      description: spec.merchant,
      merchantName: spec.merchant,
      mcc: spec.mcc,
      cardNumber: channel === 'card' ? CARD : '',
      transactionDate,
      amount,
      currency: 'ZAR',
      expectedCategory: spec.category,
      knownMiss: Boolean(spec.knownMiss),
    });
  }
}

if (drafted.length !== 300) {
  console.error(`Expected 300 transactions, generated ${drafted.length}`);
  process.exit(1);
}

drafted.sort((a, b) => a.transactionDate.localeCompare(b.transactionDate) || a.uuid.localeCompare(b.uuid));

let balance = 15000;
const balances = drafted.map((row) => {
  balance = Math.round((balance + (row.type === 'CREDIT' ? row.amount : -row.amount)) * 100) / 100;
  return balance;
});
const lowest = Math.min(...balances);
if (lowest < 800) {
  const lift = Math.ceil((800 - lowest) / 100) * 100;
  balance = 15000 + lift;
} else {
  balance = 15000;
}

drafted.forEach((row, index) => {
  balance = Math.round((balance + (row.type === 'CREDIT' ? row.amount : -row.amount)) * 100) / 100;
  row.runningBalance = balance;
  row.postedOrder = index + 1;
  row.postingDate = row.transactionDate;
  row.valueDate = row.transactionDate;
  row.actionDate = row.transactionDate;
});

const header = [
  'uuid',
  'accountId',
  'type',
  'transactionType',
  'status',
  'description',
  'merchantName',
  'mcc',
  'cardNumber',
  'postedOrder',
  'postingDate',
  'valueDate',
  'actionDate',
  'transactionDate',
  'amount',
  'runningBalance',
  'currency',
];

const lines = [header.join(',')];
for (const row of drafted) {
  lines.push(header.map((key) => csvField(row[key])).join(','));
}

const dataDir = path.join(root, 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'transactions.csv'), `${lines.join('\n')}\n`);

const gold = {
  seed: SEED,
  holder: 'Demo cardholder',
  note: 'Fictional Johannesburg statement. Labels are the authoring intent, including the Engen Quick Shop miss.',
  rows: drafted.map((row) => ({
    uuid: row.uuid,
    merchantName: row.merchantName,
    mcc: row.mcc,
    expectedCategory: row.expectedCategory,
    knownMiss: row.knownMiss,
  })),
};
fs.writeFileSync(path.join(dataDir, 'gold.json'), `${JSON.stringify(gold, null, 2)}\n`);

const minBalance = Math.min(...drafted.map((row) => row.runningBalance));
console.log(`Wrote ${drafted.length} transactions. Lowest running balance R${minBalance.toFixed(2)}.`);
