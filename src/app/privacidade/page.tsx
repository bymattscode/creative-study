import type { Metadata } from "next";
import { LEGAL_APP_NAME, LEGAL_CONTACT_EMAIL } from "@/config/legal";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description:
    "Como o Creative Study armazena, protege e permite gerenciar seus dados de estudo em conformidade com a LGPD.",
};

export default function PrivacidadePage() {
  return (
    <LegalPageShell
      activePath="/privacidade"
      eyebrow="LGPD · Transparência"
      title="Política de Privacidade"
      subtitle="Explicamos de forma direta quais dados o Creative Study utiliza, onde eles ficam armazenados e como você mantém controle total sobre o seu espaço de estudos."
    >
      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          1. Sobre o {LEGAL_APP_NAME}
        </h2>
        <p>
          O <strong className="text-[var(--text-primary)]">{LEGAL_APP_NAME}</strong>{" "}
          é um aplicativo 100% gratuito de organização de estudos. Para
          solicitações relacionadas à Lei Geral de Proteção de Dados (Lei nº
          13.709/2018, LGPD), entre em contato pelo e-mail{" "}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}`}
            className="underline underline-offset-2 text-[var(--text-primary)] hover:text-[var(--accent-lime-text)]"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          2. Dados estritamente essenciais tratados
        </h2>
        <p>
          Tratamos apenas as informações criadas por você para montar sua rotina
          de estudos e, opcionalmente, sincronizá-la na nuvem:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-[var(--text-primary)]">
              Perfil e rotina:
            </strong>{" "}
            nome de exibição, perfil de estudante, dias ativos, horas
            disponíveis por dia e tempos do Pomodoro.
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">
              Conteúdo de estudo criado por você:
            </strong>{" "}
            matérias, dificuldade, tópicos, provas e trabalhos, caderno de
            erros, plano semanal, grade de aulas, revisões espaçadas, sessões de
            foco e registros de questões.
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">
              Conta opcional na nuvem:
            </strong>{" "}
            quando você escolhe criar uma conta para sincronização, armazenamos
            seu e-mail e credenciais autenticadas via Supabase Auth.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          3. Armazenamento local e sincronização opcional
        </h2>
        <p>
          Por padrão, o {LEGAL_APP_NAME} funciona em modo{" "}
          <strong className="text-[var(--text-primary)]">local-first</strong>:
          seus dados ficam salvos diretamente no navegador (
          <code className="text-xs text-[var(--text-primary)]">localStorage</code>
          ) sem obrigação de cadastro.
        </p>
        <p>
          Caso a sincronização em nuvem esteja ativa e você faça login, seus
          dados são armazenados em PostgreSQL via{" "}
          <strong className="text-[var(--text-primary)]">Supabase</strong> com
          criptografia em trânsito (HTTPS) e isolamento rigoroso por usuário
          através de Row Level Security (RLS), onde apenas o titular autenticado
          pode ler ou modificar seu próprio espaço.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          4. Zero venda de dados e subprocessadores essenciais
        </h2>
        <p>
          Não vendemos, alugamos nem compartilhamos seus dados de estudo com
          anunciantes ou corretores de dados. Utilizamos exclusivamente
          infraestrutura técnica essencial:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-[var(--text-primary)]">Vercel:</strong>{" "}
            hospedagem segura da aplicação web e entrega de ativos estáticos.
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">Supabase:</strong>{" "}
            autenticação e sincronização opcional de workspace com RLS por
            usuário.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
          5. Seus direitos como titular (Art. 18 da LGPD)
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-[var(--text-primary)]">
              Portabilidade total:
            </strong>{" "}
            exporte ou importe todo o seu histórico em formato JSON a qualquer
            momento em Configurações &gt; Sistema.
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">
              Exclusão imediata:
            </strong>{" "}
            restaure ou limpe seus dados locais nas configurações do aplicativo
            ou solicite a exclusão completa da conta na nuvem pelo e-mail de
            privacidade.
          </li>
          <li>
            <strong className="text-[var(--text-primary)]">
              Revogação de consentimento:
            </strong>{" "}
            ajuste suas preferências de cookies quando desejar.
          </li>
        </ul>
      </section>
    </LegalPageShell>
  );
}
