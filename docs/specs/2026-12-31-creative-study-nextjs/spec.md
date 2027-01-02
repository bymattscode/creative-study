# Spec: Creative Study v3 (Creative Life Product, Auth & UX Parity)

Date: 2026-12-31
Status: Approved for implementation

## 1. Authentication, Root Routing & Profile Menu
- Root `/` controls Landing Page (unauthenticated) vs full Creative Study app (authenticated via Supabase Auth). Legacy `/app` redirects to `/`. Only `/privacidade`, `/termos`, `/cookies` change the path.
- Landing Page CTAs (`Entrar`, `Começar gratuitamente` / `Criar conta`) open `AuthModal` (Google OAuth + Email/Password via Supabase Auth). Visitors test without an account via the in-memory `InteractiveSandbox`.
- Remove `"Voltar à landing"` from inside the authenticated app.
- `TopNav` profile dropdown mirrors Creative Life: `<UserAvatar />` (`referrerPolicy="no-referrer"`), Name, Email, `Sincronizado na nuvem` pill, `Minha conta e segurança` (`AccountSecurityModal`), `Configurações` (`SettingsModal`), and `Sair da conta` (subtle red, signs out and returns to Landing Page on `/`).
- `TopNav` streak pill uses Creative Life subtle purple surface (`bg-purple-500/15 border-purple-500/25`).
- Modals (`GlassModal`) use clean `#0B0D14` dark surface (`border-white/[0.08]`, `rounded-3xl`), `noValidate`, `bg-white/[0.03]` inputs, `rounded-full` selectors, and flat `#B8FF00` primary CTA (`shadow-none`).

## 2. Cronograma (`Semana` | `Mês` | `Grade de Aulas`)
- Remove all `Semana 1/2/3`, `Avançar Semana`, and `"Semana X gerada..."` concepts. Page heading is strictly `Cronograma`.
- Primary CTA: `Gerar grade de estudos` (flat `#B8FF00`), automatically distributing weekly study blocks respecting availability and difficulty weights (`Muito Difícil > Difícil > Médio > Fácil > Muito Fácil` + `+2` bonus for exams within 7 days), preserving completed blocks.
- Right view switcher in elevated neutral: `Semana` | `Mês` | `Grade de Aulas`.
- `Mês` view: interactive monthly calendar (`< Dezembro 2026 >`) displaying study blocks, spaced reviews, and exams/assignments per day with clickable day details.

## 3. Matérias (Simplified, Zero Caderno de Erros, Visible Exams)
- Subject create/edit modal: ONLY `Nome`, `Cor`, and `Dificuldade` (`Muito Fácil`..`Muito Difícil`). Remove `Meta semanal (horas)`.
- Completely remove `Caderno de Erros` across data models, UI, Landing Page, legal docs, and Quick Tutorial.
- Direct `+ Nova prova / trabalho` button visible in the top header of Matérias AND in the opened subject header; display exams/assignments clearly right below topics (nothing hidden).

## 4. Desempenho (Reorganized with Subject Radar + Monthly Consistency)
1. 4 compact KPI cards + `+ Registrar questões`.
2. **Gráfico Radar de Matérias** (SVG in dark/light theme with `#B8FF00/20` translucent fill and `#B8FF00` stroke, `#65A30D` in light mode) with elevated-neutral toggle: `Horas estudadas` | `Domínio / Acertos`.
3. **Constância Mensal** focused on current month with previous/next month filter (`< Mês Anterior | Dezembro 2026 | Próximo >`), daily lime intensity grid, active days count, and monthly hours.
4. Concise `Planejado vs. Realizado` per subject + question accuracy history.

## 5. Verification Gates
- `critic`, `security-reviewer`, and `/verify-before-done` (`npx tsc --noEmit`, `npm run lint`, `npm run build` PASS).
