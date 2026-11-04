import { CATEGORIES, isCategory } from './categories.js';
import { normaliseMerchant } from './normalise.js';
import { modernCallZar } from './pricing.js';

// Used only when rules, MCC, and embeddings all miss.
// With no OPENAI_API_KEY this is the whole of tier 3, so the demo still labels
// a new café. It is a keyword stand-in, not a language model, and the UI says so.
const HINTS = [
  [/\b(COFFEE|CAFE|KITCHEN|RESTAURANT|BISTRO|LOUNGE|PIZZA|SUSHI|BAKERY|DELI|EATERY)\b/, 'Eating out'],
  [/\b(BOOKS|BOOKSHOP|HARDWARE|THEATRE|THEATER|CYCLE|CLOTHING|OUTFITTERS|BOUTIQUE)\b/, 'Shopping'],
  [/\b(PHARMACY|CLINIC|DENTAL|DOCTOR|PATHOLOG)\b/, 'Health'],
  [/\b(RENT|RENTAL|LEASE)\b/, 'Rent'],
  [/\b(SALARY|PAYROLL)\b/, 'Income'],
  [/\b(AIRTIME|DATA)\b/, 'Telecoms'],
  [/\bPARKING\b/, 'Transport'],
];

export async function offlineCategorise(tx) {
  const name = tx.normalised || normaliseMerchant(tx.merchantName || tx.description || '');
  for (const [re, category] of HINTS) {
    if (re.test(name)) {
      return {
        category,
        provider: 'offline',
        actualCostZar: 0,
        detail: 'offline keyword stand-in',
      };
    }
  }
  return {
    category: 'Uncategorised',
    provider: 'offline',
    actualCostZar: 0,
    detail: 'offline stand-in, no signal',
  };
}

async function openAiCategorise(tx, apiKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0,
        max_tokens: 16,
        messages: [
          {
            role: 'system',
            content: `Reply with exactly one of these labels and nothing else: ${CATEGORIES.join(', ')}`,
          },
          {
            role: 'user',
            content: `Merchant: ${tx.merchantName || ''}\nDescription: ${tx.description || ''}\nMCC: ${tx.mcc || 'unknown'}\nType: ${tx.type || 'DEBIT'}`,
          },
        ],
      }),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`OpenAI ${response.status}: ${text.slice(0, 180)}`);
    }
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    const category = CATEGORIES.find((item) => item.toLowerCase() === text.toLowerCase());
    const promptTokens = data.usage?.prompt_tokens ?? 0;
    const completionTokens = data.usage?.completion_tokens ?? 0;
    return {
      category: isCategory(category) ? category : 'Uncategorised',
      provider: 'openai',
      actualCostZar: modernCallZar({ promptTokens, completionTokens }),
      promptTokens,
      completionTokens,
      detail: `gpt-4o-mini · ${promptTokens}+${completionTokens} tokens`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function makeLlm({ apiKey = process.env.OPENAI_API_KEY } = {}) {
  const key = apiKey?.trim();
  if (!key) return offlineCategorise;
  return async (tx) => {
    try {
      return await openAiCategorise(tx, key);
    } catch (error) {
      const fallback = await offlineCategorise(tx);
      return {
        ...fallback,
        detail: `OpenAI unavailable (${error.message}); keyword stand-in`,
      };
    }
  };
}
