# CLAUDE.md: bpco-lms-admin (LMS admin UI)

Loaded automatically for AI agents working in this repo. Rewritten 2026-12-24 to match the code that is live on prod; the June 2026 "Phase 0" setup notes and `docs/` folder were removed (they are in git history, the PRD moved to the docs repo).

## What this repo is

The Angular admin app of the ElevityHub LMS, used by workspace admins, instructors and managers. It is served at `https://<workspace>.elevityhub.com/admin/` (built with base `/admin/`) and talks only to the LMS API of the same host (`/api/v1`, cookies, `withCredentials`). The workspace comes from the host name; the app sends no workspace header.

The other LMS repos: `bpco-lms-api` (NestJS API) and `bpco-lms-learner` (learner PWA). Do not write API or learner code here.

## Single-workspace mode (this client copy, SW1)

This copy runs for one company. The build setting `environment.singleWorkspace` names the one workspace (the same name as the API's `SINGLE_WORKSPACE`); then every address is that workspace (`core/tenant/resolve-host.ts`), nobody is sent to an `app.` address, Google sign-in starts on this address, "Switch workspace" is never shown, and billing links are hidden (the API gives `billingUrl: null`).

- `npm run dev` runs in this mode (`--configuration single`, `environment.single.ts`): open `http://localhost:4200/admin/login`. `npm run dev:multi` is the normal product (`http://<name>.localtest.me:4200/admin/login`).
- `environment.staging.ts` and `environment.prod.ts` name the workspace; `environment.ts` (unit and browser tests) keeps `null`, so the suites run as the normal product. The mode's tests: `core/tenant/resolve-host.spec.ts` and `core/tenant/single-workspace.spec.ts`.

## Client branding (this client copy, SW4)

The screens show the client's name and logo in place of ElevityHub. It has two parts:

- **Name:** the build setting `environment.brandName` (`'BPCO'` in `environment.single.ts`, `.staging.ts` and `.prod.ts`, `null` in `environment.ts`). `core/brand/brand.ts` gives it to the sign-in header, the sidebar logo (alt text), the Guide header and the browser tab title (`BrandTitleStrategy`). The route titles in the code still say ElevityHub; the title strategy swaps the name.
- **Image files and page file:** the `single`, `staging` and `production` builds (`angular.json`) use `src/index.bpco.html` as the page and copy `brand/bpco/` over the product's files of the same name (browser tab icons, `assets/images/icon.svg`, `assets/images/logo-horizontal-dark-notag.png` for the sidebar). When `src/index.html` changes, make the same change in `src/index.bpco.html`.
- The files in `brand/bpco/` are made by `node brand/make-brand-files.mjs` in the docs repo, from one square icon and one horizontal logo. To change the logo run it with the new files; do not make the sizes by hand. Today they are a text logo (a "B" icon and the word BPCO), until the client sends its logo.
- `null` is the normal product, and that is what the unit and browser tests run. The tests of this part: `core/brand/brand.spec.ts`.
- Not changed: the footer line with its links, texts that name ElevityHub support or an ElevityHub login, the Guide texts, and the two unused product logo files `assets/images/logo-horizontal-*-notag.svg` (open items in the docs `PENDING.md` section 13).

## Google sign-in off (this client copy, SW22)

The sign-in page of this copy has no "Continue with Google" button. The build setting `environment.googleSignIn` switches it (`false` in `environment.single.ts`, `.staging.ts` and `.prod.ts`, `true` in `environment.ts`); `core/auth/google-sign-in.ts` reads it.

- With `false`, `features/auth/login/` shows no "or" line and no button. A refused sign-in says "Invalid email or password." with no word about Google. An address with `?error=<code>` (the way a Google problem comes back) gets a plain message.
- `true` is the normal product, and that is what the unit tests and the browser suite run (the suite's `ng serve` uses `environment.ts`). The tests of this part: `features/auth/login/login.component.spec.ts` (GSI-F01 to GSI-F08).
- Only the page changed. The API still has the Google routes; on the BPCO server they cannot work, because no Google keys are set (docs `PENDING.md`, SW23).

## Course audience (this client copy, SW24)

The Settings tab of a course has an "Audience" section after General (`features/courses/settings/`): a tick for each designation of the company's list (`core/api/designations.api.service.ts`, `GET /designations`) and a tick for Male and for Female.

- It only marks who the course is meant for, and the section says so. It does not limit enrolment and hides nothing (docs `PENDING.md`, SW25).
- No tick means everyone. Each tick is saved at once with the whole list (`audience_designation_ids`, `audience_genders` of `PATCH /admin/courses/:id`). The saves go one after another; a refused save shows the message and puts the ticks back to what is saved.
- A collaborator and an archived course see the ticks but cannot change them, like the rest of the page.
- It is not behind a build setting: the normal build shows it too, and the API of this copy has the list in every workspace.
- Tests: `features/courses/settings/course-settings.component.spec.ts` (CAU-F01 to CAU-F10).

## Designations by place (this client copy, SW48)

The build setting `environment.placeDesignations` (`true` in `environment.single.ts`, `.staging.ts` and `.prod.ts`, `false` in the others, which the test suites run) shows the menu page `/designations` and the tab "Designations" on Edit user (`features/designations/`). One person can hold designations in several mandals; the highest one is the person's Designation on the Profile tab, which is then read only.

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

- **This client copy (SW3):** a push to `single-workspace` runs `deploy-bpco.yml`: lint and unit tests, then a production build and a deploy to the BPCO server (`/var/www/bpco-lms/admin`, served at `/admin/`). The browser suite is not part of it yet. The lines below describe the ElevityHub workflows; their files are still in `.github/workflows` and must not be run for this copy. Server details: docs `system/SERVERS-AND-DEPLOYS.md`. **How it gets there (SW50):** the workflow puts the build in the branch `bpco-release` of this repo (never edit that branch) and the server fetches it within a minute or two; `deploy/bpco/publish.sh` is a copy of the one in the API repo: change both.
- Push `develop-new`: deploys to DEV (`dev.elevityhub.com`, the shared company DEV server). **This workflow runs no tests**, so run lint, unit tests and the full real suite locally first.
- Push `main`: runs the tests only. Prod deploys only by "Run workflow" on `deploy-prod.yml` (tests again, release folder, health check, rollback workflow).
- Pushes and deploys need the owner's explicit yes.

## Rules

- Read the real code before any change; plan with a FURPS check (`docs/FURPS-RULES.md`) and tests that fail first.
- Every setting and feature gets help text on its screen (self-serve product).
- No hard-coded colours: use the design tokens. Desktop first; tablet must work.
- Test data dates are relative to today, and a browser test scrolls inside a scroll box before clicking (OP273).
