import { useMemo, useState, type FormEvent } from 'react';
import { Check, Clock, Copy, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  EntryStatus,
  FIXED_BILL_CATEGORIES,
  FIXED_BILL_PRESETS,
  FixedBill,
  HouseholdConfig,
  NewFixedBill,
  PayerOption,
} from '../types/finance';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  getTodayISO,
  parseFlexibleAmount,
} from '../utils/format';

interface FixedBillsViewProps {
  monthKey: string;
  items: FixedBill[];
  previousMonthItems: FixedBill[];
  config: HouseholdConfig;
  hasTab: boolean;
  loading: boolean;
  busy: boolean;
  onAdd: (items: NewFixedBill[]) => Promise<void>;
  onUpdate: (item: FixedBill) => void;
  onDelete: (item: FixedBill) => void;
  onInitializeTabs: () => void;
}

export function FixedBillsView({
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
}: FixedBillsViewProps) {
  const nameA = config.personAName || 'Pessoa A';
  const nameB = config.personBName || 'Pessoa B';

  const defaultDate = getTodayISO().startsWith(monthKey) ? getTodayISO() : `${monthKey}-05`;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Utilidades');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [paidBy, setPaidBy] = useState<PayerOption>('A');
  const [status, setStatus] = useState<EntryStatus>('Pago');
  const [notes, setNotes] = useState('');
  const [editing, setEditing] = useState<FixedBill | null>(null);

  const totals = useMemo(() => {
    const total = items.reduce((s, b) => s + b.amount, 0);
    const pending = items.filter((b) => b.status === 'Pendente').reduce((s, b) => s + b.amount, 0);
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
        category,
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
        category,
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

  const startEdit = (item: FixedBill) => {
    setEditing(item);
    setName(item.name);
    setCategory(item.category);
    setAmountInput(item.amount.toFixed(2).replace('.', ','));
    setDate(item.date);
    setPaidBy(item.paidBy);
    setStatus(item.status);
    setNotes(item.notes);
  };

  const cancelEdit = () => {
    setEditing(null);
    setName('');
    setAmountInput('');
    setNotes('');
  };

  const handleAddPresets = async () => {
    const existingNames = new Set(items.map((i) => i.name.toLowerCase()));
    const toCreate: NewFixedBill[] = FIXED_BILL_PRESETS.filter(
      (p) => !existingNames.has(p.name.toLowerCase())
    ).map((p) => ({
      date: `${monthKey}-05`,
      name: p.name,
      category: p.category,
      amount: 0,
      paidBy: 'A',
      status: 'Pendente',
      notes: '',
    }));
    if (toCreate.length === 0) return;
    await onAdd(toCreate);
  };

  const handleCopyPreviousMonth = async () => {
    if (previousMonthItems.length === 0) return;
    const copies: NewFixedBill[] = previousMonthItems.map((prev) => ({
      date: `${monthKey}-${prev.date.slice(8, 10) || '05'}`,
      name: prev.name,
      category: prev.category,
      amount: prev.amount,
      paidBy: prev.paidBy,
      status: 'Pendente',
      notes: prev.notes,
    }));
    await onAdd(copies);
  };

  const payerLabel = (p: PayerOption) =>
    p === 'A' ? `${nameA} (A)` : p === 'B' ? `${nameB} (B)` : '50/50 (metade cada)';

  if (!hasTab) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-amber-950">
          <p className="font-semibold">Aba &ldquo;Contas Fixas&rdquo; não encontrada.</p>
          <p className="text-xs text-amber-800 mt-0.5">
            Crie a estrutura de 4 abas nesta planilha para registrar suas contas divididas por 2.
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
      {/* Top strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total das contas fixas</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(totals.total)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Valor para cada pessoa (÷ 2)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-teal-700">
            {formatBRL(totals.half)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Ainda pendente</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {formatBRL(totals.pending)}
          </p>
        </div>
      </section>

      {/* Quick add / edit form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            {editing ? `Editando: ${editing.name}` : 'Adicionar conta fixa (dividida por 2)'}
          </h2>
          {editing ? (
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar edição
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {previousMonthItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyPreviousMonth}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Repetir mês anterior ({previousMonthItems.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleAddPresets}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Pré-lançar contas da casa
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <label htmlFor="fix-name" className="mb-1 block text-xs text-slate-600">
              Conta
            </label>
            <input
              id="fix-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Água, Luz, Aluguel, Mercado..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="fix-amount" className="mb-1 block text-xs text-slate-600">
              Valor total (R$)
            </label>
            <input
              id="fix-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="fix-payer" className="mb-1 block text-xs text-slate-600">
              Quem pagou?
            </label>
            <select
              id="fix-payer"
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value as PayerOption)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="A">{nameA} (A)</option>
              <option value="B">{nameB} (B)</option>
              <option value="50/50">50/50 (cada um pagou metade)</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="fix-cat" className="mb-1 block text-xs text-slate-600">
              Categoria
            </label>
            <select
              id="fix-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {FIXED_BILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="fix-status" className="mb-1 block text-xs text-slate-600">
              Status
            </label>
            <select
              id="fix-status"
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
              className="inline-flex h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              {editing ? 'OK' : <Plus className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          O valor do <strong>Cartão Conjunto</strong> entra automaticamente no Acerto pela aba
          própria — não precisa lançar aqui para não somar duas vezes.
        </p>
      </form>

      {/* Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Carregando contas fixas...</div>
        ) : items.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="font-display text-sm font-semibold text-slate-900">
              Nenhuma conta fixa em {formatMonthLabel(monthKey)}
            </p>
            <p className="text-xs text-slate-500">
              Clique em <strong>Pré-lançar contas da casa</strong> acima para criar Aluguel, Água,
              Luz, Internet, Cartão de mercado e Plano odontológico de uma vez.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="px-4 py-2.5 font-medium">Conta</th>
                  <th className="px-3 py-2.5 font-medium">Data</th>
                  <th className="px-3 py-2.5 font-medium">Quem pagou</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium text-right">Valor total</th>
                  <th className="px-3 py-2.5 font-medium text-right">Cada um (÷ 2)</th>
                  <th className="px-4 py-2.5 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id + item.rowIndex} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.category}</p>
                    </td>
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
                          title="Editar valor ou pagador"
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
