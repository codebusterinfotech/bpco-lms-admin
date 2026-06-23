# CLAUDE.md — Elevity Hub v2 (Admin UI)

> **For Claude Code / AI coding agents.** This file is loaded automatically on every prompt. Read it. Follow it.
>
> **For human developer:** This file is in the root of `elevity-hub-admin`. Update it when conventions change.

---

## What this project is

`elevity-hub-admin` is the **Angular admin UI** for Elevity Hub v2 — a multi-tenant LMS SaaS platform. Served at `{tenant}.elevityhub.com/admin/*` for tenant administrators, instructors (Phase 1 has no separate instructor role — Tenant Admins do authoring), and Super Admins (Phase 1.5).

---

## Out of scope — DO NOT generate code for these

In separate repos:
- `elevity-hub-api` — NestJS backend. **Never generate backend code here.**
- `elevity-hub-learner` — Angular learner UI. **Never generate learner UI code here.**
- `elevity-hub-infra` — Nginx config. **Not in this repo.**

If a user prompt asks for backend logic, database queries, learner UI components, or Nginx config, **stop and tell the user this is out of scope for the admin UI repo**. Suggest they switch to the appropriate repo.

---

## Always consult these docs before generating code

Located in `docs/`:

| Doc | When to read it |
|-----|----------------|
| `docs/01-admin-ui-setup.md` | Angular setup, design tokens (navy + electric blue), folder structure, layouts |
| `docs/02-api-contract.md` | How to call the backend, auth flow, errors, OpenAPI client |
| `docs/PHASE-1-SCOPE.md` | What's IN vs DEFERRED to Phase 1.5 |
| `docs/TEAM-COORDINATION.md` | How to sync with backend and learner UI developers |
| `docs/03-prd/elevity-hub-prd-v2.md` | Full PRD — admin-related sections only |
| `docs/modules/<n>-<name>/api-spec.md` | API spec scoped to this UI's needs |
| `docs/modules/<n>-<name>/flows.md` | UI flows for that module |
| `docs/modules/<n>-<name>/implementation-notes.md` | Admin UI implementation guidance |

When a user prompt references "§X", look it up first.

---

## Locked tech stack — do not deviate

- **Framework:** Angular 17+ with strict mode
- **UI library:** PrimeNG with **Sakai admin template** (NOT used for learner UI)
- **Styling:** SCSS with design tokens (navy + electric blue — see `docs/01-admin-ui-setup.md` §3)
- **State:** Lightweight — Angular signals or `@ngneat/elf`. **No NgRx.**
- **HTTP:** Angular `HttpClient` wrapped in generated OpenAPI client (axios under the hood)
- **Charts:** Chart.js (used from Module 13+; not in Phase 1 scope)
- **Rich text:** Quill via `ngx-quill` (course content, announcements)
- **Auth:** httpOnly cookies (same as backend; sent automatically with `withCredentials: true`)
- **Date library:** `date-fns` (NOT moment.js, NOT Luxon)
- **Utilities:** `lodash-es` (tree-shakeable)

---

## Phase 1 scope — what to build NOW

See `docs/PHASE-1-SCOPE.md`. Admin UI specifics:

**Build in Phase 1:**
- Admin login + forgot/reset password screens
- Admin dashboard (basic tenant stats)
- User management (CRUD, invite, role assignment)
- Department + cohort management
- Tenant settings (branding, signatory info, notification toggles)
- Course builder + lesson editors (all 8 content types) + quiz builder
- Enrolment UI (assign courses to users/depts/cohorts)
- Progress + due date visibility
- In-app notification settings

**Do NOT build (Phase 1.5):**
- Reports & analytics screens
- Audit log viewer UI
- Manager dashboards
- Razorpay paid course management UI
- Certificate template editor
- Bulk CSV import UI
- Sandbox / demo tenant signup UI

---

## Critical patterns — non-negotiable

### Pattern 1: All API calls use generated OpenAPI client (once available)

Once the backend publishes `openapi.json`, run `npm run openapi:generate`. Use the generated typed methods. **No hand-written API calls with `HttpClient` directly** except very early Phase 0 bootstrap.

### Pattern 2: All HTTP requests send credentials

```typescript
// withCredentials sends the elevity_auth cookie
fetch(url, { credentials: 'include' })
// Angular: { withCredentials: true }
```

### Pattern 3: Verify admin role after login

After successful login, check `user.roles` includes `tenant_admin` or `super_admin`. If not, log out and show error. See `docs/02-api-contract.md` §13.

### Pattern 4: AdminRoleGuard on every protected route

Every route inside `AdminLayout` uses `adminRoleGuard` (see §5.3 of setup doc). Non-admin users hitting `/admin/*` get bounced to `/login` or `/forbidden`.

### Pattern 5: Design tokens, not hardcoded colors

```scss
.button { background: var(--color-primary); }  // ✅
.button { background: #1E2A4A; }               // ❌
```

### Pattern 6: PrimeNG components are tools, not the design

Use PrimeNG (Button, InputText, Dialog, Table, etc.) when they fit. Customize via design tokens. Build custom only when PrimeNG genuinely doesn't fit (rare).

### Pattern 7: Sakai layout is the spine

The Sakai-derived `AdminLayoutComponent` (sidebar + topbar) wraps every protected route. Don't reinvent it per page.

### Pattern 8: Desktop-first

Admin is **primarily desktop UI**. Per PRD §5.2 it's a "web interface". Render reasonably on tablet (768–1023px) — sidebar collapses to icon strip. Below 768px, show a "Best viewed on a larger screen" message + read-only critical screens. Do NOT apply learner UI's mobile-first responsive patterns here.

### Pattern 9: 401 → redirect to /admin/login

`ErrorInterceptor` catches 401, clears auth state, navigates to `/login` (which renders at `/admin/login`).

### Pattern 10: Mock data is OK in Phase 0; replace with API in Module 1

Use static JSON fixtures in `src/assets/fixtures/` and `MockApiService` while backend is being built. Toggle via `environment.enableMockApi`.

### Pattern 11: Lazy load every feature module

```typescript
{
  path: 'users',
  loadChildren: () => import('./features/users/users.module').then(m => m.UsersModule),
}
```

Admin UI loads many large feature modules (course builder, quiz builder); lazy loading keeps initial bundle small.

### Pattern 12: Type safety > convenience

Use OpenAPI types everywhere. No `any` for API responses. If types don't fit, regenerate client. If still wrong, flag to Vivek.

---

## API contract — quick reference

(Full details in `docs/02-api-contract.md`.)

- Base URL: `window.location.origin + '/api/v1'`
- Auth: httpOnly cookie `elevity_auth` (automatic via `withCredentials: true`)
- Errors: `{ statusCode, code, message, details?, requestId }`
- Pagination: `?page=1&pageSize=20` → `{ items, total, page, pageSize }`
- Tenant context: backend resolves from subdomain
- 401 → ErrorInterceptor redirects to login

---

## File layout

Follow `docs/01-admin-ui-setup.md` §4:
- `src/app/core/` — singleton services
- `src/app/shared/` — reusable components, pipes, directives
- `src/app/layout/` — AdminLayout (from Sakai), AuthLayout, PublicLayout
- `src/app/features/` — lazy-loaded feature modules (auth, dashboard, users, departments, cohorts, courses, etc.)
- `src/app/api-client/` — GENERATED from OpenAPI; do not hand-edit

---

## Code style

- TypeScript strict mode
- Standalone components OR NgModules — consistent
- Reactive forms for any non-trivial form
- One component per file
- Named exports
- Async with `async/await`
- Use `signal()` for component state

---

## Routing conventions

- Top-level routes in `app-routing.module.ts`
- Feature module routes in `features/<feature>/<feature>-routing.module.ts`
- Lazy load every feature
- Auth routes outside `AdminLayout`
- Protected routes use `adminRoleGuard`
- Page titles via Angular Router's `title` field

---

## Team coordination

Backend developer (also main dev) owns the API. Part-time developer owns learner UI.

- API is the contract. Generated OpenAPI client is the consumption surface.
- When API changes, regenerate client. TypeScript errors guide updates.
- See `docs/TEAM-COORDINATION.md` for the broadcast rules.

---

## When you don't know

1. Check `docs/01-admin-ui-setup.md` and `docs/02-api-contract.md`
2. Check the PRD section for the specific feature
3. **Ask in chat — do not guess**

---

## Phase context (Phase 0)

Right now (Phase 0): Angular project setup, design system (navy + electric blue), folder structure, layout shells, core service skeletons, admin login screen rendered with design tokens.

After Phase 0, Module specs arrive one at a time:
- ✅ Phase 0 (this) — Angular bootstrap, design tokens, layouts, login screen rendered
- ⏳ Module 1 (Auth & Sessions) — pending; login form wiring + forgot/reset
- ⏳ Modules 2–13 — pending

**Do not implement screens that haven't been specified yet.** Phase 0 DoD: `docs/01-admin-ui-setup.md` §9.

---

*Project Owner: Vivek Sarvaiya (Code Buster). For design decisions or pushback, ask in chat — do not silently deviate.*
