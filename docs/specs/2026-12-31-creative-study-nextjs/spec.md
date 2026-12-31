# Spec: Creative Study (v2 Clean Architecture, 100% Free, Creative Life Visual Parity)

Date: 2026-12-31
Status: Approved for implementation

## 1. Architecture, Stack & Zero Paywall
- **Stack:** Next.js App Router (`src/`, `@/*`), strict TypeScript, Tailwind CSS v4, Lucide React, Framer Motion, Supabase (`@supabase/supabase-js`, Auth + Postgres + RLS), ready for Vercel deploy.
- **100% Free:** Zero paid tiers, zero Pro/Premium badges, zero Stripe/Checkout/paywall, zero usage limits.
- **Repo structure:** `src/app`, `src/components`, `src/context`, `src/lib`, `supabase/migrations/0001_creative_study_schema.sql`, `.env.example`, `README.md`.

## 2. Visual Identity (100% Creative Life Parity)
- **Obsidian Dark (`#050507` / `#08090F` / `#0B0D14`):** Fixed diffuse purple/indigo ambient lighting (`rgba(88, 28, 135, 0.22)` & `rgba(49, 46, 129, 0.16)`) + subtle interactive dot matrix (`rgba(255, 255, 255, 0.05)`).
- **Light Mode:** Clean `#F6F7FB` canvas, translucent white surfaces, `#E4E6EF` subtle borders.
- **Real Frosted Glass (`.glass-surface` & `.app-modal-surface`):**
  - Cards & TopNav: `bg-[#0E101A]/62`, `backdrop-blur-2xl`, subtle top-to-bottom white gradient, `border-white/[0.10]`, `inset 0 1px 0 rgba(255,255,255,0.08)`.
  - Internal sub-cards/inputs: `bg-white/[0.03]` + `border-white/[0.08]` (zero flat black boxes).
  - Modals: `bg-[#0E101A]/75 backdrop-blur-2xl border-white/[0.12] rounded-3xl` over `bg-[#05050B]/60 backdrop-blur-md`; fixed header/footer, middle-only scroll, `noValidate` + inline validation on all forms.
  - Popovers/dropdowns: dense `bg-white/95 dark:bg-[#0B0D14]/95 backdrop-blur-xl border-white/[0.10] shadow-xl z-50`.
- **Unique Accent `#BEF264` (hover `#D9F99D`, text `#050507`), flat, ZERO neon glow (`shadow-none`).**
  - Solid `#BEF264` ONLY on the screen's primary action CTA and active main tab in `TopNav` / `MobileDock`.
  - Secondary selected controls use elevated neutral (`bg-white/[0.12] text-white border-white/[0.15]` dark / crisp light equivalent).
- **Absolute Prohibitions:** Zero sidebar, zero neon glow, zero olive/mossy disabled buttons (`disabled:opacity-40 disabled:cursor-not-allowed`), zero `Sparkles` icon or star emojis, zero uppercase label spam, zero browser native tooltips.

## 3. Navigation (5 Modules)
- **Desktop `TopNav`:** Floating frosted glass capsule: left `BrandLogo` (`Creative Study` with `#BEF264` glyph), center 5 pill tabs (`Início`, `Cronograma`, `Matérias`, `Estúdio`, `Desempenho`), right streak pill (`X dias`), Dark/Light theme toggle, `<UserAvatar />` (`referrerPolicy="no-referrer"`) opening dense profile menu (`Configurações`, `Tutorial rápido`, optional cloud sync/auth, `Voltar à landing`).
- **Mobile `MobileDock`:** Fixed bottom frosted-glass dock with the 5 modules.

## 4. Landing Page (`/`)
- 100% free positioning, zero pricing/Pro/credit-card copy.
- Floating frosted navbar + Hero (Line 1 white `Pare de adivinhar o que estudar.`, Line 2 italic lime `Monte sua semana em 1 clique.`, primary `#BEF264` `Começar gratuitamente`, live preview card).
- Interactive in-memory simulator (`#simulador`) running the real 5-module app.
- 3 concise sections: `Como funciona em 3 passos`, `Os 4 pilares`, and closing `"100% gratuito, sem pegadinhas"` CTA block.

## 5. Modules & Core Engines
1. **Início (`OverviewModule`):** `"O que estudar hoje"` (Concluir + Estudar agora -> Estúdio), `Progresso da semana` (`ProgressRing` + studied vs weekly goal), `Próximas provas & revisões` (exam countdown + 1/7/30d spaced reviews), and 365-day `Heatmap de constância` (100% desktop width, auto-painted by completed sessions).
2. **Cronograma (`ScheduleModule` — `Plano Semanal` | `Grade de Aulas`):**
   - **Auto Engine (`src/lib/schedule-generator.ts`):** Difficulty weights `muito_facil: 1`, `facil: 2`, `medio: 3`, `dificil: 4`, `muito_dificil: 5` + `+2` weight bonus if subject has exam in next 7 days; interleaves subjects; alternates `Teoria` -> `Questões` -> `Revisão` using subject topics (or `Módulo 1, 2...`); auto-injects 1/7/30d spaced reviews from completed topics.
   - **Actions:** `Otimizar Pendentes` (solid `#BEF264`, preserves 100% completed blocks), `Avançar Semana`, `+ Novo bloco`, `Disponibilidade`.
   - **Single clean filter line** + **Block `...` menu:** `Marcar concluído`, `Destacar para hoje`, `Marcar como atrasado`, `Mover para...`, `Editar`, `Excluir`.
   - **Grade de Aulas:** Modal allowing multi-day checkbox selection at once (e.g., `Seg` + `Qua` `14:00-16:00`), room, and professor.
3. **Matérias (`SubjectsModule`):** Name, color, difficulty (`Muito Fácil`..`Muito Difícil` in `rounded-full` pills), weekly load/goal. Inside each subject: 3 clean internal tabs (`Tópicos / Módulos` with 1/7/30d review trigger, `Provas e Trabalhos` with date + weight, `Caderno de Erros`).
4. **Estúdio (`StudioModule`):** `Pomodoro 25/5`, `Deep Study 50/10`, `Personalizado`; linked to Matéria + Tópico + Tipo + optional schedule block; auto-saves session to history & Heatmap + prompts to mark linked schedule block done; Web Audio API ambient sound (`Silêncio`, `Ruído Marrom`, `Chuva leve`).
5. **Desempenho (`PerformanceModule`):** Total focused hours, Planned vs Actual hours per subject, weekly completion rate, and quick question/mock-exam logger (`acertos / total` per subject).
6. **Configurações (`SettingsModal` — `Rotina` | `Sistema`):**
   - `Rotina`: Profile (`Universitário`, `Concurseiro`, `Vestibulando`, `Outro`), active weekdays (`D S T Q Q S S`), available hours per day in 30-min increments with live weekly total.
   - `Sistema`: Default Pomodoro, Theme (Escuro/Claro), Cloud Sync status, validated JSON Backup Export/Import, Reset workspace.

## 6. Verification & Security Gates
- `critic`: visual parity vs Creative Life, translucency & readability in Dark and Light modes, zero prohibited patterns, 1 clean filter row.
- `security-reviewer`: Supabase Auth + RLS policies, client secret hygiene, input/backup JSON sanitization, XSS/CSP checks.
- `/verify-before-done`: `npx tsc --noEmit`, `npm run lint`, `npm run build` all PASS.
