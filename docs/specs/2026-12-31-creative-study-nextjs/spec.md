# Spec: Creative Study (Next.js App Router)

Date: 2026-12-31
Status: Approved for implementation
Reference Visual Family: Creative Life (Obsidian Dark + Light Mode, Linear/Figma restraint)

## 1. Product Goal

Build **Creative Study**, a 100% free study organization system in Next.js (App Router, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React) sharing the exact visual DNA of **Creative Life**, with zero paywalls, zero AI cliches, zero sidebars, and a decoupled storage architecture ready for Supabase Auth + Postgres in v2.

## 2. Visual System & Hard Constraints

- **Themes:**
  - Obsidian Dark default (`#050507` canvas, `#0B0D14` elevated surfaces, subtle dot matrix canvas `InteractiveBackground`, discreet purple atmosphere)
  - Full Light Mode (`#F6F7FB` canvas, high-contrast slate typography, `#65A30D` / `#3F6212` lime adaptations where needed on light surfaces)
  - Instant Sol/Lua theme toggle persisted in `localStorage` (`creative-study:theme`) with anti-flash inline `<script>` in `layout.tsx`.
- **Primary Accent & Strict Hierarchy:**
  - Solid lime `#BEF264` with dark `#09090B` text ONLY on:
    1. Primary action button of the active view/modal (e.g., `+ Nova matéria`, `Iniciar foco`, `Começar grátis`)
    2. Active main navigation tab in `TopNav` and `MobileDock`.
  - Secondary selected controls (sub-tabs, filters, Pomodoro mode selectors, segmented choices) MUST use elevated neutral styling:
    - Dark: `bg-white/[0.12] text-white border-white/[0.15]`
    - Light: `bg-slate-900/[0.08] text-slate-950 border-slate-900/[0.14]`
- **Surfaces, Inputs, Modals, Popovers:**
  - Translucent cards: `rounded-3xl`, `border-black/[0.08] dark:border-white/[0.08]`, `backdrop-blur-xl`.
  - Inputs: `rounded-xl`, `bg-white/75 dark:bg-white/[0.03]`, thin focus ring (`ring-1`, no thick neon borders).
  - Buttons and pills: `rounded-full`.
  - Modals (`GlassModal`): fixed header and footer, scroll only in body, `noValidate` on every `<form>` with custom inline validation messages.
  - Popovers/dropdowns: dense background (`bg-white/95 dark:bg-[#0B0D14]/95 backdrop-blur-xl shadow-xl z-50`).
- **Absolute Prohibitions:**
  - Zero neon glow shadows on buttons or modals.
  - Zero dark/mossy disabled buttons (keep clean base styling + `opacity-40 cursor-not-allowed`).
  - Zero sparkle icons (`Sparkles` from `lucide-react` or star emojis).
  - Zero paid plans, "Pro" badges, paywalls, or "Desbloquear IA" banners.
  - Zero exaggerated uppercase label spam.
  - Zero heavy boxes nested inside heavy boxes.
  - Zero left sidebar.
  - Avatar images MUST use `referrerPolicy="no-referrer"`.

## 3. Navigation & Routes

- `/` (Landing Page): 100% free public landing page:
  - Floating navbar: Creative Study logo, anchor links (`Simulador`, `Recursos`), theme toggle, `Entrar`, `Começar grátis`.
  - Direct editorial hero + CTA to enter `/app` immediately + secondary CTA scrolling to `#simulador`.
  - Real in-memory **Interactive Simulator** (`#simulador`) running the actual 6-module app workspace with default profile `"Creativo"` (`"CR"`), reset button, fullscreen mode, and CTA to open the real app.
  - Clean Bento Grid (`#recursos`) showcasing the 6 study pillars.
  - Minimal editorial footer.
- `/app` (App Mode): Full local-first Creative Study workspace persisted via `src/lib/storage/`:
  - Floating `TopNav`: left logo, center 6 pill tabs (`Início`, `Cronograma`, `Matérias`, `Revisões`, `Estúdio`, `Desempenho`), right study streak pill (`X dias`), theme toggle, profile menu (`UserAvatar` + dense dropdown with `Configurações` and `Tutorial rápido` + `Voltar à landing`).
  - Mobile: compact `TopNav` + clean `MobileDock` at bottom for one-handed use.

## 4. Data & Storage Architecture (`src/lib/storage/`)

Decoupled repository pattern (`CreativeStudyRepository`) backed by `LocalStorageRepository` in v1 (`creative-study:state:v1`), cleanly swappable for Supabase Auth + Postgres in v2 without refactoring UI components:
- `profile`: `name`, `studentType` (`universitario` | `concurseiro` | `vestibulando` | `livre`), `avatarUrl`, `dailyGoalHours` (per weekday 0..6), `pomodoro` (`focusMin`, `shortBreakMin`, `longBreakMin`), `reviewModel` (`classic` | `custom`, `customIntervals: number[]`).
- `subjects`: `id`, `name`, `color`, `topics: { id, title, completed }[]`.
- `studyBlocks`: `id`, `dayOfWeek` (0=Seg..6=Dom), `subjectId`, `type` (`teoria` | `questoes` | `revisao`), `durationMin`, `topic`, `completed`, `completedAt`.
- `classCourses`: `id`, `name`, `professor`, `room`, `color`, `slots: { dayOfWeek, startTime, endTime }[]`.
- `calendarEvents`: `id`, `title`, `date` (YYYY-MM-DD), `kind` (`prova` | `entrega` | `simulado`), `subjectId`, `notes`.
- `reviews`: `id`, `subjectId`, `topic`, `dueDate` (YYYY-MM-DD), `intervalIndex`, `intervals`, `completedCount`, `lastReviewedAt`.
- `flashcards`: `id`, `subjectId`, `deck`, `front`, `back`, `dueDate`, `intervalDays`, `ease`, `reps`.
- `studySessions`: `id`, `date` (YYYY-MM-DD), `subjectId`, `type`, `durationMin`, `topic`, `completedAt`.
- `questionLogs`: `id`, `date` (YYYY-MM-DD), `subjectId`, `correct`, `total`, `topic`.

## 5. The 6 Functional Modules

1. **Início (`OverviewModule`)**:
   - Dynamic time-of-day greeting + PT-BR formatted date + streak pill.
   - 4 glass KPI cards: `Horas líquidas (semana)`, `Blocos de hoje`, `Próxima prova`, `Revisões pendentes`.
   - Interactive sections: `Estudar hoje` (direct check + `Focar` deep-link into Studio), `Progresso nas matérias`, `Próximas provas`.
2. **Cronograma (`ScheduleModule`)**:
   - 3 neutral sub-tabs: `Plano Semanal` | `Grade de Aulas` | `Calendário`.
   - Weekly Plan: Mon-Sun blocks with subject, type (`Teoria`, `Questões`, `Revisão`), duration, check toggle, clean actions popover, weekly distribution chart.
   - Class Timetable: visual weekly grid (hours x weekdays) + registered disciplines list (professor, room, color, multi-day slots, add/edit/delete).
   - Calendar: interactive monthly grid for exams, assignments, mock tests.
3. **Matérias (`SubjectsModule`)**:
   - Quick creation (`+ Nova matéria`), color picker, topic checklist with mastery/completion toggle, automatic progress bar per subject, delete/edit.
4. **Revisões (`ReviewsModule`)**:
   - 2 neutral sub-tabs: `Fila de Revisões` | `Flashcards`.
   - Review Queue: `Atrasadas`, `Hoje`, `Próximas`; configurable model (`Clássico 1/7/30/90` or custom intervals); manual scheduling; 1-click completion advancing to next interval.
   - Flashcards: 100% unlocked; create/edit/delete cards/decks by subject; study session modal with animated 3D flip and 4-level SM-2 rating (`Errei`, `Difícil`, `Bom`, `Fácil`).
5. **Estúdio (`StudioModule`)**:
   - Neutral mode pills (`Foco 25m`, `Pausa Curta 5m`, `Pausa Longa 15m`, `Livre`), subject selector, type selector (`Teoria`, `Questões`, `Revisão`), optional topic input.
   - Circular SVG timer with `Iniciar` / `Pausar` / `Resetar` / `Concluir sessão`.
   - On completion: automatically records net study minutes into `studySessions` and offers 1-click spaced review scheduling.
6. **Desempenho (`PerformanceModule`)**:
   - KPIs: streak consistency, cumulative net hours, question accuracy rate + quick modal to record `acertos/total` per subject.
   - **365-day Annual Consistency Heatmap** fitting 100% card width on desktop (`lg+`) with zero horizontal scrollbar.
   - Net hours distribution per subject.

## 6. Settings, Tutorial & Verification

- **Settings Modal**: Profile (name, student type), daily hours goal per weekday, Pomodoro defaults, spaced repetition preset, Export/Import JSON backup (validated), Reset data.
- **Quick Tutorial Modal**: Concise visual walkthrough of the 6 modules.
- **Acceptance Gates**: `npx tsc --noEmit`, `npm run lint`, `npm run build` all pass with exit code 0; `critic` audit passes on contrast, alignment, color hierarchy, and zero AI cliches.
