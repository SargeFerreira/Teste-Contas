import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Check, Copy, CreditCard, PiggyBank, Receipt, Save } from 'lucide-react';
import {
  AppView,
  CardBillPayer,
  HouseholdConfig,
  MonthlySettlement,
} from '../types/finance';
import { buildWhatsAppSummary, formatBRL, formatMonthLabel } from '../utils/format';

interface SettlementViewProps {
  monthKey: string;
  settlement: MonthlySettlement;
  config: HouseholdConfig;
  hasSummaryTab: boolean;
  loading: boolean;
  busy: boolean;
  onSaveConfig: (next: HouseholdConfig) => void;
  onNavigate: (view: AppView) => void;
}

export function SettlementView({
  monthKey,
  settlement,
  config,
  hasSummaryTab,
  loading,
  busy,
  onSaveConfig,
  onNavigate,
}: SettlementViewProps) {
  const [personA, setPersonA] = useState(config.personAName);
  const [personB, setPersonB] = useState(config.personBName);
  const [cardBillPayer, setCardBillPayer] = useState<CardBillPayer>(config.cardBillPayer);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPersonA(config.personAName);
    setPersonB(config.personBName);
    setCardBillPayer(config.cardBillPayer);
  }, [config]);

  const configDirty =
    personA.trim() !== config.personAName.trim() ||
    personB.trim() !== config.personBName.trim() ||
    cardBillPayer !== config.cardBillPayer;

  const nameA = config.personAName || 'Pessoa A';
  const nameB = config.personBName || 'Pessoa B';

  const handleCopySummary = async () => {
    const text = buildWhatsAppSummary(monthKey, settlement, config);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const chartData = [
    {
      person: `${nameA} (A)`,
      deve: Number(settlement.shouldPayA.toFixed(2)),
      pagou: Number(settlement.actuallyPaidA.toFixed(2)),
    },
    {
      person: `${nameB} (B)`,
      deve: Number(settlement.shouldPayB.toFixed(2)),
      pagou: Number(settlement.actuallyPaidB.toFixed(2)),
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-xl border border-slate-200 bg-white" />
        <div className="h-24 rounded-xl border border-slate-200 bg-white" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Main Settlement Result Banner */}
      <section
        aria-label="Resultado do acerto mensal"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-teal-700">
              Acerto automático · {formatMonthLabel(monthKey)}
            </p>
            {settlement.grandTotal === 0 ? (
              <>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Nenhum valor lançado neste mês
                </h2>
                <p className="text-sm text-slate-600">
                  Lance suas contas fixas, fundos de investimento e a fatura do cartão conjunto
                  (marcando A, B ou A+B) para calcular automaticamente quem precisa transferir para
                  quem.
                </p>
              </>
            ) : settlement.transferFrom && settlement.transferTo && settlement.transferAmount >= 0.01 ? (
              <>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  {settlement.transferFrom === 'A' ? nameA : nameB} envia{' '}
                  <span className="font-mono tabular-nums text-teal-700">
                    {formatBRL(settlement.transferAmount)}
                  </span>{' '}
                  para {settlement.transferTo === 'A' ? nameA : nameB}
                </h2>
                <p className="text-sm text-slate-600 font-mono tabular-nums">
                  {nameA}: deve {formatBRL(settlement.shouldPayA)} · assumiu{' '}
                  {formatBRL(settlement.actuallyPaidA)} &nbsp;|&nbsp; {nameB}: deve{' '}
                  {formatBRL(settlement.shouldPayB)} · assumiu{' '}
                  {formatBRL(settlement.actuallyPaidB)}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-bold tracking-tight text-emerald-700">
                  Tudo empatado — nenhuma transferência necessária
                </h2>
                <p className="text-sm text-slate-600 font-mono tabular-nums">
                  {nameA} e {nameB} já assumiram exatamente a parte que corresponde a cada um.
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopySummary}
            disabled={settlement.grandTotal === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Resumo copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar resumo (WhatsApp)
              </>
            )}
          </button>
        </div>
      </section>

      {/* 4-Column Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <button
          type="button"
          onClick={() => onNavigate('fixed')}
          className="p-5 text-left transition-colors hover:bg-slate-50/80"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Contas fixas (÷ 2)</span>
            <Receipt className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(settlement.fixedTotal)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
            {formatBRL(settlement.fixedHalf)} cada
            {settlement.fixedPendingCount > 0
              ? ` · ${settlement.fixedPendingCount} pendente(s)`
              : ''}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('investments')}
          className="p-5 text-left transition-colors hover:bg-slate-50/80"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Investimentos (÷ 2)</span>
            <PiggyBank className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(settlement.investTotal)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
            {formatBRL(settlement.investHalf)} cada
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('card')}
          className="p-5 text-left transition-colors hover:bg-slate-50/80"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Cartão conjunto</span>
            <CreditCard className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(settlement.cardTotal)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
            A: {formatBRL(settlement.cardShareA)} · B: {formatBRL(settlement.cardShareB)}
          </p>
        </button>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total geral da casa</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(settlement.grandTotal)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
            Fixas + investimentos + cartão
          </p>
        </div>
      </section>

      {/* Household Names & Card Bill Payer Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[150px]">
            <label
              htmlFor="cfg-person-a"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Nome da pessoa A
            </label>
            <input
              id="cfg-person-a"
              type="text"
              value={personA}
              onChange={(e) => setPersonA(e.target.value)}
              placeholder="Ex: Rebecca"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex-1 min-w-[150px]">
            <label
              htmlFor="cfg-person-b"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Nome da pessoa B
            </label>
            <input
              id="cfg-person-b"
              type="text"
              value={personB}
              onChange={(e) => setPersonB(e.target.value)}
              placeholder="Ex: Parceiro(a)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex-1 min-w-[220px]">
            <label
              htmlFor="cfg-card-payer"
              className="mb-1 block text-xs font-medium text-slate-600"
            >
              Quem paga a fatura do cartão conjunto?
            </label>
            <select
              id="cfg-card-payer"
              value={cardBillPayer}
              onChange={(e) => setCardBillPayer(e.target.value as CardBillPayer)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="A">{personA.trim() || 'Pessoa A'} (A) paga a fatura inteira</option>
              <option value="B">{personB.trim() || 'Pessoa B'} (B) paga a fatura inteira</option>
              <option value="Cada um paga sua parte">Cada um paga sua parte direto</option>
            </select>
          </div>

          <button
            type="button"
            disabled={busy || !configDirty}
            onClick={() =>
              onSaveConfig({
                personAName: personA.trim() || 'Pessoa A',
                personBName: personB.trim() || 'Pessoa B',
                cardBillPayer,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            {hasSummaryTab ? 'Salvar na planilha' : 'Aplicar'}
          </button>
        </div>
      </section>

      {/* Detailed Step-by-Step Breakdown + Comparison Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Memória de cálculo do mês
            </h3>
            <p className="text-xs text-slate-500">
              Sem calculadora: veja exatamente como a diferença foi calculada.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="px-5 py-2.5 font-medium">Item</th>
                  <th className="px-3 py-2.5 font-medium text-right whitespace-nowrap">Total</th>
                  <th className="px-3 py-2.5 font-medium text-right whitespace-nowrap">
                    {nameA} (A)
                  </th>
                  <th className="px-5 py-2.5 font-medium text-right whitespace-nowrap">
                    {nameB} (B)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/40 text-xs font-semibold text-slate-500">
                  <td colSpan={4} className="px-5 py-2">
                    1. Quanto cada pessoa deve pagar
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">Contas fixas (÷ 2)</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.fixedTotal)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.fixedHalf)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.fixedHalf)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">Fundos de investimentos (÷ 2)</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.investTotal)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.investHalf)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.investHalf)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">Cartão conjunto — compras só A</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.cardOnlyA)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.cardOnlyA)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-400">
                    {formatBRL(0)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">Cartão conjunto — compras só B</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.cardOnlyB)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-400">
                    {formatBRL(0)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.cardOnlyB)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">
                    Cartão conjunto — compras juntas (A+B ÷ 2)
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.cardShared)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.cardSharedHalf)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.cardSharedHalf)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-semibold text-slate-900">
                  <td className="px-5 py-3">Total que cada pessoa deve</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBRL(settlement.grandTotal)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBRL(settlement.shouldPayA)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    {formatBRL(settlement.shouldPayB)}
                  </td>
                </tr>

                <tr className="bg-slate-50/40 text-xs font-semibold text-slate-500">
                  <td colSpan={4} className="px-5 py-2">
                    2. Quanto cada pessoa já pagou / assumiu
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">Contas fixas assumidas</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.fixedTotal)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.fixedPaidByA)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.fixedPaidByB)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">Investimentos aportados</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.investTotal)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.investPaidByA)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.investPaidByB)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 text-slate-700">
                    Fatura do cartão conjunto ({config.cardBillPayer === 'A' ? nameA : config.cardBillPayer === 'B' ? nameB : 'separado'})
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatBRL(settlement.cardTotal)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.cardPaidByA)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatBRL(settlement.cardPaidByB)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-semibold text-slate-900">
                  <td className="px-5 py-3">Total já assumido</td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBRL(settlement.actuallyPaidA + settlement.actuallyPaidB)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatBRL(settlement.actuallyPaidA)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    {formatBRL(settlement.actuallyPaidB)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Deve vs. Assumiu
            </h3>
            <p className="text-xs text-slate-500">
              Comparação visual entre o valor devido e o valor pago por cada pessoa.
            </p>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="person"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatBRL(Number(value) || 0),
                      name === 'deve' ? 'Deve pagar' : 'Já assumiu',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="deve" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="pagou" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#94A3B8]" aria-hidden="true" />
                Deve pagar
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" aria-hidden="true" />
                Já assumiu
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-4 text-xs">
            <p className="font-medium text-slate-700">Atalhos rápidos</p>
            <button
              type="button"
              onClick={() => onNavigate('fixed')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span>Lançar contas fixas</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('investments')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span>Lançar investimentos</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('card')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span>Detalhar cartão (A / B / A+B)</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
