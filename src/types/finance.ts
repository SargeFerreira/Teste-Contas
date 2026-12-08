export type EntryStatus = 'Pago' | 'Pendente';
export type PayerOption = 'A' | 'B' | '50/50';
export type CardOwner = 'A' | 'B' | 'A+B';
export type CardBillPayer = 'A' | 'B' | 'Cada um paga sua parte';

export interface HouseholdConfig {
  personAName: string;
  personBName: string;
  cardBillPayer: CardBillPayer;
}

export const DEFAULT_HOUSEHOLD_CONFIG: HouseholdConfig = {
  personAName: 'Pessoa A',
  personBName: 'Pessoa B',
  cardBillPayer: 'A',
};

export interface FixedBill {
  id: string;
  rowIndex: number;
  date: string; // YYYY-MM-DD
  name: string;
  category: string;
  amount: number;
  paidBy: PayerOption;
  status: EntryStatus;
  notes: string;
}

export type NewFixedBill = Omit<FixedBill, 'id' | 'rowIndex'>;

export interface InvestmentItem {
  id: string;
  rowIndex: number;
  date: string; // YYYY-MM-DD
  name: string;
  amount: number;
  paidBy: PayerOption;
  status: EntryStatus;
  notes: string;
}

export type NewInvestmentItem = Omit<InvestmentItem, 'id' | 'rowIndex'>;

export interface JointCardItem {
  id: string;
  rowIndex: number;
  date: string; // YYYY-MM-DD
  description: string;
  owner: CardOwner; // A | B | A+B
  installment: string; // e.g., "1/3" or ""
  amount: number;
  notes: string;
}

export type NewJointCardItem = Omit<JointCardItem, 'id' | 'rowIndex'>;

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface ConnectedSpreadsheet {
  spreadsheetId: string;
  title: string;
  url: string;
  tabs: SheetTabInfo[];
  summaryTab: string | null;
  fixedTab: string | null;
  investmentsTab: string | null;
  cardTab: string | null;
}

export type AppView = 'settlement' | 'fixed' | 'investments' | 'card' | 'import' | 'structure';

export interface ConfirmationRequest {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export const FIXED_BILL_CATEGORIES = [
  'Moradia',
  'Utilidades',
  'Mercado',
  'Saúde',
  'Assinaturas',
  'Outros',
] as const;

export const FIXED_BILL_PRESETS: Array<{ name: string; category: string }> = [
  { name: 'Aluguel', category: 'Moradia' },
  { name: 'Água', category: 'Utilidades' },
  { name: 'Luz', category: 'Utilidades' },
  { name: 'Internet', category: 'Utilidades' },
  { name: 'Cartão de mercado', category: 'Mercado' },
  { name: 'Plano odontológico', category: 'Saúde' },
];

export const FIXED_HEADERS = [
  'ID',
  'Data',
  'Mês',
  'Conta',
  'Categoria',
  'Valor',
  'Quem pagou',
  'Status',
  'Observações',
] as const;

export const INVESTMENT_HEADERS = [
  'ID',
  'Data',
  'Mês',
  'Fundo / Aplicação',
  'Valor',
  'Quem aportou',
  'Status',
  'Observações',
] as const;

export const CARD_HEADERS = [
  'ID',
  'Data',
  'Mês',
  'Descrição',
  'Responsável',
  'Parcela',
  'Valor',
  'Parte A',
  'Parte B',
  'Observações',
] as const;

export interface MonthlySettlement {
  fixedTotal: number;
  fixedHalf: number;
  fixedPaidByA: number;
  fixedPaidByB: number;
  fixedPendingCount: number;
  fixedPendingTotal: number;

  investTotal: number;
  investHalf: number;
  investPaidByA: number;
  investPaidByB: number;
  investPendingCount: number;
  investPendingTotal: number;

  cardOnlyA: number;
  cardOnlyB: number;
  cardShared: number;
  cardSharedHalf: number;
  cardTotal: number;
  cardShareA: number;
  cardShareB: number;
  cardPaidByA: number;
  cardPaidByB: number;

  grandTotal: number;
  shouldPayA: number;
  shouldPayB: number;
  actuallyPaidA: number;
  actuallyPaidB: number;
  /** Positive => B transfers to A; Negative => A transfers to B */
  netForA: number;
  transferFrom: 'A' | 'B' | null;
  transferTo: 'A' | 'B' | null;
  transferAmount: number;
}
