import { normaliseMerchant } from './normalise.js';

// Specific patterns first. "UBER EATS" must beat "UBER", "MR PRICE" must beat "MR D".
// These are the free rules Vutlhari started with: a merchant you already know.
const RULE_DEFS = [
  ['uber-eats', /\bUBER EATS\b|\bUBEREATS\b/, 'Eating out'],
  ['mr-price', /\bMR PRICE\b|\bMRPRICE\b/, 'Shopping'],
  ['mr-d', /\bMR D\b|\bMRD\b/, 'Eating out'],
  ['woolworths', /\bWOOLWORTHS\b|\bWOOLWORTH\b/, 'Groceries'],
  ['checkers', /\bCHECKERS\b/, 'Groceries'],
  ['pick-n-pay', /\bPICK N PAY\b/, 'Groceries'],
  ['spar', /\bSPAR\b/, 'Groceries'],
  ['food-lovers', /\bFOOD LOVERS\b/, 'Groceries'],
  ['nandos', /\bNANDOS\b/, 'Eating out'],
  ['kauai', /\bKAUAI\b/, 'Eating out'],
  ['vida', /\bVIDA\b/, 'Eating out'],
  ['mcdonalds', /\bMCDONALDS\b/, 'Eating out'],
  ['kfc', /\bKFC\b/, 'Eating out'],
  ['spur', /\bSPUR\b/, 'Eating out'],
  ['ocean-basket', /\bOCEAN BASKET\b/, 'Eating out'],
  ['uber', /\bUBER\b/, 'Transport'],
  ['bolt', /\bBOLT\b/, 'Transport'],
  ['gautrain', /\bGAUTRAIN\b/, 'Transport'],
  ['engen', /\bENGEN\b/, 'Fuel'],
  ['shell', /\bSHELL\b/, 'Fuel'],
  ['sasol', /\bSASOL\b/, 'Fuel'],
  ['bp', /\bBP\b/, 'Fuel'],
  ['city-power', /\bCITY POWER\b/, 'Utilities'],
  ['eskom', /\bESKOM\b/, 'Utilities'],
  ['johannesburg', /\bCITY OF JOHANNESBURG\b/, 'Utilities'],
  ['rand-water', /\bRAND WATER\b/, 'Utilities'],
  ['vodacom', /\bVODACOM\b/, 'Telecoms'],
  ['mtn', /\bMTN\b/, 'Telecoms'],
  ['telkom', /\bTELKOM\b/, 'Telecoms'],
  ['rain', /\bRAIN\b/, 'Telecoms'],
  ['netflix', /\bNETFLIX\b/, 'Entertainment'],
  ['showmax', /\bSHOWMAX\b/, 'Entertainment'],
  ['spotify', /\bSPOTIFY\b/, 'Entertainment'],
  ['ster-kinekor', /\bSTER KINEKOR\b/, 'Entertainment'],
  ['takealot', /\bTAKEALOT\b/, 'Shopping'],
  ['superbalist', /\bSUPERBALIST\b/, 'Shopping'],
  ['cotton-on', /\bCOTTON ON\b/, 'Shopping'],
  ['incredible', /\bINCREDIBLE CONNECTION\b/, 'Shopping'],
  ['dischem', /\bDIS CHEM\b|\bDISCHEM\b/, 'Health'],
  ['clicks', /\bCLICKS\b/, 'Health'],
  ['lancet', /\bLANCET\b/, 'Health'],
  ['trafalgar', /\bTRAFALGAR\b/, 'Rent'],
  ['salary', /\bSALARY\b|\bPAYROLL\b/, 'Income'],
  ['capitec', /\bCAPITEC\b/, 'Transfers'],
];

export const RULES = RULE_DEFS.map(([id, re, category]) => ({ id, re, category }));

export function matchRule(raw) {
  const name = normaliseMerchant(raw);
  for (const rule of RULES) {
    if (rule.re.test(name)) return rule;
  }
  return null;
}
