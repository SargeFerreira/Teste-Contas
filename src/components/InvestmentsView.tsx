import { useMemo, useState, type FormEvent } from 'react';
import { Check, Clock, Copy, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  EntryStatus,
  HouseholdConfig,
  InvestmentItem,
  NewInvestmentItem,
  PayerOption,
} from '../types/finance';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  getTodayISO,
  parseFlexibleAmount,
} from '../utils/format';

interface InvestmentsViewProps {
  monthKey: string;
  items: InvestmentItem[];
  previousMonthItems: InvestmentItem[];
  config: HouseholdConfig;
  hasTab: boolean;
  loading: boolean;
  busy: boolean;
  onAdd: (items: NewInvestmentItem[]) => Promise<void>;
  onUpdate: (item: InvestmentItem) => void;
  onDelete: (item: InvestmentItem) => void;
  onInitializeTabs: () => void;
}

export function InvestmentsView({
  monthKey,
  items,
  previousMonthItems,
  config,
  hasTab,
  loading,
  busy,
  onAdd,
  onUpdate,
  onDelete,
  onInitializeTabs,
}: InvestmentsViewProps) {
  const nameA = config.personAName || 'Pessoa A';
  const nameB = config.personBName || 'Pessoa B';

  const defaultDate = getTodayISO().startsWith(monthKey) ? getTodayISO() : `${monthKey}-05`;

  const [name, setName] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [paidBy, setPaidBy] = useState<PayerOption>('50/50');
  const [status, setStatus] = useState<EntryStatus>('Pago');
  const [notes, setNotes] = useState('');
  const [editing, setEditing] = useState<InvestmentItem | null>(null);

  const totals = useMemo(() => {
    const total = items.reduce((s, i) => s + i.amount, 0);
    const pending = items.filter((i) => i.status === 'Pendente').reduce((s, i) => s + i.amount, 0);
    return { total, half: total / 2, pending };
  }, [items]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.abs(parseFlexibleAmount(amountInput));
    if (!name.trim()) return;

    if (editing) {
      onUpdate({
        ...editing,
        name: name.trim(),
        amount,
        date,
        paidBy,
        status,
        notes: notes.trim(),
      });
      setEditing(null);
      setName('');
      setAmountInput('');
      setNotes('');
      return;
    }

    await onAdd([
      {
        date: date.startsWith(monthKey) ? date : `${monthKey}-05`,
        name: name.trim(),
        amount,
        paidBy,
        status,
        notes: notes.trim(),
      },
    ]);
    setName('');
    setAmountInput('');
    setNotes('');
  };

  const startEdit = (item: InvestmentItem) => {
    setEditing(item);
    setName(item.name);
    setAmountInput(item.amount.toFixed(2).replace('.', ','));
    setDate(item.date);
    setPaidBy(item.paidBy);
    setStatus(item.status);
    setNotes(item.notes);
  };

  const handleCopyPrevious = async () => {
    if (previousMonthItems.length === 0) return;
    await onAdd(
      previousMonthItems.map((prev) => ({
        date: `${monthKey}-${prev.date.slice(8, 10) || '05'}`,
        name: prev.name,
        amount: prev.amount,
        paidBy: prev.paidBy,
        status: 'Pendente',
        notes: prev.notes,
      }))
    );
  };

  const payerLabel = (p: PayerOption) =>
    p === 'A' ? `${nameA} (A)` : p === 'B' ? `${nameB} (B)` : '50/50 (metade cada)';

  if (!hasTab) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-amber-950">
          <p className="font-semibold">Aba &ldquo;Investimentos&rdquo; não encontrada.</p>
          <p className="text-xs text-amber-800 mt-0.5">
            Crie a estrutura de 4 abas nesta planilha para controlar os fundos divididos por 2.
          </p>
        </div>
        <button
          type="button"
          onClick={onInitializeTabs}
          disabled={busy}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
        >
          Criar abas otimizadas
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total em investimentos</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(totals.total)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Aporte de cada pessoa (÷ 2)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-teal-700">
            {formatBRL(totals.half)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Aportes pendentes</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {formatBRL(totals.pending)}
          </p>
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            {editing ? `Editando: ${editing.name}` : 'Adicionar fundo / aplicação da casa (÷ 2)'}
          </h2>
          {editing ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setName('');
                setAmountInput('');
                setNotes('');
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar edição
            </button>
          ) : (
            previousMonthItems.length > 0 && (
              <button
                type="button"
                onClick={handleCopyPrevious}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" />
                Repetir mês anterior ({previousMonthItems.length})
              </button>
            )
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label htmlFor="inv-name" className="mb-1 block text-xs text-slate-600">
              Fundo / objetivo
            </label>
            <input
              id="inv-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Reserva da casa, Fundo viagem, Tesouro..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="inv-amount" className="mb-1 block text-xs text-slate-600">
              Valor total (R$)
            </label>
            <input
              id="inv-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="inv-payer" className="mb-1 block text-xs text-slate-600">
              Quem aportou?
            </label>
            <select
              id="inv-payer"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value as PayerOption)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="50/50">50/50 (cada um aportou metade)</option>
              <option value="A">{nameA} (A) aportou tudo</option>
              <option value="B">{nameB} (B) aportou tudo</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="inv-status" className="mb-1 block text-xs text-slate-600">
              Status
            </label>
            <select
              id="inv-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EntryStatus)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex items-end">
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="inline-flex h-[38px] w-full items-center justify-center rounded-lg bg-teal-700 px-3 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
            >
              {editing ? 'OK' : <Plus className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </form>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Carregando investimentos...</div>
        ) : items.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1">
            <p className="font-display text-sm font-semibold text-slate-900">
              Nenhum investimento lançado em {formatMonthLabel(monthKey)}
            </p>
            <p className="text-xs text-slate-500">
              Registre os fundos compartilhados da casa acima; cada valor é dividido por 2 no
              acerto mensal.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="px-4 py-2.5 font-medium">Fundo / Aplicação</th>
                  <th className="px-3 py-2.5 font-medium">Data</th>
                  <th className="px-3 py-2.5 font-medium">Quem aportou</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium text-right">Valor total</th>
                  <th className="px-3 py-2.5 font-medium text-right">Cada um (÷ 2)</th>
                  <th className="px-4 py-2.5 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id + item.rowIndex} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{item.name}</td>
                    <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatDateBR(item.date)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                      {payerLabel(item.paidBy)}
                    </td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                      <span
                        className={
                          item.status === 'Pago'
                            ? 'font-medium text-emerald-700'
                            : 'font-medium text-amber-700'
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-sm font-medium tabular-nums text-slate-900 whitespace-nowrap">
                      {formatBRL(item.amount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-sm tabular-nums text-teal-700 whitespace-nowrap">
                      {formatBRL(item.amount / 2)}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate({
                              ...item,
                              status: item.status === 'Pago' ? 'Pendente' : 'Pago',
                            })
                          }
                          title={item.status === 'Pago' ? 'Marcar pendente' : 'Marcar pago'}
                          aria-label={`Alternar status de ${item.name}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                        >
                          {item.status === 'Pago' ? (
                            <Clock className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Editar"
                          aria-label={`Editar ${item.name}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Excluir"
                          aria-label={`Excluir ${item.name}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
