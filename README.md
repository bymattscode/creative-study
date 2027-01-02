# Creative Study

Sistema **100% gratuito** de organização de estudos para universitários, vestibulandos e concurseiros, construído na mesma família visual do **Creative Life** (Obsidian Dark + Modo Claro, vidro fosco real e destaque `#BEF264` sem excessos).

## Recursos principais

- **Início (Painel diário):** blocos de "O que estudar hoje" com atalho direto para o Estúdio, progresso semanal, contagem regressiva de provas, fila de revisões espaçadas (1/7/30 dias) e mapa anual de constância (365 dias).
- **Cronograma automático (`Semana` | `Mês` | `Grade de Aulas`):** algoritmo ponderado por dificuldade (`Muito Fácil` a `Muito Difícil`) com bônus automático de +2 para matérias com prova nos próximos 7 dias, intercalação de disciplinas, alternância `Teoria -> Questões -> Revisão`, botão `Gerar grade de estudos` preservando blocos concluídos e visão mensal interativa.
- **Matérias:** cadastro limpo com nome, cor e dificuldade; tópicos com disparo de revisão 1/7/30d e provas/trabalhos visíveis diretamente no painel da disciplina.
- **Estúdio (Foco & Pomodoro):** modos `Pomodoro 25/5`, `Deep Study 50/10` e `Personalizado`, vínculo com matéria/tópico/bloco, registro automático no histórico e no heatmap, e som ambiente leve via Web Audio API (`Silêncio`, `Ruído Marrom`, `Chuva leve`).
- **Desempenho:** KPIs limpos, Gráfico Radar de Matérias (`Horas estudadas` | `Domínio / Acertos`), Constância Mensal com filtro de meses anteriores, comparação Planejado vs. Realizado e registro rápido de questões.
- **Configurações (`Rotina` | `Sistema`):** perfil de estudante, dias ativos (`D S T Q Q S S`), horas livres por dia em incrementos de 30 min, Pomodoro padrão, tema Escuro/Claro e backup/importação JSON validado.

## Stack tecnológica

- **Framework:** Next.js 16 (App Router, `src/`, alias `@/*`)
- **Linguagem:** TypeScript estrito
- **Estilização:** Tailwind CSS v4 (Modo Escuro Obsidian + Modo Claro)
- **Animações e Ícones:** Framer Motion + Lucide React
- **Persistência:** Local-first (`localStorage`) + sincronização opcional via **Supabase** (PostgreSQL + Auth + RLS)

## Estrutura do projeto

```text
src/
  app/                # Raiz / (Landing + App por estado), redirect /app -> / e /privacidade, /termos, /cookies
  components/
    auth/             # Modal opcional de autenticacao Supabase
    landing/          # Landing page 100% gratuita e simulador interativo
    layout/           # TopNav flutuante e MobileDock inferior (5 modulos)
    modules/          # Overview, Schedule, Subjects, Studio e Performance
    settings/         # Configuracoes (Rotina | Sistema) e Tutorial rapido
    ui/               # GlassCard, GlassModal, GlassSelect, ProgressRing, UserAvatar
  context/            # ThemeContext, AuthContext e StudyContext
  lib/                # schedule-generator.ts, ambient-audio.ts, supabase.ts, storage/
supabase/
  migrations/         # 0001_creative_study_schema.sql (tabela + trigger + RLS estrito)
```

## Executando localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`: a raiz `/` controla a Landing Page (com simulador interativo) e o aplicativo completo via estado React, mantendo a URL limpa sem `/app`. Apenas as 3 rotas legais (`/privacidade`, `/termos` e `/cookies`) alteram o caminho (acessos antigos a `/app` redirecionam automaticamente para `/`).

## Variáveis de ambiente (opcional para nuvem)

Copie `.env.example` para `.env.local` se quiser ativar sincronização com Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
```

Aplique a migração `supabase/migrations/0001_creative_study_schema.sql` no SQL Editor do seu projeto Supabase para criar a tabela `creative_study_workspaces` com Row-Level Security (RLS) restrito a `auth.uid() = user_id`.

Sem essas variáveis configuradas, o aplicativo funciona integralmente no navegador com persistência local e exportação/importação de backup JSON.

## Deploy na Vercel

1. Conecte o repositório na [Vercel](https://vercel.com).
2. (Opcional) Adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` nas variáveis de ambiente do projeto.
3. Clique em **Deploy** (build padrão `next build`).

## Validação local

```bash
npx tsc --noEmit
npm run lint
npm run build
```
