// Fixed label set. The offline stand-in, the OpenAI prompt, and the UI all use this list.
export const CATEGORIES = [
  'Groceries',
  'Eating out',
  'Transport',
  'Fuel',
  'Utilities',
  'Telecoms',
  'Entertainment',
  'Shopping',
  'Health',
  'Rent',
  'Income',
  'Transfers',
  'Uncategorised',
];

export function isCategory(value) {
  return CATEGORIES.includes(value);
}

// Income is not spend. Transfers move money without being a purchase.
export const NON_SPEND = new Set(['Income', 'Transfers']);

export const ARTICLE = {
  title: 'How to Categorise Your Bank Transactions Using AI',
  url: 'https://www.offerzen.com/blog/programmable-banking-how-categorise-transactions-using-ai',
  date: '11 October 2022',
  author: 'Shannagh Hare',
  featuring: 'Vutlhari Rikhotso',
};

export const STATEMENT = {
  holder: 'Demo cardholder',
  bank: 'Investec-style demo',
  accountId: '1001284761',
  maskedCard: '402167····4821',
  currency: 'ZAR',
  note: 'Synthetic statement. Not a real customer, and not Katlego’s own spending.',
};
