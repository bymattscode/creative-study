import type { Metadata } from "next";
import { LEGAL_APP_NAME, LEGAL_CONTACT_EMAIL } from "@/config/legal";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description:
    "Condições gerais, compromisso de uso gratuito e responsabilidade sobre os dados no Creative Study.",
};

export default function TermosPage() {
  return (
    <LegalPageShell
      activePath="/termos"
      eyebrow="Condições gerais"
      title="Termos de Uso"
      subtitle="Regras claras e objetivas para o uso gratuito do Creative Study na sua rotina de estudos."
    >
      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          1. Aceitação e acesso
        </h2>
        <p>
          Ao acessar ou utilizar o{" "}
          <strong className="text-[var(--text-primary)]">
            {LEGAL_APP_NAME}
          </strong>
          , você concorda com estes Termos de Uso e com a nossa Política de
          Privacidade.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          2. Acesso 100% gratuito
        </h2>
        <p>
          O {LEGAL_APP_NAME} é disponibilizado gratuitamente para estudantes,
          vestibulandos e concurseiros, com todos os módulos liberados (Início,
          Cronograma automático, Matérias com Caderno de Erros, Estúdio Pomodoro
          e Desempenho) sem exigência de cartão de crédito ou restrições de uso.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          3. Propriedade do seu conteúdo
        </h2>
        <p>
          Todas as matérias, tópicos, blocos de estudo, anotações do caderno de
          erros e métricas registradas pertencem integralmente a você. Você pode
          exportar uma cópia completa em JSON a qualquer momento.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          4. Uso aceitável
        </h2>
        <p>Não é permitido utilizar a plataforma para:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Tentar burlar controles de autenticação, isolamento de contas (RLS)
            ou limites técnicos de armazenamento.
          </li>
          <li>
            Armazenar ou distribuir conteúdo ilícito, malicioso ou que viole
            direitos de terceiros.
          </li>
          <li>
            Executar automações abusivas que comprometam a disponibilidade do
            serviço para outros estudantes.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          5. Disponibilidade e recomendação de backup
        </h2>
        <p>
          Mantemos foco contínuo em estabilidade e segurança. Como o uso padrão
          ocorre no armazenamento local do navegador, recomendamos utilizar
          periodicamente a opção{" "}
          <span className="text-[var(--text-primary)] font-medium">
            Exportar backup JSON
          </span>{" "}
          em Configurações &gt; Sistema para preservar cópias pessoais caso você
          limpe os dados do navegador ou troque de dispositivo.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          6. Contato
        </h2>
        <p>
          Dúvidas sobre estes Termos podem ser enviadas para{" "}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="underline underline-offset-2 text-[var(--text-primary)] hover:text-[var(--accent-lime-text)]"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
