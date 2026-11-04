import { embedKey } from '../src/embeddings.js';
import { EMBED_THRESHOLD, nearest, createContext } from '../src/pipeline.js';

const ctx = createContext();
const queries = [
  'WOLWORTHS ROSEBANK',
  'CHCKERS FOURWAYS',
  'PICKNPAY HYDE PARK',
  'TAKEL0T.COM',
  'NETFLX.COM',
  'UBR TRIP JHB',
  'GAUTRN SANDTON',
  'CLIKS PHARMACY',
  'ENGN SANDTON',
  'SPTFY FAMILY',
  'SHWMAX',
  'MR PRCE ONLINE',
  'THE WHIPPET COFFEE BAR',
  '4TH AVENUE BOOKS',
  'POS PURCHASE',
  'ENGEN QUICK SHOP SANDTON',
  'SLOW LOUNGE',
  'CYCLE LAB BRYANSTON',
  'AFRICAN BEER EMPORIUM',
  'PARKVIEW HARDWARE',
  'MELVILLE KITCHEN',
  'JOBURG THEATRE',
];

for (const query of queries) {
  const hit = nearest(query, ctx.exemplars);
  const flag = hit.score >= EMBED_THRESHOLD ? 'MATCH' : 'miss';
  console.log(
    `${flag}\t${hit.score.toFixed(3)}\t${hit.category.padEnd(14)}\t${query}  →  ${hit.display}   key=${embedKey(query)}`,
  );
}

console.log('\nthreshold', EMBED_THRESHOLD);
