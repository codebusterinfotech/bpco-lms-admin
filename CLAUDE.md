# CLAUDE.md: bpco-lms-admin (LMS admin UI)

Loaded automatically for AI agents working in this repo. Rewritten 2026-12-24 to match the code that is live on prod; the June 2026 "Phase 0" setup notes and `docs/` folder were removed (they are in git history, the PRD moved to the docs repo).

## What this repo is

The Angular admin app of the ElevityHub LMS, used by workspace admins, instructors and managers. It is served at `https://<workspace>.elevityhub.com/admin/` (built with base `/admin/`) and talks only to the LMS API of the same host (`/api/v1`, cookies, `withCredentials`). The workspace comes from the host name; the app sends no workspace header.

The other LMS repos: `bpco-lms-api` (NestJS API) and `bpco-lms-learner` (learner PWA). Do not write API or learner code here.

## Single-workspace mode (this client copy, SW1)

This copy runs for one company. The build setting `environment.singleWorkspace` names the one workspace (the same name as the API's `SINGLE_WORKSPACE`); then every address is that workspace (`core/tenant/resolve-host.ts`), nobody is sent to an `app.` address, Google sign-in starts on this address, "Switch workspace" is never shown, and billing links are hidden (the API gives `billingUrl: null`).

- `npm run dev` runs in this mode (`--configuration single`, `environment.single.ts`): open `http://localhost:4200/admin/login`. `npm run dev:multi` is the normal product (`http://<name>.localtest.me:4200/admin/login`).
- `environment.staging.ts` and `environment.prod.ts` name the workspace; `environment.ts` (unit and browser tests) keeps `null`, so the suites run as the normal product. The mode's tests: `core/tenant/resolve-host.spec.ts` and `core/tenant/single-workspace.spec.ts`.

## Where the real documentation is

The docs repo `codebusterinfotech/bpco-lms-docs` (locally the `bpco-lms-docs` folder next to this one). Start at its `README.md`. Most useful:
- `system/01-architecture.md`: multi-tenancy, sign-in, roles, statuses, limits, jobs.
- `system/02-flows.md`: every flow as built.
- `system/SERVERS-AND-DEPLOYS.md`: servers, branches, deploys.
- `product/LMS-FEATURES.md`: every LMS feature as built.
- `testing/HOW-TESTS-RUN.md`: how the test suites run.
- `PENDING.md` and `08-decisions.md`: open items and decisions.

## Stack and layout (as built)

- Angular 21 (standalone components, signals), PrimeNG 21 with `@primeuix/themes`, SCSS design tokens.
- `src/app/core/`: API services (`core/api/*.api.service.ts`, hand-written on `HttpClient`; `src/app/api-client/` is empty, no generated client is used), auth, guards, tenant, upload, export.
- `src/app/features/`: audit, auth, certificates, cohorts, courses (builder, lesson editors, quizzes), dashboard, departments, guide, my-team, notifications, reports, settings, users.
- `src/app/layout/`: admin, auth and public layouts. `src/app/shared/`: shared components.
- Roles that use this app: `tenant_admin`, `manager`, `instructor` (learners use the learner app).

## Run, test, build

- Local: `npm run dev` (port 4200, proxy to the local API on 3000), open `http://acme.localtest.me:4200/admin/login`. Local logins: `docs/system/LOCAL-SETUP.md`.
- Lint: `npm run lint`. Unit tests (Vitest): `npm run test:ci`; on Windows run them from PowerShell with the `E:\` path.
- Real browser tests: `npm run e2e:real` against the API started on the e2e database (`npm run e2e:seed` and `npm run e2e:api` in the API repo); see `docs/testing/HOW-TESTS-RUN.md`.
- Build: `npm run build -- --configuration=staging` (DEV) or `--configuration=production` (prod).

## Deploy

- Push `develop-new`: deploys to DEV (`dev.elevityhub.com`, the shared company DEV server). **This workflow runs no tests**, so run lint, unit tests and the full real suite locally first.
- Push `main`: runs the tests only. Prod deploys only by "Run workflow" on `deploy-prod.yml` (tests again, release folder, health check, rollback workflow).
- Pushes and deploys need the owner's explicit yes.

## Rules

- Read the real code before any change; plan with a FURPS check (`docs/FURPS-RULES.md`) and tests that fail first.
- Every setting and feature gets help text on its screen (self-serve product).
- No hard-coded colours: use the design tokens. Desktop first; tablet must work.
- Test data dates are relative to today, and a browser test scrolls inside a scroll box before clicking (OP273).
