import { GoogleSignInButton } from './GoogleSignInButton';

interface WelcomeScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  error: string | null;
  returningEmail?: string | null;
}

export function WelcomeScreen({
  onSignIn,
  isSigningIn,
  error,
  returningEmail,
}: WelcomeScreenProps) {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Fluxo
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#como-funciona"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Como funciona
            </a>
            <a
              href="#cartao"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Cartão A / B / A+B
            </a>
            <a
              href="#migracao"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Importar planilha
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSigningIn ? 'Conectando...' : 'Conectar Sheets'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-medium text-teal-700">
              Google Sheets · Contas da casa divididas por 2
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance] leading-[1.1]">
              Divida as contas da casa e o cartão conjunto sem calculadora.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              Organize contas fixas (÷ 2), fundos de investimentos (÷ 2) e a fatura detalhada do
              cartão conjunto marcando <strong>A</strong>, <strong>B</strong> ou{' '}
              <strong>A+B</strong>. O app e a planilha mostram automaticamente quem precisa
              transferir quanto para quem.
            </p>

            {returningEmail && (
              <p className="text-sm text-slate-600">
                Sessão anterior detectada para{' '}
                <span className="font-medium text-slate-900">{returningEmail}</span>. Entre
                novamente para renovar o acesso ao Google Sheets.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'Conectando ao Google...' : 'Entrar com o Google'}
              />
              <span className="text-xs text-slate-500">
                Tudo salvo na sua própria planilha do Google Sheets.
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                <span className="font-display text-sm font-semibold text-slate-900">
                  4 abas prontas no Google Sheets
                </span>
                <span className="text-xs text-slate-500">Fórmulas automáticas</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-slate-500">
                      <th className="px-4 py-2.5 font-medium">Aba</th>
                      <th className="px-4 py-2.5 font-medium">Função</th>
                      <th className="px-4 py-2.5 font-medium text-right">Regra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-900">Acerto</td>
                      <td className="px-4 py-3">Calcula quanto A e B devem e a diferença exata</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                        Automático
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-900">Contas Fixas</td>
                      <td className="px-4 py-3">
                        Aluguel, água, luz, internet, mercado, plano odonto
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                        ÷ 2
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-900">Investimentos</td>
                      <td className="px-4 py-3">Fundos e reservas compartilhadas da casa</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                        ÷ 2
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-900">Cartão Conjunto</td>
                      <td className="px-4 py-3">Fatura detalhada compra por compra</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-teal-700">
                        A · B · A+B
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5 text-xs text-slate-600">
                Nenhuma edição ou exclusão acontece sem sua confirmação antes.
              </div>
            </div>
          </div>
        </div>

        <section
          id="como-funciona"
          className="mt-16 grid grid-cols-1 gap-8 border-t border-slate-200 pt-10 md:grid-cols-3"
        >
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              01. Contas e investimentos ÷ 2
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Informe quem pagou cada conta (Pessoa A, Pessoa B ou 50/50). O sistema já considera o
              que cada um adiantou no fechamento.
            </p>
          </div>
          <div id="cartao" className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              02. Fatura com A, B e A+B
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Marque cada compra com um toque. O total da fatura entra direto no acerto, sem somar
              duas vezes nas contas fixas.
            </p>
          </div>
          <div id="migracao" className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              03. Importe da sua outra conta
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Traga sua planilha antiga enviando CSV ou copiando e colando as linhas. As letras A, B
              e A+B são reconhecidas automaticamente.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
