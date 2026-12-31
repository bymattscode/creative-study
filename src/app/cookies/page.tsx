import type { Metadata } from "next";
import { LEGAL_APP_NAME } from "@/config/legal";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { ManageCookiesButton } from "@/components/legal/ManageCookiesButton";

export const metadata: Metadata = {
  title: "Política de Cookies",
  description:
    "Detalhamento de cookies e armazenamento local essenciais vs opcionais no Creative Study.",
};

export default function CookiesPage() {
  return (
    <LegalPageShell
      activePath="/cookies"
      eyebrow="Privacidade & Armazenamento"
      title="Política de Cookies"
      subtitle="Entenda exatamente o que o Creative Study salva no seu navegador e gerencie sua escolha de consentimento a qualquer momento."
    >
      <ManageCookiesButton />

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          1. Estritamente essenciais (sempre ativos)
        </h2>
        <p>
          Estes itens são tecnicamente indispensáveis para que o{" "}
          {LEGAL_APP_NAME} funcione com segurança e rapidez. Eles não servem
          para publicidade nem rastreiam sua navegação em outros sites:
        </p>
        <div className="space-y-2.5">
          {[
            {
              name: "Armazenamento local do espaço de estudos",
              purpose:
                "Guarda seu cronograma, matérias, caderno de erros, revisões 1/7/30d e histórico de sessões diretamente no navegador.",
            },
            {
              name: "Sessão de autenticação opcional",
              purpose:
                "Mantém você conectado com segurança caso ative a sincronização na nuvem com Supabase.",
            },
            {
              name: "Preferência de tema (Escuro / Claro)",
              purpose:
                "Lembra o modo visual escolhido para abrir o Creative Study sem piscar tela clara ou escura.",
            },
            {
              name: "Registro de consentimento de cookies",
              purpose:
                "Salva localmente sua escolha no aviso de privacidade para não exibi-lo repetidamente.",
            },
          ].map((entry) => (
            <div key={entry.name} className="cs-subcard rounded-2xl p-4">
              <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                {entry.name}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {entry.purpose}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          2. Não essenciais (opcionais e desativados por padrão)
        </h2>
        <p>
          Métricas opcionais de análise de produto permanecem{" "}
          <strong className="text-[var(--text-primary)]">
            desativadas por padrão
          </strong>
          . Nenhum script de rastreamento ou telemetria de terceiros é carregado
          sem o seu consentimento explícito salvo localmente no navegador.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          3. Como alterar ou limpar no navegador
        </h2>
        <p>
          Você pode revisar sua decisão a qualquer momento clicando em{" "}
          <span className="text-[var(--text-primary)] font-medium">
            Abrir preferências
          </span>{" "}
          acima, pelo rodapé da página inicial ou limpando os dados do site nas
          configurações do navegador.
        </p>
      </section>
    </LegalPageShell>
  );
}
