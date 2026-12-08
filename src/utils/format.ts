import {
  CardBillPayer,
  CardOwner,
  EntryStatus,
  FixedBill,
  HouseholdConfig,
  InvestmentItem,
  JointCardItem,
  MonthlySettlement,
  PayerOption,
} from '../types/finance';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return brlFormatter.format(safe);
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${percentFormatter.format(safe)}%`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = (Number(mStr) || 1) - 1;
  const shifted = new Date(year, month + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
}

export function addMonthsToISO(isoDate: string, monthsToAdd: number): string {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = (Number(mStr) || 1) - 1;
  const day = Number(dStr) || 1;
  if (!year) return isoDate;
  const target = new Date(year, month + monthsToAdd, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, maxDay));
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(
    target.getDate()
  ).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  const label = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function getMonthKeyFromDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(isoDate);
  return match ? `${match[1]}-${match[2]}` : getCurrentMonthKey();
}

export function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function parseFlexibleDate(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return getTodayISO();

  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000 && raw < 80000) {
    const ms = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}`;
    }
  }

  const str = String(raw).trim();
  if (!str) return getTodayISO();

  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(str);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  const brMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(str);
  if (brMatch) {
    const day = brMatch[1].padStart(2, '0');
    const month = brMatch[2].padStart(2, '0');
    let year = brMatch[3];
    if (year.length === 2) {
      year = Number(year) >= 70 ? `19${year}` : `20${year}`;
    }
    return `${year}-${month}-${day}`;
  }

  const shortMatch = /^(\d{1,2})\/(\d{1,2})$/.exec(str);
  if (shortMatch) {
    const year = new Date().getFullYear();
    return `${year}-${shortMatch[2].padStart(2, '0')}-${shortMatch[1].padStart(2, '0')}`;
  }

  return getTodayISO();
}

export function parseFlexibleAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  const str = String(raw ?? '').trim();
  if (!str) return 0;

  const isNegative = str.includes('-') || (str.startsWith('(') && str.endsWith(')'));
  const cleaned = str.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;

  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma > -1 && lastDot > -1) {
    normalized =
      lastComma > lastDot
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '');
  } else if (lastComma > -1) {
    const afterComma = cleaned.length - lastComma - 1;
    normalized =
      afterComma === 3 && cleaned.length > 4
        ? cleaned.replace(/,/g, '')
        : cleaned.replace(',', '.');
  } else if (lastDot > -1) {
    const dotCount = (cleaned.match(/\./g) || []).length;
    const afterDot = cleaned.length - lastDot - 1;
    normalized =
      dotCount > 1 || (afterDot === 3 && cleaned.length > 4)
        ? cleaned.replace(/\./g, '')
        : cleaned;
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return isNegative ? -parsed : parsed;
}

export function parseEntryStatus(raw: unknown): EntryStatus {
  const s = normalizeText(String(raw ?? ''));
  if (
    s.includes('pend') ||
    s.includes('abert') ||
    s.includes('agend') ||
    s.includes('a pagar') ||
    s.includes('atras') ||
    s === 'nao' ||
    s === 'false'
  ) {
    return 'Pendente';
  }
  return 'Pago';
}

export function parsePayerOption(raw: unknown): PayerOption {
  const s = normalizeText(String(raw ?? ''));
  if (
    s === '50/50' ||
    s.includes('metade') ||
    s.includes('ambos') ||
    s.includes('a+b') ||
    s.includes('dois') ||
    s.includes('junt')
  ) {
    return '50/50';
  }
  if (s === 'b' || s.startsWith('pessoa b')) return 'B';
  return 'A';
}

export function parseCardOwner(raw: unknown): CardOwner {
  const compact = normalizeText(String(raw ?? '')).replace(/\s+/g, '');
  if (
    compact === 'a+b' ||
    compact === 'b+a' ||
    compact === 'ab' ||
    compact === 'a/b' ||
    compact === 'aeb' ||
    compact.includes('junt') ||
    compact.includes('ambos') ||
    compact.includes('50') ||
    compact.includes('casa') ||
    compact.includes('casal') ||
    compact.includes('compart')
  ) {
    return 'A+B';
  }
  if (compact === 'b' || compact === 'pessoab') return 'B';
  if (compact === 'a' || compact === 'pessoaa') return 'A';
  return 'A+B';
}

export function parseCardBillPayer(raw: unknown): CardBillPayer {
  const s = normalizeText(String(raw ?? ''));
  if (s === 'b' || s.startsWith('pessoa b')) return 'B';
  if (s.includes('cada') || s.includes('direto') || s.includes('separad') || s.includes('50')) {
    return 'Cada um paga sua parte';
  }
  return 'A';
}

export function generateId(prefix = 'FX'): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ts = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${ts}${rand}`;
}

export function computeMonthlySettlement(
  fixedBills: FixedBill[],
  investments: InvestmentItem[],
  cardItems: JointCardItem[],
  config: HouseholdConfig
): MonthlySettlement {
  let fixedTotal = 0;
  let fixedPaidByA = 0;
  let fixedPaidByB = 0;
  let fixedPendingCount = 0;
  let fixedPendingTotal = 0;

  for (const b of fixedBills) {
    fixedTotal += b.amount;
    if (b.status === 'Pendente') {
      fixedPendingCount += 1;
      fixedPendingTotal += b.amount;
    }
    if (b.paidBy === 'A') fixedPaidByA += b.amount;
    else if (b.paidBy === 'B') fixedPaidByB += b.amount;
    else {
      fixedPaidByA += b.amount / 2;
      fixedPaidByB += b.amount / 2;
    }
  }
  const fixedHalf = fixedTotal / 2;

  let investTotal = 0;
  let investPaidByA = 0;
  let investPaidByB = 0;
  let investPendingCount = 0;
  let investPendingTotal = 0;

  for (const inv of investments) {
    investTotal += inv.amount;
    if (inv.status === 'Pendente') {
      investPendingCount += 1;
      investPendingTotal += inv.amount;
    }
    if (inv.paidBy === 'A') investPaidByA += inv.amount;
    else if (inv.paidBy === 'B') investPaidByB += inv.amount;
    else {
      investPaidByA += inv.amount / 2;
      investPaidByB += inv.amount / 2;
    }
  }
  const investHalf = investTotal / 2;

  let cardOnlyA = 0;
  let cardOnlyB = 0;
  let cardShared = 0;

  for (const item of cardItems) {
    if (item.owner === 'A') cardOnlyA += item.amount;
    else if (item.owner === 'B') cardOnlyB += item.amount;
    else cardShared += item.amount;
  }

  const cardSharedHalf = cardShared / 2;
  const cardTotal = cardOnlyA + cardOnlyB + cardShared;
  const cardShareA = cardOnlyA + cardSharedHalf;
  const cardShareB = cardOnlyB + cardSharedHalf;

  let cardPaidByA = 0;
  let cardPaidByB = 0;
  if (config.cardBillPayer === 'A') {
    cardPaidByA = cardTotal;
  } else if (config.cardBillPayer === 'B') {
    cardPaidByB = cardTotal;
  } else {
    cardPaidByA = cardShareA;
    cardPaidByB = cardShareB;
  }

  const grandTotal = fixedTotal + investTotal + cardTotal;
  const shouldPayA = fixedHalf + investHalf + cardShareA;
  const shouldPayB = fixedHalf + investHalf + cardShareB;
  const actuallyPaidA = fixedPaidByA + investPaidByA + cardPaidByA;
  const actuallyPaidB = fixedPaidByB + investPaidByB + cardPaidByB;

  const netForA = actuallyPaidA - shouldPayA;
  const roundedDiff = Math.round(Math.abs(netForA) * 100) / 100;

  let transferFrom: 'A' | 'B' | null = null;
  let transferTo: 'A' | 'B' | null = null;
  if (roundedDiff >= 0.01) {
    if (netForA > 0) {
      transferFrom = 'B';
      transferTo = 'A';
    } else {
      transferFrom = 'A';
      transferTo = 'B';
    }
  }

  return {
    fixedTotal,
    fixedHalf,
    fixedPaidByA,
    fixedPaidByB,
    fixedPendingCount,
    fixedPendingTotal,
    investTotal,
    investHalf,
    investPaidByA,
    investPaidByB,
    investPendingCount,
    investPendingTotal,
    cardOnlyA,
    cardOnlyB,
    cardShared,
    cardSharedHalf,
    cardTotal,
    cardShareA,
    cardShareB,
    cardPaidByA,
    cardPaidByB,
    grandTotal,
    shouldPayA,
    shouldPayB,
    actuallyPaidA,
    actuallyPaidB,
    netForA,
    transferFrom,
    transferTo,
    transferAmount: roundedDiff,
  };
}

export function buildWhatsAppSummary(
  monthKey: string,
  s: MonthlySettlement,
  config: HouseholdConfig
): string {
  const a = config.personAName || 'Pessoa A';
  const b = config.personBName || 'Pessoa B';
  const lines = [
    `Resumo das contas — ${formatMonthLabel(monthKey)}`,
    '',
    `Contas fixas: ${formatBRL(s.fixedTotal)} (${formatBRL(s.fixedHalf)} cada)`,
    `Investimentos: ${formatBRL(s.investTotal)} (${formatBRL(s.investHalf)} cada)`,
    `Cartão conjunto: ${formatBRL(s.cardTotal)}`,
    `  • Só ${a} (A): ${formatBRL(s.cardOnlyA)}`,
    `  • Só ${b} (B): ${formatBRL(s.cardOnlyB)}`,
    `  • Juntos (A+B): ${formatBRL(s.cardShared)} (${formatBRL(s.cardSharedHalf)} cada)`,
    '',
    `Total de cada pessoa:`,
    `  • ${a}: ${formatBRL(s.shouldPayA)} (assumiu ${formatBRL(s.actuallyPaidA)})`,
    `  • ${b}: ${formatBRL(s.shouldPayB)} (assumiu ${formatBRL(s.actuallyPaidB)})`,
    '',
  ];

  if (s.transferFrom && s.transferTo && s.transferAmount >= 0.01) {
    const fromName = s.transferFrom === 'A' ? a : b;
    const toName = s.transferTo === 'A' ? a : b;
    lines.push(`Acerto final: ${fromName} envia ${formatBRL(s.transferAmount)} para ${toName}.`);
  } else {
    lines.push('Acerto final: tudo empatado, nenhuma transferência necessária.');
  }

  return lines.join('\n');
}

export interface ParsedTable {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export function detectDelimiter(text: string): string {
  const firstLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5);
  if (firstLines.length === 0) return ',';

  const candidates = ['\t', ';', ','];
  let best = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = firstLines.map((line) => line.split(delim).length - 1);
    const min = Math.min(...counts);
    const total = counts.reduce((a, b) => a + b, 0);
    const score = min > 0 ? total * 2 + min : total;
    if (score > bestScore && total > 0) {
      bestScore = score;
      best = delim;
    }
  }
  return best;
}

export function parseDelimitedText(text: string): ParsedTable {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return { headers: [], rows: [], delimiter: ',' };

  const delimiter = detectDelimiter(trimmed);
  const allRows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const next = trimmed[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) allRows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) allRows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c !== '')) allRows.push(currentRow);

  if (allRows.length === 0) return { headers: [], rows: [], delimiter };

  const maxCols = Math.max(...allRows.map((r) => r.length));
  const padded = allRows.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy;
  });

  const headers = padded[0].map((h, idx) => h || `Coluna ${idx + 1}`);
  const rows = padded.slice(1);
  return { headers, rows, delimiter };
}

export function exportRowsToCSV(
  headers: string[],
  rows: (string | number)[][],
  filename: string
): void {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const lines = [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
