# Plan: Creative Study Next.js Implementation

Status: In Progress (2026-12-31)
Spec: `docs/specs/2026-12-31-creative-study-nextjs/spec.md`

## Scope

- **In Scope:** Next.js App Router scaffolding, Tailwind CSS v4 Obsidian Dark + Light theme tokens, decoupled `src/lib/storage/` repository, `ThemeContext` + `StudyContext`, shared frosted-glass UI primitives, floating `TopNav` + `MobileDock`, public free Landing Page with real in-memory Interactive Simulator, `/app` workspace with all 6 modules, `SettingsModal`, `QuickTutorialModal`, `critic` UI audit, and `/verify-before-done`.
- **Out of Scope:** Live Supabase Auth/Postgres wiring (interface ready for v2), paid billing/checkout, AI generation endpoints.

## Phases

### Phase 1: Next.js Scaffolding & Core Config
- **Files Touched:** `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `.gitignore`, `src/app/globals.css`, `src/app/layout.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 2: Decoupled Data Layer & Contexts
- **Files Touched:** `src/lib/date-utils.ts`, `src/lib/body-scroll-lock.ts`, `src/lib/storage/types.ts`, `src/lib/storage/repository.ts`, `src/lib/storage/demo-data.ts`, `src/lib/storage/local-storage-repo.ts`, `src/lib/storage/index.ts`, `src/context/ThemeContext.tsx`, `src/context/StudyContext.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 3: Design System Primitives, Shell & Modals (with `designer`)
- **Files Touched:** `src/components/ui/BrandLogo.tsx`, `src/components/ui/GlassCard.tsx`, `src/components/ui/GlassModal.tsx`, `src/components/ui/GlassSelect.tsx`, `src/components/ui/InteractiveBackground.tsx`, `src/components/ui/ProgressRing.tsx`, `src/components/ui/UserAvatar.tsx`, `src/components/layout/TopNav.tsx`, `src/components/layout/MobileDock.tsx`, `src/components/settings/SettingsModal.tsx`, `src/components/settings/QuickTutorialModal.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 4: The 6 Functional Study Modules (parallel `designer` tracks)
- **Files Touched:** `src/components/modules/OverviewModule.tsx`, `src/components/modules/ScheduleModule.tsx`, `src/components/modules/SubjectsModule.tsx`, `src/components/modules/ReviewsModule.tsx`, `src/components/modules/StudioModule.tsx`, `src/components/modules/PerformanceModule.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 5: App Shell, 100% Free Landing Page & Real Interactive Simulator (with `designer`)
- **Files Touched:** `src/components/CreativeStudyApp.tsx`, `src/components/landing/FluidSilkBackdrop.tsx`, `src/components/landing/InteractiveSandbox.tsx`, `src/components/landing/LandingBentoGrid.tsx`, `src/components/landing/LandingPage.tsx`, `src/components/AppProviders.tsx`, `src/app/page.tsx`, `src/app/app/page.tsx`
- **Verify:** `npx tsc --noEmit && npm run lint && npm run build`

### Phase 6: Adversarial `critic` Audit & `/verify-before-done`
- **Files Touched:** Fixes from `critic` findings (if any) + `~/.claude/autonomy-gates.jsonl` log entry
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm run build`
