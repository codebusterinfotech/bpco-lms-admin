# elevity-hub-admin

Angular admin UI for **Elevity Hub v2** — a multi-tenant LMS SaaS platform. Served at
`{tenant}.elevityhub.com/admin/*` for tenant administrators.

- **Stack:** Angular 21 (standalone) · PrimeNG 21 + `@primeuix/themes` (Aura) · SCSS design
  tokens (navy + electric blue) · signals · cookie auth (`withCredentials`).
- **Base href:** `/admin/` (served under the `/admin/` path of each tenant subdomain).

See `CLAUDE.md` for how this repo is built, tested and deployed, and the docs repo
`codebusterinfotech/elevityhub-docs` (start at its `README.md`) for the architecture, flows and features
as built. The June 2026 setup notes (`docs/`) were removed on 2026-12-24 (in git history).

## Status

Live on prod (every workspace's `/admin`). DEV deploys from `develop-new`, prod from `main` by
"Run workflow".

## Local development

```bash
npm install
npm run dev        # ng serve on :4200 with proxy.conf.json → backend at :3000
# open http://acme.localtest.me:4200/admin/login
npm run build      # production build → dist/elevity-hub-admin
```

`localtest.me` resolves any subdomain to `127.0.0.1`, so `acme.localtest.me:4200` lets
`TenantContextService` see `subdomain = 'acme'`.

Tests: `npm run lint`, `npm run test:ci`, `npm run e2e:real` (see `docs/testing/HOW-TESTS-RUN.md` in the docs repo).
