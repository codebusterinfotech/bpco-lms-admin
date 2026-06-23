# elevity-hub-admin

Angular admin UI for **Elevity Hub v2** — a multi-tenant LMS SaaS platform. Served at
`{tenant}.elevityhub.com/admin/*` for tenant administrators.

- **Stack:** Angular 21 (standalone) · PrimeNG 21 + `@primeuix/themes` (Aura) · SCSS design
  tokens (navy + electric blue) · signals · cookie auth (`withCredentials`).
- **Base href:** `/admin/` (served under the `/admin/` path of each tenant subdomain).

See `CLAUDE.md` and `docs/01-admin-ui-setup.md` for architecture, design tokens, and conventions.

## Status — Phase 0 (project setup)

Per `docs/01-admin-ui-setup.md` §9, this pass delivers:

- Angular 21 project + PrimeNG 21 (Aura theme) integrated.
- Design tokens (navy + electric blue) in `src/styles/design-tokens.scss`, applied globally.
- Folder structure per §4 (`core/`, `shared/`, `layout/`, `features/`).
- Core service skeletons: `TenantContextService`, `AuthService` (signals), `adminRoleGuard`,
  `ApiClient`, functional `tokenInterceptor` + `errorInterceptor`, `ThemeService`,
  `PlatformService`, `MockApiService`.
- Layout shells: `AdminLayoutComponent` (sidebar + topbar), `AuthLayoutComponent`,
  `PublicLayoutComponent`.
- Routing skeleton with lazy placeholder features ("Coming soon") + a rendered admin
  **login screen** at `/admin/login`.

**Deferred:** real auth logic (Module 1), feature screens (their modules), charts/reports,
OpenAPI client generation (runs once the backend publishes `openapi.json`).

> Notes vs. the setup doc: built on the installed **Angular 21 / PrimeNG 21** toolchain
> (the doc targeted 17), so this uses standalone components + `app.config.ts`, functional
> interceptors/guards, and PrimeNG 21's `providePrimeNG` theming instead of the v17
> `primeng/resources` CSS. The `AdminLayout` is a hand-built Sakai-style shell (sidebar +
> topbar) using the design tokens; drop-in Sakai assets can replace it later.

## Local development

```bash
npm install
npm run dev        # ng serve on :4200 with proxy.conf.json → backend at :3000
# open http://acme.localtest.me:4200/admin/login
npm run build      # production build → dist/elevity-hub-admin
```

`localtest.me` resolves any subdomain to `127.0.0.1`, so `acme.localtest.me:4200` lets
`TenantContextService` see `subdomain = 'acme'`.

Once the backend publishes `openapi.json`, generate the typed client:

```bash
npm run openapi:generate
```
