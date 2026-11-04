const REQUIRED = ['uuid', 'accountId', 'type', 'merchantName', 'transactionDate', 'amount'];

export function parseCsv(text) {
  const source = String(text ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const meaningful = rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
  if (meaningful.length === 0) {
    throw Object.assign(new Error('The CSV is empty.'), { status: 400 });
  }
  const header = meaningful.shift().map((cell) => cell.trim());
  const missing = REQUIRED.filter((name) => !header.includes(name));
  if (missing.length > 0) {
    throw Object.assign(new Error(`CSV is missing ${missing.join(', ')}.`), { status: 400 });
  }

  return meaningful.map((cells) => {
    const record = {};
    header.forEach((name, index) => {
      record[name] = cells[index] ?? '';
    });
    return record;
  });
}

export function rowToTransaction(record) {
  const amount = Number(record.amount);
  if (!record.uuid?.trim()) {
    throw Object.assign(new Error('A row is missing its uuid.'), { status: 400 });
  }
  if (!Number.isFinite(amount) || amount < 0) {
    throw Object.assign(new Error(`Amount is not a positive number on ${record.uuid}.`), { status: 400 });
  }
  const type = (record.type || 'DEBIT').toUpperCase();
  if (type !== 'DEBIT' && type !== 'CREDIT') {
    throw Object.assign(new Error(`Type must be DEBIT or CREDIT on ${record.uuid}.`), { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.transactionDate || '')) {
    throw Object.assign(new Error(`transactionDate must be YYYY-MM-DD on ${record.uuid}.`), { status: 400 });
  }
  return {
    uuid: record.uuid.trim(),
    accountId: record.accountId || '1001284761',
    type,
    transactionType: record.transactionType || '',
    status: record.status || 'POSTED',
    description: record.description || record.merchantName,
    merchantName: record.merchantName,
    mcc: record.mcc || '',
    cardNumber: record.cardNumber || '',
    postedOrder: record.postedOrder ? Number(record.postedOrder) : null,
    postingDate: record.postingDate || record.transactionDate,
    valueDate: record.valueDate || record.transactionDate,
    actionDate: record.actionDate || record.transactionDate,
    transactionDate: record.transactionDate,
    amount,
    runningBalance: record.runningBalance === '' || record.runningBalance == null ? null : Number(record.runningBalance),
    currency: record.currency || 'ZAR',
  };
}
