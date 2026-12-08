import { useMemo, useState, type ChangeEvent } from 'react';
import { ClipboardPaste, FileUp, Upload } from 'lucide-react';
import {
  NewFixedBill,
  NewInvestmentItem,
  NewJointCardItem,
} from '../types/finance';
import {
  formatBRL,
  formatDateBR,
  getTodayISO,
  normalizeText,
  parseCardOwner,
  parseDelimitedText,
  parseEntryStatus,
  parseFlexibleAmount,
  parseFlexibleDate,
  parsePayerOption,
} from '../utils/format';

type ImportTarget = 'card' | 'fixed' | 'investments';

interface ImportViewProps {
  monthKey: string;
  hasFixedTab: boolean;
  hasInvestmentsTab: boolean;
  hasCardTab: boolean;
  busy: boolean;
  onImportFixed: (items: NewFixedBill[]) => void;
  onImportInvestments: (items: NewInvestmentItem[]) => void;
  onImportCard: (items: NewJointCardItem[]) => void;
}

export function ImportView({
  monthKey,
  hasFixedTab,
  hasInvestmentsTab,
  hasCardTab,
  busy,
  onImportFixed,
  onImportInvestments,
  onImportCard,
}: ImportViewProps) {
  const [target, setTarget] = useState<ImportTarget>('card');
  const [mode, setMode] = useState<'paste' | 'csv'>('paste');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);

  const [colDate, setColDate] = useState(-1);
  const [colDesc, setColDesc] = useState(-1);
  const [colAmount, setColAmount] = useState(-1);
  const [colWho, setColWho] = useState(-1); // owner (A/B/A+B) or paidBy (A/B/50/50)
  const [colExtra, setColExtra] = useState(-1); // installment (card) or category (fixed)
  const [colStatus, setColStatus] = useState(-1);

  const parsed = useMemo(() => parseDelimitedText(rawText), [rawText]);

  const autoDetect = (headers: string[]) => {
    const norm = headers.map(normalizeText);
    const find = (patterns: string[]) =>
      norm.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

    setColDate(find(['data', 'vencimento', 'dia', 'date']));
    setColDesc(
      find(['descri', 'conta', 'item', 'compra', 'fundo', 'nome', 'estabelecimento', 'lancamento'])
    );
    setColAmount(find(['valor', 'preco', 'total', 'quantia', 'custo', 'r$']));
    setColWho(
      find(['resp', 'quem', 'pessoa', 'dono', 'letra', 'marca', 'a/b', 'pagou', 'aport'])
    );
    setColExtra(find(['parcela', 'categ', 'grupo']));
    setColStatus(find(['status', 'situac', 'pago']));
  };

  const loadRaw = (text: string, source: string | null) => {
    setRawText(text);
    setFileName(source);
    const table = parseDelimitedText(text);
    if (table.headers.length > 0) autoDetect(table.headers);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    loadRaw(await file.text(), file.name);
    e.target.value = '';
  };

  const fallbackDate = getTodayISO().startsWith(monthKey) ? getTodayISO() : `${monthKey}-05`;

  const cardPreview = useMemo<NewJointCardItem[]>(() => {
    if (target !== 'card') return [];
    return parsed.rows
      .map((r) => {
        const desc = colDesc >= 0 ? (r[colDesc] || '').trim() : '';
        const amount = Math.abs(parseFlexibleAmount(colAmount >= 0 ? r[colAmount] : ''));
        if (!desc && amount === 0) return null;
        return {
          date: colDate >= 0 && r[colDate]?.trim() ? parseFlexibleDate(r[colDate]) : fallbackDate,
          description: desc || 'Compra importada',
          owner: colWho >= 0 ? parseCardOwner(r[colWho]) : 'A+B',
          installment: colExtra >= 0 ? (r[colExtra] || '').trim() : '',
          amount,
          notes: '',
        };
      })
      .filter((x): x is NewJointCardItem => x !== null);
  }, [target, parsed.rows, colDate, colDesc, colAmount, colWho, colExtra, fallbackDate]);

  const fixedPreview = useMemo<NewFixedBill[]>(() => {
    if (target !== 'fixed') return [];
    return parsed.rows
      .map((r) => {
        const name = colDesc >= 0 ? (r[colDesc] || '').trim() : '';
        const amount = Math.abs(parseFlexibleAmount(colAmount >= 0 ? r[colAmount] : ''));
        if (!name && amount === 0) return null;
        return {
          date: colDate >= 0 && r[colDate]?.trim() ? parseFlexibleDate(r[colDate]) : fallbackDate,
          name: name || 'Conta fixa',
          category: colExtra >= 0 && r[colExtra]?.trim() ? r[colExtra].trim() : 'Outros',
          amount,
          paidBy: colWho >= 0 && r[colWho]?.trim() ? parsePayerOption(r[colWho]) : 'A',
          status: colStatus >= 0 && r[colStatus]?.trim() ? parseEntryStatus(r[colStatus]) : 'Pago',
          notes: '',
        };
      })
      .filter((x): x is NewFixedBill => x !== null);
  }, [target, parsed.rows, colDate, colDesc, colAmount, colWho, colExtra, colStatus, fallbackDate]);

  const investPreview = useMemo<NewInvestmentItem[]>(() => {
    if (target !== 'investments') return [];
    return parsed.rows
      .map((r) => {
        const name = colDesc >= 0 ? (r[colDesc] || '').trim() : '';
        const amount = Math.abs(parseFlexibleAmount(colAmount >= 0 ? r[colAmount] : ''));
        if (!name && amount === 0) return null;
        return {
          date: colDate >= 0 && r[colDate]?.trim() ? parseFlexibleDate(r[colDate]) : fallbackDate,
          name: name || 'Fundo',
          amount,
          paidBy: colWho >= 0 && r[colWho]?.trim() ? parsePayerOption(r[colWho]) : '50/50',
          status: colStatus >= 0 && r[colStatus]?.trim() ? parseEntryStatus(r[colStatus]) : 'Pago',
          notes: '',
        };
      })
      .filter((x): x is NewInvestmentItem => x !== null);
  }, [target, parsed.rows, colDate, colDesc, colAmount, colWho, colStatus, fallbackDate]);

  const activeCount =
    target === 'card'
      ? cardPreview.length
      : target === 'fixed'
        ? fixedPreview.length
        : investPreview.length;

  const activeTotal =
    target === 'card'
      ? cardPreview.reduce((s, i) => s + i.amount, 0)
      : target === 'fixed'
        ? fixedPreview.reduce((s, i) => s + i.amount, 0)
        : investPreview.reduce((s, i) => s + i.amount, 0);

  const targetReady =
    (target === 'card' && hasCardTab) ||
    (target === 'fixed' && hasFixedTab) ||
    (target === 'investments' && hasInvestmentsTab);

  const handleImport = () => {
    if (!targetReady || activeCount === 0) return;
    if (target === 'card') onImportCard(cardPreview);
    else if (target === 'fixed') onImportFixed(fixedPreview);
    else onImportInvestments(investPreview);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-1 max-w-2xl">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Importar da sua planilha antiga (de outra conta)
          </h2>
          <p className="text-sm text-slate-600">
            Escolha qual parte da planilha você quer importar agora, copie as linhas da sua planilha
            antiga (<span className="font-mono text-xs">Ctrl+C</span>) e cole abaixo — ou envie um
            arquivo CSV. As marcações <strong>A</strong>, <strong>B</strong> e{' '}
            <strong>A+B</strong> são reconhecidas automaticamente.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1">
            {[
              { id: 'card' as const, label: 'Cartão Conjunto (A / B / A+B)' },
              { id: 'fixed' as const, label: 'Contas Fixas (÷ 2)' },
              { id: 'investments' as const, label: 'Investimentos (÷ 2)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTarget(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  target === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('paste')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'paste'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Colar células
            </button>
            <button
              type="button"
              onClick={() => setMode('csv')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'csv'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileUp className="h-3.5 w-3.5" />
              Enviar CSV
            </button>
          </div>
        </div>

        {mode === 'paste' ? (
          <div>
            <label htmlFor="paste-box" className="mb-1.5 block text-xs font-medium text-slate-700">
              Cole as linhas com o cabeçalho na primeira linha
            </label>
            <textarea
              id="paste-box"
              rows={7}
              value={rawText}
              onChange={(e) => loadRaw(e.target.value, null)}
              placeholder={
                target === 'card'
                  ? 'Data\tDescrição\tResponsável\tValor\n04/12/2026\tFarmácia\tA\t89,90\n05/12/2026\tRestaurante\tA+B\t140,00'
                  : target === 'fixed'
                    ? 'Conta\tValor\tQuem pagou\tStatus\nAluguel\t2200,00\tA\tPago\nLuz\t185,40\tB\tPago'
                    : 'Fundo\tValor\tQuem aportou\nReserva da casa\t800,00\t50/50'
              }
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 font-mono text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
            />
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center transition-colors hover:border-teal-700 hover:bg-teal-50/30">
            <Upload className="h-6 w-6 text-slate-400" aria-hidden="true" />
            <span className="mt-2 text-sm font-medium text-slate-800">
              {fileName ? `Arquivo: ${fileName}` : 'Clique para selecionar um arquivo .csv ou .tsv'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Na sua outra conta: Arquivo → Fazer download → Valores separados por vírgula (.csv).
            </span>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        )}

        {rawText && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {parsed.headers.length} coluna(s) · {parsed.rows.length} linha(s)
            </span>
            <button
              type="button"
              onClick={() => {
                setRawText('');
                setFileName(null);
              }}
              className="underline hover:text-slate-900"
            >
              Limpar
            </button>
          </div>
        )}
      </section>

      {parsed.headers.length > 0 && (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Conferir colunas
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  id: 'desc',
                  label:
                    target === 'card'
                      ? 'Descrição *'
                      : target === 'fixed'
                        ? 'Nome da conta *'
                        : 'Nome do fundo *',
                  value: colDesc,
                  set: setColDesc,
                },
                { id: 'amount', label: 'Valor (R$) *', value: colAmount, set: setColAmount },
                {
                  id: 'who',
                  label:
                    target === 'card'
                      ? 'Letra (A / B / A+B)'
                      : target === 'fixed'
                        ? 'Quem pagou (A / B / 50/50)'
                        : 'Quem aportou (A / B / 50/50)',
                  value: colWho,
                  set: setColWho,
                },
                { id: 'date', label: 'Data (opcional)', value: colDate, set: setColDate },
                ...(target !== 'investments'
                  ? [
                      {
                        id: 'extra',
                        label: target === 'card' ? 'Parcela (opcional)' : 'Categoria (opcional)',
                        value: colExtra,
                        set: setColExtra,
                      },
                    ]
                  : []),
                ...(target !== 'card'
                  ? [
                      {
                        id: 'status',
                        label: 'Status (Pago / Pendente)',
                        value: colStatus,
                        set: setColStatus,
                      },
                    ]
                  : []),
              ].map((field) => (
                <div key={field.id}>
                  <label
                    htmlFor={`imp-${field.id}`}
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {field.label}
                  </label>
                  <select
                    id={`imp-${field.id}`}
                    value={field.value}
                    onChange={(e) => field.set(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-700 focus:outline-none"
                  >
                    <option value={-1}>Não usar (padrão)</option>
                    {parsed.headers.map((h, i) => (
                      <option key={`${h}-${i}`} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Prévia ({activeCount} item(ns))
                </h3>
                <p className="font-mono text-xs tabular-nums text-slate-500">
                  Soma total: {formatBRL(activeTotal)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleImport}
                disabled={busy || !targetReady || activeCount === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-45 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                {targetReady
                  ? `Importar ${activeCount} linha(s)`
                  : 'Crie as abas otimizadas primeiro'}
              </button>
            </div>

            {activeCount > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-4 py-2.5 font-medium">Data</th>
                      <th className="px-3 py-2.5 font-medium">Item</th>
                      <th className="px-3 py-2.5 font-medium">
                        {target === 'card' ? 'Marcação' : 'Quem pagou'}
                      </th>
                      <th className="px-4 py-2.5 font-medium text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {target === 'card' &&
                      cardPreview.slice(0, 12).map((c, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 font-mono tabular-nums">{formatDateBR(c.date)}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{c.description}</td>
                          <td className="px-3 py-2 font-mono font-semibold text-teal-700">{c.owner}</td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums">{formatBRL(c.amount)}</td>
                        </tr>
                      ))}
                    {target === 'fixed' &&
                      fixedPreview.slice(0, 12).map((f, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 font-mono tabular-nums">{formatDateBR(f.date)}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{f.name}</td>
                          <td className="px-3 py-2 font-mono">{f.paidBy}</td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums">{formatBRL(f.amount)}</td>
                        </tr>
                      ))}
                    {target === 'investments' &&
                      investPreview.slice(0, 12).map((inv, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 font-mono tabular-nums">{formatDateBR(inv.date)}</td>
                          <td className="px-3 py-2 font-medium text-slate-900">{inv.name}</td>
                          <td className="px-3 py-2 font-mono">{inv.paidBy}</td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums">{formatBRL(inv.amount)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {activeCount > 12 && (
                  <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-500">
                    Mostrando os primeiros 12 de {activeCount} itens.
                  </p>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
