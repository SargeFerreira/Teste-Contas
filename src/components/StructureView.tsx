import { ExternalLink, Layers, RefreshCw, Repeat } from 'lucide-react';
import { ConnectedSpreadsheet } from '../types/finance';

interface StructureViewProps {
  spreadsheet: ConnectedSpreadsheet;
  busy: boolean;
  onInitializeTabs: () => void;
  onSwitchSpreadsheet: () => void;
  onRefresh: () => void;
}

const REQUIRED_TABS = ['Acerto', 'Contas Fixas', 'Investimentos', 'Cartão Conjunto'];

export function StructureView({
  spreadsheet,
  busy,
  onInitializeTabs,
  onSwitchSpreadsheet,
  onRefresh,
}: StructureViewProps) {
  const existingTitles = new Set(spreadsheet.tabs.map((t) => t.title));
  const missingTabs = REQUIRED_TABS.filter((t) => !existingTitles.has(t));

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-teal-700">Planilha conectada</p>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {spreadsheet.title}
            </h2>
            <p className="font-mono text-xs text-slate-500 break-all">
              ID: {spreadsheet.spreadsheetId}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={spreadsheet.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              Abrir no Google Sheets
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={onRefresh}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              Recarregar
            </button>
            <button
              type="button"
              onClick={onSwitchSpreadsheet}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Repeat className="h-3.5 w-3.5" />
              Trocar / criar outra
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-700">Abas encontradas nesta planilha</p>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs">
            {spreadsheet.tabs.map((tab) => (
              <li
                key={tab.sheetId}
                className="flex items-center justify-between px-4 py-2.5 text-slate-700"
              >
                <span className="font-medium text-slate-900">{tab.title}</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {tab.rowCount} × {tab.columnCount}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {missingTabs.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <div className="max-w-xl space-y-1">
              <p className="font-display text-sm font-semibold text-slate-900">
                Completar estrutura de 4 abas
              </p>
              <p className="text-xs leading-relaxed text-slate-600">
                Faltam as abas: <strong>{missingTabs.join(', ')}</strong>. Clique ao lado para
                criá-las com fórmulas automáticas sem apagar nenhuma aba existente.
              </p>
            </div>
            <button
              type="button"
              onClick={onInitializeTabs}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5" />
              Criar abas faltantes
            </button>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Por que essa divisão elimina a calculadora
        </h3>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 text-sm text-slate-600">
          <div className="space-y-1">
            <h4 className="font-display text-sm font-semibold text-slate-900">
              01. Sem soma duplicada do cartão
            </h4>
            <p className="leading-relaxed">
              O cartão conjunto fica apenas na aba <strong>Cartão Conjunto</strong>. A aba{' '}
              <strong>Acerto</strong> soma automaticamente A, B e A+B e junta com as contas fixas.
            </p>
          </div>
          <div className="space-y-1">
            <h4 className="font-display text-sm font-semibold text-slate-900">
              02. Diferença exata entre A e B
            </h4>
            <p className="leading-relaxed">
              Comparando o que cada pessoa <em>deve</em> com o que cada pessoa <em>já pagou</em>, o
              fechamento mostra um único Pix de acerto no fim do mês.
            </p>
          </div>
          <div className="space-y-1">
            <h4 className="font-display text-sm font-semibold text-slate-900">
              03. Repetir mês anterior em 1 clique
            </h4>
            <p className="leading-relaxed">
              Contas fixas e fundos de investimentos podem ser copiados do mês passado como
              &ldquo;Pendente&rdquo;, para você só ajustar o valor de água, luz ou mercado.
            </p>
          </div>
          <div className="space-y-1">
            <h4 className="font-display text-sm font-semibold text-slate-900">
              04. Fórmulas nativas no Google Sheets
            </h4>
            <p className="leading-relaxed">
              Se preferir abrir direto pelo aplicativo do Google Sheets no celular, todas as contas
              e a frase de acerto continuam funcionando sozinhas.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
