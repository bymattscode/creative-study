# Plan: Creative Study v2 Rebuild (Creative Life Parity + Auto Schedule + Supabase RLS)

Status: In Progress (2026-12-31)
Spec: `docs/specs/2026-12-31-creative-study-nextjs/spec.md`

## Phases

### Phase 1: Schema, Docs, Atmosphere & Glass Tokens
- **Files Touched:** `package.json`, `.env.example`, `README.md`, `supabase/migrations/0001_creative_study_schema.sql`, `src/app/globals.css`, `src/components/ui/InteractiveBackground.tsx`, `src/components/ui/GlassCard.tsx`, `src/components/ui/GlassModal.tsx`, `src/components/ui/BrandLogo.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 2: Data Model, Automatic Schedule Engine, Web Audio & Supabase Sync
- **Files Touched:** `src/lib/storage/types.ts`, `src/lib/schedule-generator.ts`, `src/lib/ambient-audio.ts`, `src/lib/supabase.ts`, `src/lib/storage/demo-data.ts`, `src/lib/storage/local-storage-repo.ts`, `src/lib/storage/supabase-sync.ts`, `src/lib/storage/index.ts`, `src/context/AuthContext.tsx`, `src/context/StudyContext.tsx`, `src/components/AppProviders.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 3: Shell (5-Tab TopNav, MobileDock), AuthModal, Settings (Rotina | Sistema) & Landing Page (with `designer`)
- **Files Touched:** `src/components/layout/TopNav.tsx`, `src/components/layout/MobileDock.tsx`, `src/components/auth/AuthModal.tsx`, `src/components/settings/SettingsModal.tsx`, `src/components/settings/QuickTutorialModal.tsx`, `src/components/CreativeStudyApp.tsx`, `src/components/landing/LandingPage.tsx`, `src/components/landing/InteractiveSandbox.tsx`, `src/components/landing/LandingBentoGrid.tsx` (removed or refactored into the 4 pillars), `src/components/landing/FluidSilkBackdrop.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 4: The 5 Upgraded Modules (parallel `designer` tracks)
- **Files Touched:** `src/components/modules/OverviewModule.tsx`, `src/components/modules/ScheduleModule.tsx`, `src/components/modules/SubjectsModule.tsx`, `src/components/modules/StudioModule.tsx`, `src/components/modules/PerformanceModule.tsx` (delete unused `ReviewsModule.tsx` if superseded)
- **Verify:** `npx tsc --noEmit`

### Phase 5: Parallel `critic` + `security-reviewer` Audits, Fixes & `/verify-before-done`
- **Files Touched:** Targeted fixes + `~/.claude/autonomy-gates.jsonl`
- **Verify:** `npx tsc --noEmit && npm run lint && npm run build`
