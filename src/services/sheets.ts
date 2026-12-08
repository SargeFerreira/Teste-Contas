import {
  CARD_HEADERS,
  ConnectedSpreadsheet,
  DEFAULT_HOUSEHOLD_CONFIG,
  FIXED_HEADERS,
  FixedBill,
  HouseholdConfig,
  INVESTMENT_HEADERS,
  InvestmentItem,
  JointCardItem,
  NewFixedBill,
  NewInvestmentItem,
  NewJointCardItem,
  SheetTabInfo,
} from '../types/finance';
import {
  generateId,
  getCurrentMonthKey,
  getMonthKeyFromDate,
  normalizeText,
  parseCardBillPayer,
  parseCardOwner,
  parseEntryStatus,
  parseFlexibleAmount,
  parseFlexibleDate,
  parsePayerOption,
} from '../utils/format';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsAuthError extends Error {
  constructor(message = 'Sua sessão com o Google Sheets expirou. Entre novamente para continuar.') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new SheetsAuthError();
  }

  if (!response.ok) {
    let detail = `Erro ${response.status} ao comunicar com o Google Sheets.`;
    try {
      const payload = await response.json();
      const apiMsg = payload?.error?.message;
      if (response.status === 403) {
        detail =
          'Sem permissão para acessar esta planilha. Verifique se ela está na conta conectada ou compartilhada como Editor.';
      } else if (response.status === 404) {
        detail = 'Planilha não encontrada. Confira o link ou ID informado.';
      } else if (apiMsg) {
        detail = apiMsg;
      }
    } catch {
      // ignore json parse failure
    }
    throw new SheetsApiError(response.status, detail);
  }

  return response.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  if (urlMatch) return urlMatch[1];

  const idMatch = /^([a-zA-Z0-9-_]{20,})$/.exec(trimmed);
  if (idMatch) return idMatch[1];

  return null;
}

function quoteTab(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

interface RawSpreadsheetMeta {
  spreadsheetId: string;
  spreadsheetUrl?: string;
  properties?: { title?: string };
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
      gridProperties?: { rowCount?: number; columnCount?: number };
    };
  }>;
}

export async function fetchSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<ConnectedSpreadsheet> {
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties)`;
  const data = await sheetsFetch<RawSpreadsheetMeta>(url, token);

  const tabs: SheetTabInfo[] = (data.sheets || []).map((s) => ({
    sheetId: s.properties?.sheetId ?? 0,
    title: s.properties?.title || 'Sem nome',
    rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
    columnCount: s.properties?.gridProperties?.columnCount ?? 26,
  }));

  if (tabs.length === 0) {
    throw new SheetsApiError(400, 'Esta planilha não possui nenhuma aba.');
  }

  const findTab = (candidates: string[]) =>
    tabs.find((t) => candidates.some((c) => normalizeText(t.title).includes(c)))?.title ?? null;

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Contas da Casa',
    url:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    tabs,
    summaryTab: findTab(['acerto', 'resumo', 'fechamento']),
    fixedTab: findTab(['contas fixas', 'fixa', 'conta']),
    investmentsTab: findTab(['investiment', 'fundo', 'reserva', 'aplicac']),
    cardTab: findTab(['cartao conjunto', 'cartao', 'fatura', 'credito']),
  };
}

function buildSettlementRows(
  referenceMonth: string,
  config: HouseholdConfig
): (string | number)[][] {
  // Row numbers match exact formulas below (1-indexed)
  return [
    ['Fluxo — Acerto Mensal da Casa (A / B)', '', '', ''], // Row 1
    ['Nome Pessoa A', config.personAName || 'Pessoa A', 'Letra "A" no cartão e pagamentos', ''], // Row 2
    ['Nome Pessoa B', config.personBName || 'Pessoa B', 'Letra "B" no cartão e pagamentos', ''], // Row 3
    ['Mês de referência (AAAA-MM)', referenceMonth, 'Altere para consultar outro mês', ''], // Row 4
    ['Quem paga a fatura do cartão conjunto', config.cardBillPayer, 'A, B ou Cada um paga sua parte', ''], // Row 5
    ['', '', '', ''], // Row 6
    ['1. Quanto cada pessoa deve pagar', 'Total', '=B2&" (A)"', '=B3&" (B)"'], // Row 7
    [
      'Contas fixas (÷ 2)',
      `=SUMIFS('Contas Fixas'!F:F, 'Contas Fixas'!C:C, $B$4)`,
      '=B8/2',
      '=B8/2',
    ], // Row 8
    [
      'Fundos de investimentos (÷ 2)',
      `=SUMIFS('Investimentos'!E:E, 'Investimentos'!C:C, $B$4)`,
      '=B9/2',
      '=B9/2',
    ], // Row 9
    [
      'Cartão conjunto — compras só A',
      `=SUMIFS('Cartão Conjunto'!G:G, 'Cartão Conjunto'!C:C, $B$4, 'Cartão Conjunto'!E:E, "A")`,
      '=B10',
      0,
    ], // Row 10
    [
      'Cartão conjunto — compras só B',
      `=SUMIFS('Cartão Conjunto'!G:G, 'Cartão Conjunto'!C:C, $B$4, 'Cartão Conjunto'!E:E, "B")`,
      0,
      '=B11',
    ], // Row 11
    [
      'Cartão conjunto — compras juntas (A+B ÷ 2)',
      `=SUMIFS('Cartão Conjunto'!G:G, 'Cartão Conjunto'!C:C, $B$4, 'Cartão Conjunto'!E:E, "A+B")`,
      '=B12/2',
      '=B12/2',
    ], // Row 12
    [
      'Total da fatura do cartão conjunto',
      '=B10+B11+B12',
      '=C10+C11+C12',
      '=D10+D11+D12',
    ], // Row 13
    ['Total que cada pessoa deve no mês', '=B8+B9+B13', '=C8+C9+C13', '=D8+D9+D13'], // Row 14
    ['', '', '', ''], // Row 15
    ['2. Quanto cada pessoa já pagou / assumiu', 'Total', '=B2&" (A)"', '=B3&" (B)"'], // Row 16
    [
      'Contas fixas pagas',
      '=B8',
      `=SUMIFS('Contas Fixas'!F:F,'Contas Fixas'!C:C,$B$4,'Contas Fixas'!G:G,"A")+SUMIFS('Contas Fixas'!F:F,'Contas Fixas'!C:C,$B$4,'Contas Fixas'!G:G,"50/50")/2`,
      `=SUMIFS('Contas Fixas'!F:F,'Contas Fixas'!C:C,$B$4,'Contas Fixas'!G:G,"B")+SUMIFS('Contas Fixas'!F:F,'Contas Fixas'!C:C,$B$4,'Contas Fixas'!G:G,"50/50")/2`,
    ], // Row 17
    [
      'Investimentos aportados',
      '=B9',
      `=SUMIFS('Investimentos'!E:E,'Investimentos'!C:C,$B$4,'Investimentos'!F:F,"A")+SUMIFS('Investimentos'!E:E,'Investimentos'!C:C,$B$4,'Investimentos'!F:F,"50/50")/2`,
      `=SUMIFS('Investimentos'!E:E,'Investimentos'!C:C,$B$4,'Investimentos'!F:F,"B")+SUMIFS('Investimentos'!E:E,'Investimentos'!C:C,$B$4,'Investimentos'!F:F,"50/50")/2`,
    ], // Row 18
    [
      'Fatura do cartão conjunto',
      '=B13',
      `=IF($B$5="A",B13,IF($B$5="B",0,C13))`,
      `=IF($B$5="B",B13,IF($B$5="A",0,D13))`,
    ], // Row 19
    ['Total assumido por cada pessoa', '=C20+D20', '=SUM(C17:C19)', '=SUM(D17:D19)'], // Row 20
    ['', '', '', ''], // Row 21
    ['3. Acerto final do mês', 'Diferença', 'Quem envia para quem', ''], // Row 22
    [
      'Resultado',
      '=ABS(C20-C14)',
      `=IF(ABS(C20-C14)<0.01,"Tudo empatado — ninguém precisa transferir",IF(C20>C14,B3&" envia para "&B2,B2&" envia para "&B3))`,
      '',
    ], // Row 23
  ];
}

function buildFormattingRequests(ids: {
  summary?: number;
  fixed?: number;
  investments?: number;
  card?: number;
}) {
  const tealDark = { red: 0.059, green: 0.463, blue: 0.431 };
  const slateDark = { red: 0.059, green: 0.09, blue: 0.165 };
  const softBg = { red: 0.945, green: 0.961, blue: 0.976 };
  const mintBg = { red: 0.941, green: 0.992, blue: 0.973 };
  const white = { red: 1, green: 1, blue: 1 };
  const requests: object[] = [];

  if (ids.summary !== undefined) {
    const sid = ids.summary;
    requests.push(
      {
        mergeCells: {
          range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 4 },
          mergeType: 'MERGE_ALL',
        },
      },
      {
        repeatCell: {
          range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 4 },
          cell: {
            userEnteredFormat: {
              backgroundColor: slateDark,
              textFormat: { foregroundColor: white, bold: true, fontSize: 13 },
              verticalAlignment: 'MIDDLE',
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat,verticalAlignment)',
        },
      },
      // Config values highlight (B2:B5)
      {
        repeatCell: {
          range: { sheetId: sid, startRowIndex: 1, endRowIndex: 5, startColumnIndex: 1, endColumnIndex: 2 },
          cell: {
            userEnteredFormat: { backgroundColor: softBg, textFormat: { bold: true } },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
      // Validation for card bill payer (B5)
      {
        setDataValidation: {
          range: { sheetId: sid, startRowIndex: 4, endRowIndex: 5, startColumnIndex: 1, endColumnIndex: 2 },
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: [
                { userEnteredValue: 'A' },
                { userEnteredValue: 'B' },
                { userEnteredValue: 'Cada um paga sua parte' },
              ],
            },
            showCustomUi: true,
            strict: false,
          },
        },
      },
      // Section headers (rows 7, 16, 22 -> 0-indexed 6, 15, 21)
      ...[6, 15, 21].map((r) => ({
        repeatCell: {
          range: { sheetId: sid, startRowIndex: r, endRowIndex: r + 1, startColumnIndex: 0, endColumnIndex: 4 },
          cell: {
            userEnteredFormat: {
              backgroundColor: tealDark,
              textFormat: { foregroundColor: white, bold: true, fontSize: 10 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      })),
      // Bold totals (rows 13, 14, 20 -> 0-indexed 12, 13, 19)
      ...[12, 13, 19].map((r) => ({
        repeatCell: {
          range: { sheetId: sid, startRowIndex: r, endRowIndex: r + 1, startColumnIndex: 0, endColumnIndex: 4 },
          cell: {
            userEnteredFormat: { backgroundColor: softBg, textFormat: { bold: true } },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      })),
      // Highlight final settlement row (row 23 -> 0-indexed 22)
      {
        mergeCells: {
          range: { sheetId: sid, startRowIndex: 22, endRowIndex: 23, startColumnIndex: 2, endColumnIndex: 4 },
          mergeType: 'MERGE_ALL',
        },
      },
      {
        repeatCell: {
          range: { sheetId: sid, startRowIndex: 22, endRowIndex: 23, startColumnIndex: 0, endColumnIndex: 4 },
          cell: {
            userEnteredFormat: {
              backgroundColor: mintBg,
              textFormat: { bold: true, fontSize: 11 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
      // Currency formats
      {
        repeatCell: {
          range: { sheetId: sid, startRowIndex: 7, endRowIndex: 14, startColumnIndex: 1, endColumnIndex: 4 },
          cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"R$" #,##0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      },
      {
        repeatCell: {
          range: { sheetId: sid, startRowIndex: 16, endRowIndex: 20, startColumnIndex: 1, endColumnIndex: 4 },
          cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"R$" #,##0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      },
      {
        repeatCell: {
          range: { sheetId: sid, startRowIndex: 22, endRowIndex: 23, startColumnIndex: 1, endColumnIndex: 2 },
          cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"R$" #,##0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      },
      ...[290, 155, 165, 165].map((px, i) => ({
        updateDimensionProperties: {
          range: { sheetId: sid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 },
          properties: { pixelSize: px },
          fields: 'pixelSize',
        },
      }))
    );
  }

  if (ids.fixed !== undefined) {
    const fid = ids.fixed;
    requests.push(
      {
        repeatCell: {
          range: { sheetId: fid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: FIXED_HEADERS.length },
          cell: {
            userEnteredFormat: {
              backgroundColor: slateDark,
              textFormat: { foregroundColor: white, bold: true, fontSize: 10 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
      {
        repeatCell: {
          range: { sheetId: fid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 5, endColumnIndex: 6 },
          cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"R$" #,##0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      },
      {
        setDataValidation: {
          range: { sheetId: fid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 6, endColumnIndex: 7 },
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: [{ userEnteredValue: 'A' }, { userEnteredValue: 'B' }, { userEnteredValue: '50/50' }],
            },
            showCustomUi: true,
            strict: false,
          },
        },
      },
      {
        setDataValidation: {
          range: { sheetId: fid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 7, endColumnIndex: 8 },
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: [{ userEnteredValue: 'Pago' }, { userEnteredValue: 'Pendente' }],
            },
            showCustomUi: true,
            strict: false,
          },
        },
      },
      ...[105, 110, 95, 220, 140, 125, 110, 100, 210].map((px, i) => ({
        updateDimensionProperties: {
          range: { sheetId: fid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 },
          properties: { pixelSize: px },
          fields: 'pixelSize',
        },
      }))
    );
  }

  if (ids.investments !== undefined) {
    const iid = ids.investments;
    requests.push(
      {
        repeatCell: {
          range: { sheetId: iid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: INVESTMENT_HEADERS.length },
          cell: {
            userEnteredFormat: {
              backgroundColor: tealDark,
              textFormat: { foregroundColor: white, bold: true, fontSize: 10 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
      {
        repeatCell: {
          range: { sheetId: iid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 4, endColumnIndex: 5 },
          cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"R$" #,##0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      },
      {
        setDataValidation: {
          range: { sheetId: iid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 5, endColumnIndex: 6 },
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: [{ userEnteredValue: 'A' }, { userEnteredValue: 'B' }, { userEnteredValue: '50/50' }],
            },
            showCustomUi: true,
            strict: false,
          },
        },
      },
      {
        setDataValidation: {
          range: { sheetId: iid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 6, endColumnIndex: 7 },
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: [{ userEnteredValue: 'Pago' }, { userEnteredValue: 'Pendente' }],
            },
            showCustomUi: true,
            strict: false,
          },
        },
      },
      ...[105, 110, 95, 250, 125, 115, 100, 220].map((px, i) => ({
        updateDimensionProperties: {
          range: { sheetId: iid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 },
          properties: { pixelSize: px },
          fields: 'pixelSize',
        },
      }))
    );
  }

  if (ids.card !== undefined) {
    const cid = ids.card;
    requests.push(
      {
        repeatCell: {
          range: { sheetId: cid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: CARD_HEADERS.length },
          cell: {
            userEnteredFormat: {
              backgroundColor: slateDark,
              textFormat: { foregroundColor: white, bold: true, fontSize: 10 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
      {
        repeatCell: {
          range: { sheetId: cid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 6, endColumnIndex: 9 },
          cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"R$" #,##0.00' } } },
          fields: 'userEnteredFormat.numberFormat',
        },
      },
      {
        setDataValidation: {
          range: { sheetId: cid, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 4, endColumnIndex: 5 },
          rule: {
            condition: {
              type: 'ONE_OF_LIST',
              values: [{ userEnteredValue: 'A' }, { userEnteredValue: 'B' }, { userEnteredValue: 'A+B' }],
            },
            showCustomUi: true,
            strict: false,
          },
        },
      },
      ...[105, 110, 95, 250, 110, 85, 120, 115, 115, 200].map((px, i) => ({
        updateDimensionProperties: {
          range: { sheetId: cid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 },
          properties: { pixelSize: px },
          fields: 'pixelSize',
        },
      }))
    );
  }

  return requests;
}

export async function createHouseholdSpreadsheet(
  token: string,
  options: {
    title: string;
    referenceMonth: string;
    config: HouseholdConfig;
  }
): Promise<ConnectedSpreadsheet> {
  const referenceMonth = options.referenceMonth || getCurrentMonthKey();

  const created = await sheetsFetch<RawSpreadsheetMeta>(SHEETS_API_BASE, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: options.title.trim() || 'Contas da Casa — Fluxo',
        locale: 'pt_BR',
      },
      sheets: [
        { properties: { sheetId: 201, title: 'Acerto', gridProperties: { rowCount: 60, columnCount: 6, frozenRowCount: 1 } } },
        { properties: { sheetId: 202, title: 'Contas Fixas', gridProperties: { rowCount: 1000, columnCount: 9, frozenRowCount: 1 } } },
        { properties: { sheetId: 203, title: 'Investimentos', gridProperties: { rowCount: 1000, columnCount: 8, frozenRowCount: 1 } } },
        { properties: { sheetId: 204, title: 'Cartão Conjunto', gridProperties: { rowCount: 1000, columnCount: 10, frozenRowCount: 1 } } },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const settlementRows = buildSettlementRows(referenceMonth, options.config);

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'Acerto'!A1:D${settlementRows.length}`, values: settlementRows },
          { range: `'Contas Fixas'!A1:I1`, values: [[...FIXED_HEADERS]] },
          { range: `'Investimentos'!A1:H1`, values: [[...INVESTMENT_HEADERS]] },
          { range: `'Cartão Conjunto'!A1:J1`, values: [[...CARD_HEADERS]] },
        ],
      }),
    }
  );

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: buildFormattingRequests({
          summary: 201,
          fixed: 202,
          investments: 203,
          card: 204,
        }),
      }),
    }
  );

  return fetchSpreadsheetMetadata(token, spreadsheetId);
}

export async function addHouseholdTabsToExisting(
  token: string,
  spreadsheet: ConnectedSpreadsheet,
  referenceMonth: string,
  config: HouseholdConfig
): Promise<ConnectedSpreadsheet> {
  const existing = new Set(spreadsheet.tabs.map((t) => t.title));
  const addRequests: object[] = [];

  const defs = [
    { title: 'Acerto', rows: 60, cols: 6 },
    { title: 'Contas Fixas', rows: 1000, cols: 9 },
    { title: 'Investimentos', rows: 1000, cols: 8 },
    { title: 'Cartão Conjunto', rows: 1000, cols: 10 },
  ];

  for (const d of defs) {
    if (!existing.has(d.title)) {
      addRequests.push({
        addSheet: {
          properties: {
            title: d.title,
            gridProperties: { rowCount: d.rows, columnCount: d.cols, frozenRowCount: 1 },
          },
        },
      });
    }
  }

  if (addRequests.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheet.spreadsheetId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ requests: addRequests }),
      }
    );
  }

  const refreshed = await fetchSpreadsheetMetadata(token, spreadsheet.spreadsheetId);
  const dataUpdates: Array<{ range: string; values: (string | number)[][] }> = [];
  const formatIds: { summary?: number; fixed?: number; investments?: number; card?: number } = {};

  if (!existing.has('Acerto')) {
    const rows = buildSettlementRows(referenceMonth, config);
    dataUpdates.push({ range: `'Acerto'!A1:D${rows.length}`, values: rows });
    formatIds.summary = refreshed.tabs.find((t) => t.title === 'Acerto')?.sheetId;
  }
  if (!existing.has('Contas Fixas')) {
    dataUpdates.push({ range: `'Contas Fixas'!A1:I1`, values: [[...FIXED_HEADERS]] });
    formatIds.fixed = refreshed.tabs.find((t) => t.title === 'Contas Fixas')?.sheetId;
  }
  if (!existing.has('Investimentos')) {
    dataUpdates.push({ range: `'Investimentos'!A1:H1`, values: [[...INVESTMENT_HEADERS]] });
    formatIds.investments = refreshed.tabs.find((t) => t.title === 'Investimentos')?.sheetId;
  }
  if (!existing.has('Cartão Conjunto')) {
    dataUpdates.push({ range: `'Cartão Conjunto'!A1:J1`, values: [[...CARD_HEADERS]] });
    formatIds.card = refreshed.tabs.find((t) => t.title === 'Cartão Conjunto')?.sheetId;
  }

  if (dataUpdates.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheet.spreadsheetId)}/values:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: dataUpdates }),
      }
    );
  }

  const fmtReqs = buildFormattingRequests(formatIds);
  if (fmtReqs.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheet.spreadsheetId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ requests: fmtReqs }),
      }
    );
  }

  return refreshed;
}

export async function readHouseholdConfig(
  token: string,
  spreadsheetId: string,
  summaryTab: string | null
): Promise<HouseholdConfig> {
  if (!summaryTab) return DEFAULT_HOUSEHOLD_CONFIG;

  try {
    const range = encodeURIComponent(`${quoteTab(summaryTab)}!A2:B5`);
    const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}`;
    const data = await sheetsFetch<{ values?: string[][] }>(url, token);
    const rows = data.values || [];
    const label0 = normalizeText(rows[0]?.[0] || '');
    if (!label0.includes('pessoa a')) {
      return DEFAULT_HOUSEHOLD_CONFIG;
    }
    return {
      personAName: (rows[0]?.[1] || '').trim() || 'Pessoa A',
      personBName: (rows[1]?.[1] || '').trim() || 'Pessoa B',
      cardBillPayer: parseCardBillPayer(rows[3]?.[1]),
    };
  } catch {
    return DEFAULT_HOUSEHOLD_CONFIG;
  }
}

export async function saveHouseholdConfig(
  token: string,
  spreadsheetId: string,
  summaryTab: string,
  config: HouseholdConfig,
  referenceMonth: string
): Promise<void> {
  const range = encodeURIComponent(`${quoteTab(summaryTab)}!B2:B5`);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}?valueInputOption=USER_ENTERED`;
  await sheetsFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({
      values: [
        [config.personAName.trim() || 'Pessoa A'],
        [config.personBName.trim() || 'Pessoa B'],
        [referenceMonth],
        [config.cardBillPayer],
      ],
    }),
  });
}

// --- FIXED BILLS ---

export async function readFixedBills(
  token: string,
  spreadsheetId: string,
  tabName: string | null
): Promise<FixedBill[]> {
  if (!tabName) return [];
  const range = encodeURIComponent(`${quoteTab(tabName)}!A1:I2000`);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}?valueRenderOption=UNFORMATTED_VALUE`;
  const data = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const values = data.values || [];
  if (values.length <= 1) return [];

  const items: FixedBill[] = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r || r.every((c) => c === '' || c === null || c === undefined)) continue;
    const name = String(r[3] ?? '').trim();
    const amount = Math.abs(parseFlexibleAmount(r[5]));
    if (!name && amount === 0) continue;
    items.push({
      id: String(r[0] ?? '').trim() || `FIX-${i + 1}`,
      rowIndex: i + 1,
      date: parseFlexibleDate(r[1]),
      name: name || 'Conta fixa',
      category: String(r[4] ?? '').trim() || 'Outros',
      amount,
      paidBy: parsePayerOption(r[6]),
      status: parseEntryStatus(r[7]),
      notes: String(r[8] ?? '').trim(),
    });
  }
  return items;
}

export async function appendFixedBills(
  token: string,
  spreadsheetId: string,
  tabName: string,
  items: NewFixedBill[]
): Promise<void> {
  if (items.length === 0) return;
  const rows = items.map((b) => [
    generateId('FIX'),
    b.date,
    getMonthKeyFromDate(b.date),
    b.name.trim(),
    b.category.trim() || 'Outros',
    Number(b.amount.toFixed(2)),
    b.paidBy,
    b.status,
    b.notes.trim(),
  ]);
  const range = encodeURIComponent(`${quoteTab(tabName)}!A:I`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    { method: 'POST', body: JSON.stringify({ values: rows }) }
  );
}

export async function updateFixedBill(
  token: string,
  spreadsheetId: string,
  tabName: string,
  item: FixedBill
): Promise<void> {
  const row = [
    item.id,
    item.date,
    getMonthKeyFromDate(item.date),
    item.name.trim(),
    item.category.trim() || 'Outros',
    Number(item.amount.toFixed(2)),
    item.paidBy,
    item.status,
    item.notes.trim(),
  ];
  const range = encodeURIComponent(`${quoteTab(tabName)}!A${item.rowIndex}:I${item.rowIndex}`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    { method: 'PUT', body: JSON.stringify({ values: [row] }) }
  );
}

// --- INVESTMENTS ---

export async function readInvestments(
  token: string,
  spreadsheetId: string,
  tabName: string | null
): Promise<InvestmentItem[]> {
  if (!tabName) return [];
  const range = encodeURIComponent(`${quoteTab(tabName)}!A1:H2000`);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}?valueRenderOption=UNFORMATTED_VALUE`;
  const data = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const values = data.values || [];
  if (values.length <= 1) return [];

  const items: InvestmentItem[] = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r || r.every((c) => c === '' || c === null || c === undefined)) continue;
    const name = String(r[3] ?? '').trim();
    const amount = Math.abs(parseFlexibleAmount(r[4]));
    if (!name && amount === 0) continue;
    items.push({
      id: String(r[0] ?? '').trim() || `INV-${i + 1}`,
      rowIndex: i + 1,
      date: parseFlexibleDate(r[1]),
      name: name || 'Fundo de investimento',
      amount,
      paidBy: parsePayerOption(r[5]),
      status: parseEntryStatus(r[6]),
      notes: String(r[7] ?? '').trim(),
    });
  }
  return items;
}

export async function appendInvestments(
  token: string,
  spreadsheetId: string,
  tabName: string,
  items: NewInvestmentItem[]
): Promise<void> {
  if (items.length === 0) return;
  const rows = items.map((inv) => [
    generateId('INV'),
    inv.date,
    getMonthKeyFromDate(inv.date),
    inv.name.trim(),
    Number(inv.amount.toFixed(2)),
    inv.paidBy,
    inv.status,
    inv.notes.trim(),
  ]);
  const range = encodeURIComponent(`${quoteTab(tabName)}!A:H`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    { method: 'POST', body: JSON.stringify({ values: rows }) }
  );
}

export async function updateInvestment(
  token: string,
  spreadsheetId: string,
  tabName: string,
  item: InvestmentItem
): Promise<void> {
  const row = [
    item.id,
    item.date,
    getMonthKeyFromDate(item.date),
    item.name.trim(),
    Number(item.amount.toFixed(2)),
    item.paidBy,
    item.status,
    item.notes.trim(),
  ];
  const range = encodeURIComponent(`${quoteTab(tabName)}!A${item.rowIndex}:H${item.rowIndex}`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    { method: 'PUT', body: JSON.stringify({ values: [row] }) }
  );
}

// --- JOINT CREDIT CARD (A / B / A+B) ---

export async function readJointCardItems(
  token: string,
  spreadsheetId: string,
  tabName: string | null
): Promise<JointCardItem[]> {
  if (!tabName) return [];
  const range = encodeURIComponent(`${quoteTab(tabName)}!A1:J2000`);
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}/values/${range}?valueRenderOption=UNFORMATTED_VALUE`;
  const data = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const values = data.values || [];
  if (values.length <= 1) return [];

  const items: JointCardItem[] = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    if (!r || r.every((c) => c === '' || c === null || c === undefined)) continue;
    const description = String(r[3] ?? '').trim();
    const amount = Math.abs(parseFlexibleAmount(r[6]));
    if (!description && amount === 0) continue;
    items.push({
      id: String(r[0] ?? '').trim() || `CC-${i + 1}`,
      rowIndex: i + 1,
      date: parseFlexibleDate(r[1]),
      description: description || 'Compra no cartão',
      owner: parseCardOwner(r[4]),
      installment: String(r[5] ?? '').trim(),
      amount,
      notes: String(r[9] ?? '').trim(),
    });
  }
  return items;
}

function cardShares(owner: JointCardItem['owner'], amount: number): [number, number] {
  if (owner === 'A') return [Number(amount.toFixed(2)), 0];
  if (owner === 'B') return [0, Number(amount.toFixed(2))];
  const half = Number((amount / 2).toFixed(2));
  return [half, Number((amount - half).toFixed(2))];
}

export async function appendJointCardItems(
  token: string,
  spreadsheetId: string,
  tabName: string,
  items: NewJointCardItem[]
): Promise<void> {
  if (items.length === 0) return;
  const rows = items.map((c) => {
    const [shareA, shareB] = cardShares(c.owner, c.amount);
    return [
      generateId('CC'),
      c.date,
      getMonthKeyFromDate(c.date),
      c.description.trim(),
      c.owner,
      c.installment.trim(),
      Number(c.amount.toFixed(2)),
      shareA,
      shareB,
      c.notes.trim(),
    ];
  });
  const range = encodeURIComponent(`${quoteTab(tabName)}!A:J`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    { method: 'POST', body: JSON.stringify({ values: rows }) }
  );
}

export async function updateJointCardItem(
  token: string,
  spreadsheetId: string,
  tabName: string,
  item: JointCardItem
): Promise<void> {
  const [shareA, shareB] = cardShares(item.owner, item.amount);
  const row = [
    item.id,
    item.date,
    getMonthKeyFromDate(item.date),
    item.description.trim(),
    item.owner,
    item.installment.trim(),
    Number(item.amount.toFixed(2)),
    shareA,
    shareB,
    item.notes.trim(),
  ];
  const range = encodeURIComponent(`${quoteTab(tabName)}!A${item.rowIndex}:J${item.rowIndex}`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    token,
    { method: 'PUT', body: JSON.stringify({ values: [row] }) }
  );
}

// --- SHARED ROW DELETE ---

export async function deleteSheetRow(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowIndex: number
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowIndex - 1,
                endIndex: rowIndex,
              },
            },
          },
        ],
      }),
    }
  );
}
