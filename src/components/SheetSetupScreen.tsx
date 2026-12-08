import { useState, type FormEvent } from 'react';
import { ArrowLeft, FileSpreadsheet, Link2, LogOut, Plus } from 'lucide-react';
import { CardBillPayer, HouseholdConfig } from '../types/finance';
import { getCurrentMonthKey } from '../utils/format';

interface SheetSetupScreenProps {
  userEmail: string;
  userName: string;
  canCancel?: boolean;
  onCancel?: () => void;
  onLogout: () => void;
  onCreateNew: (
    title: string,
    referenceMonth: string,
    config: HouseholdConfig
  ) => Promise<void>;
  onConnectExisting: (inputUrlOrId: string) => Promise<void>;
  busy: boolean;
  error: string | null;
}

export function SheetSetupScreen({
  userEmail,
  userName,
  canCancel = false,
  onCancel,
  onLogout,
  onCreateNew,
  onConnectExisting,
  busy,
  error,
}: SheetSetupScreenProps) {
  const firstName = userName ? userName.split(' ')[0] : 'Pessoa A';
  const [title, setTitle] = useState('Contas da Casa — Fluxo');
  const [referenceMonth, setReferenceMonth] = useState(getCurrentMonthKey());
  const [personAName, setPersonAName] = useState(firstName);
  const [personBName, setPersonBName] = useState('Pessoa B');
  const [cardBillPayer, setCardBillPayer] = useState<CardBillPayer>('A');
  const [sheetUrl, setSheetUrl] = useState('');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateNew(title, referenceMonth, {
      personAName: personAName.trim() || 'Pessoa A',
      personBName: personBName.trim() || 'Pessoa B',
      cardBillPayer,
    });
  };

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    if (!sheetUrl.trim()) return;
    await onConnectExisting(sheetUrl);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-6 py-4">
          <div className="flex items-center gap-4">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Fluxo
            </span>
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 text-sm text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar ao painel
              </button>
            )}
          </div>

          <div className="flex items-center gap-4 text-sm">
            <span className="hidden sm:inline text-slate-600 truncate max-w-[240px]">
              {userName || userEmail}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-10 max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Configure a planilha da sua casa
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Crie uma planilha nova com as 4 abas otimizadas (Acerto automático, Contas Fixas ÷ 2,
            Investimentos ÷ 2 e Cartão Conjunto A/B/A+B) ou abra uma planilha que já existe.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleCreate}
            className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-teal-700">Recomendado</p>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Criar nova planilha otimizada
                </h2>
                <p className="text-sm text-slate-600">
                  Já vem com fórmulas prontas para calcular a diferença entre A e B todo mês.
                </p>
              </div>
              <FileSpreadsheet className="h-6 w-6 shrink-0 text-teal-700" aria-hidden="true" />
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="sheet-title"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Nome da planilha
                  </label>
                  <input
                    id="sheet-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ref-month"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Mês inicial
                  </label>
                  <input
                    id="ref-month"
                    type="month"
                    value={referenceMonth}
                    onChange={(e) => setReferenceMonth(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="person-a"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Nome da pessoa A (letra &ldquo;A&rdquo;)
                  </label>
                  <input
                    id="person-a"
                    type="text"
                    required
                    value={personAName}
                    onChange={(e) => setPersonAName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="person-b"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Nome da pessoa B (letra &ldquo;B&rdquo;)
                  </label>
                  <input
                    id="person-b"
                    type="text"
                    required
                    value={personBName}
                    onChange={(e) => setPersonBName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="card-payer"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Quem costuma pagar a fatura do cartão conjunto no banco?
                </label>
                <select
                  id="card-payer"
                  value={cardBillPayer}
                  onChange={(e) => setCardBillPayer(e.target.value as CardBillPayer)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="A">{personAName.trim() || 'Pessoa A'} (A) paga a fatura inteira</option>
                  <option value="B">{personBName.trim() || 'Pessoa B'} (B) paga a fatura inteira</option>
                  <option value="Cada um paga sua parte">Cada um paga sua parte direto</option>
                </select>
                <p className="mt-1.5 text-xs text-slate-500">
                  Você pode alterar os nomes e quem paga o cartão a qualquer momento.
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {busy ? 'Criando planilha no Google Sheets...' : 'Criar planilha no Google Sheets'}
            </button>
          </form>

          <form
            onSubmit={handleConnect}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">Já tenho um link</p>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Conectar planilha existente
                </h2>
                <p className="text-sm text-slate-600">
                  Cole o link de uma planilha já criada (se ela ainda não tiver as 4 abas, podemos
                  adicioná-las sem apagar nada).
                </p>
              </div>
              <Link2 className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
            </div>

            <div>
              <label
                htmlFor="existing-url"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Link ou ID da planilha
              </label>
              <input
                id="existing-url"
                type="text"
                required
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Para trazer dados de outra conta do Google, compartilhe como Editor com{' '}
                <span className="font-medium text-slate-700">{userEmail}</span> ou crie uma planilha
                nova ao lado e importe via CSV / copiar e colar.
              </p>
            </div>

            <button
              type="submit"
              disabled={busy || !sheetUrl.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {busy ? 'Conectando...' : 'Abrir planilha'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
