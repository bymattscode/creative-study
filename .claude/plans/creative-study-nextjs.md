# Plan: Creative Study v3 Alignment (Auth, Schedule Month, Simple Subjects, Radar & Monthly Consistency)

Status: In Progress (2026-12-31)
Spec: `docs/specs/2026-12-31-creative-study-nextjs/spec.md`

## Phases

### Phase 1: Auth (Google OAuth + Email/Password), Clean Data Model & Schedule Engine
- **Files Touched:** `src/lib/storage/types.ts`, `src/lib/schedule-generator.ts`, `src/lib/storage/demo-data.ts`, `src/lib/storage/local-storage-repo.ts`, `src/context/AuthContext.tsx`, `src/context/StudyContext.tsx`
- **Verify:** `npx tsc --noEmit`

### Phase 2: AuthModal, AccountSecurityModal, TopNav, GlassModal, Landing & Tutorial (designer Track A)
- **Files Touched:** `src/app/globals.css`, `src/components/ui/GlassModal.tsx`, `src/components/auth/AuthModal.tsx`, `src/components/settings/AccountSecurityModal.tsx`, `src/components/layout/TopNav.tsx`, `src/components/CreativeStudyApp.tsx`, `src/components/landing/LandingPage.tsx`, `src/components/landing/HeroSpotlightCard.tsx`, `src/components/landing/InteractiveSandbox.tsx`, `src/components/settings/QuickTutorialModal.tsx`, `src/app/layout.tsx`, `src/app/privacidade/page.tsx`, `src/app/termos/page.tsx`, `src/app/cookies/page.tsx`, `README.md`
- **Verify:** `npx eslint`

### Phase 3: Schedule (Semana | Mês | Grade de Aulas), Simplified Subjects & Reorganized Performance with Radar + Monthly Consistency (designer Tracks B & C)
- **Files Touched:** `src/components/modules/ScheduleModule.tsx`, `src/components/modules/SubjectsModule.tsx`, `src/components/ui/SubjectRadarChart.tsx`, `src/components/modules/PerformanceModule.tsx`
- **Verify:** `npx tsc --noEmit && npm run lint && npm run build`

### Phase 4: Parallel `critic` + `security-reviewer` Audits, Fixes & `/verify-before-done`
- **Files Touched:** Targeted fixes + `~/.claude/autonomy-gates.jsonl`
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm run build`
