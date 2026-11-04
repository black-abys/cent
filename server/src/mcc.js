// ISO 18245 merchant category codes that are specific enough to trust on their own.
// 5999 (miscellaneous retail) is intentionally absent: it would swallow unknowns.
const MCC = {
  5411: { category: 'Groceries', label: 'Grocery stores' },
  5499: { category: 'Groceries', label: 'Misc food stores' },
  5812: { category: 'Eating out', label: 'Eating places' },
  5814: { category: 'Eating out', label: 'Fast food' },
  4111: { category: 'Transport', label: 'Local transport' },
  4121: { category: 'Transport', label: 'Taxis and rideshare' },
  4131: { category: 'Transport', label: 'Bus lines' },
  5541: { category: 'Fuel', label: 'Service stations' },
  5542: { category: 'Fuel', label: 'Automated fuel' },
  4900: { category: 'Utilities', label: 'Utilities' },
  4814: { category: 'Telecoms', label: 'Telecoms' },
  4899: { category: 'Entertainment', label: 'Cable and streaming' },
  5815: { category: 'Entertainment', label: 'Digital media' },
  7832: { category: 'Entertainment', label: 'Motion pictures' },
  5311: { category: 'Shopping', label: 'Department stores' },
  5651: { category: 'Shopping', label: 'Family clothing' },
  5732: { category: 'Shopping', label: 'Electronics' },
  5912: { category: 'Health', label: 'Drug stores' },
  8011: { category: 'Health', label: 'Doctors' },
  8099: { category: 'Health', label: 'Health services' },
  6513: { category: 'Rent', label: 'Real estate agents and rentals' },
  6012: { category: 'Transfers', label: 'Financial institutions' },
};

export function lookupMcc(mcc) {
  if (mcc == null || String(mcc).trim() === '') return null;
  const code = String(mcc).replace(/\D/g, '').padStart(4, '0');
  const hit = MCC[Number(code)];
  if (!hit) return null;
  return { ...hit, code, confident: true };
}

export const MCC_COUNT = Object.keys(MCC).length;
