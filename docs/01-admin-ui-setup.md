# Admin UI — Setup Document

**Document purpose:** Everything you need to set up the `elevity-hub-admin` Angular project before Module 1 feature work begins. Covers project bootstrap, design system (navy + electric blue palette), folder structure, core services, layouts, routing.

**Definition of Done for Phase 0 (admin repo):** Angular dev server runs cleanly, admin login screen renders with navy + electric blue design tokens applied, layout shells exist, core services have skeleton implementations, project is ready for Module 1 (Auth) work.

---

## 1. What you're building

The admin experience for Elevity Hub. One Angular app, served at `{tenant}.elevityhub.com/admin/*`.

| Surface | URL pattern | Build target |
|---------|------------|--------------|
| **Admin web UI** | `acme.elevityhub.com/admin/*` | `dist/elevity-hub-admin/` served by Nginx |
| **Super Admin (Phase 1.5)** | `admin.elevityhub.com/*` | Same Angular project (separate route module) |

**Single Angular project, served at the `/admin/` path of every tenant subdomain.**

The learner UI is a **separate Angular project** owned by the part-time developer at `acme.elevityhub.com/` (root path). You never touch it. You never import from it.

---

## 2. Initial Angular bootstrap

### 2.1 Create the project

```bash
npm i -g @angular/cli@17
ng new elevity-hub-admin --routing --style=scss --strict --skip-tests=false --package-manager=npm
cd elevity-hub-admin
```

### 2.2 Install PrimeNG + Sakai template

```bash
npm install primeng primeicons @primeng/themes
npm install primeflex
```

**Use the Sakai admin template** for layout patterns — it's PrimeNG's official admin dashboard template with sidebar + topbar.

Download Sakai from PrimeNG's GitHub or marketplace. Integrate:
- `src/app/layout/` → Sakai's layout shell (sidebar, topbar, menu)
- Drop Sakai's demo content (we don't need it)
- `src/styles.scss` → start from Sakai's theme variables; override with our design tokens

### 2.3 Additional dependencies

```bash
# Auth + HTTP
npm install jwt-decode

# State (lightweight)
npm install @ngneat/elf @ngneat/elf-entities @ngneat/elf-requests

# Utilities
npm install date-fns lodash-es
npm install -D @types/lodash-es

# Charts (for reports — used from Module 13+)
npm install chart.js

# Excel exports (for reports — Phase 1.5)
npm install exceljs file-saver
npm install -D @types/file-saver

# Rich text editor (for course content, announcements)
npm install ngx-quill quill

# OpenAPI client generator
npm install -D openapi-typescript-codegen
```

### 2.4 `package.json` scripts

```json
{
  "scripts": {
    "ng": "ng",
    "start": "ng serve --host 0.0.0.0 --port 4200",
    "dev": "ng serve --host 0.0.0.0 --port 4200 --proxy-config proxy.conf.json --poll 2000",
    "build": "ng build",
    "build:prod": "ng build --configuration=production",
    "test": "ng test",
    "lint": "ng lint",

    "openapi:generate": "openapi --input ../elevity-hub-api/openapi.json --output ./src/app/api-client --client axios --useOptions"
  }
}
```

Port `4200` for admin. Learner uses `4201` to avoid collision.

### 2.5 `angular.json` — base href

Admin is served at `/admin/`, so:

```json
"projects": {
  "elevity-hub-admin": {
    "architect": {
      "build": {
        "options": {
          "baseHref": "/admin/",
          "deployUrl": "/admin/",
          "outputPath": "dist/elevity-hub-admin"
        }
      }
    }
  }
}
```

### 2.6 Proxy config (for local dev)

`proxy.conf.json`:

```json
{
  "/api/v1": {
    "target": "http://localhost:3000",
    "secure": false,
    "changeOrigin": false,
    "logLevel": "info"
  }
}
```

When running `npm run dev`, requests to `http://acme.localtest.me:4200/api/v1/...` get proxied to your backend at `localhost:3000`.

---

## 3. Design system (navy + electric blue palette)

The admin experience uses a **professional, dense, information-rich** design language — navy for primary actions, electric blue for accents and interactive states, slate-gray surfaces. Distinct from the learner UI (warm orange/teal) — the visual difference signals "this is admin, not learner".

### 3.1 Design tokens (`src/styles/design-tokens.scss`)

```scss
:root {
  /* Brand */
  --color-primary: #1E2A4A;          /* deep navy (primary actions) */
  --color-primary-hover: #2A3A6B;
  --color-primary-soft: #E0E7FF;
  --color-accent: #3B82F6;           /* electric blue (links, focus, interactive) */
  --color-accent-hover: #2563EB;
  --color-accent-soft: #DBEAFE;

  /* Surfaces */
  --color-bg: #F8FAFC;               /* slate-50 — overall app background */
  --color-surface: #FFFFFF;
  --color-surface-alt: #F1F5F9;       /* slate-100 — table rows, hover */
  --color-border: #E2E8F0;            /* slate-200 */
  --color-border-strong: #CBD5E1;

  /* Text */
  --color-text: #0F172A;              /* slate-900 — primary */
  --color-text-muted: #64748B;        /* slate-500 */
  --color-text-light: #94A3B8;        /* slate-400 */
  --color-text-inverse: #FFFFFF;

  /* Semantic */
  --color-success: #10B981;
  --color-success-soft: #D1FAE5;
  --color-warning: #F59E0B;
  --color-warning-soft: #FEF3C7;
  --color-danger: #EF4444;
  --color-danger-soft: #FEE2E2;
  --color-info: #0EA5E9;
  --color-info-soft: #E0F2FE;

  /* Tenant brand color override (set at runtime by ThemeService) */
  --color-tenant-brand: var(--color-primary);

  /* Typography */
  --font-sans: 'Inter', system-ui, -apple-system, sans-serif;
  --font-heading: 'Inter', system-ui, sans-serif;       /* admin: same family, just heavier weights */
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;

  --text-xs: 0.75rem;       /* 12px */
  --text-sm: 0.875rem;      /* 14px — admin table rows */
  --text-base: 1rem;        /* 16px */
  --text-lg: 1.125rem;      /* 18px */
  --text-xl: 1.25rem;       /* 20px */
  --text-2xl: 1.5rem;       /* 24px — section headings */
  --text-3xl: 1.875rem;     /* 30px — page titles */

  --weight-regular: 400;
  --weight-medium: 500;
  --weight-semibold: 600;
  --weight-bold: 700;

  /* Spacing (rem-based, 4px grid) */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-10: 2.5rem;
  --space-12: 3rem;
  --space-16: 4rem;

  /* Radius (admin: sharper than learner for professional feel) */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 10px;
  --radius-xl: 14px;
  --radius-full: 999px;

  /* Shadows (admin: crisper, neutral) */
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 2px 8px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 8px 24px rgba(15, 23, 42, 0.12);
  --shadow-xl: 0 20px 40px rgba(15, 23, 42, 0.18);

  /* Sidebar / topbar dimensions */
  --sidebar-width: 240px;
  --sidebar-collapsed-width: 64px;
  --topbar-height: 56px;

  /* Transitions */
  --transition-fast: 150ms ease;
  --transition-base: 200ms ease;
  --transition-slow: 300ms ease;

  /* Z-index */
  --z-sidebar: 100;
  --z-topbar: 200;
  --z-dropdown: 300;
  --z-modal: 1000;
  --z-toast: 2000;
}
```

### 3.2 Global styles (`src/styles.scss`)

```scss
@import 'primeicons/primeicons.css';
@import 'primeng/resources/themes/aura-light-blue/theme.css';  /* base; we override with tokens */
@import 'primeng/resources/primeng.css';
@import 'primeflex/primeflex.css';

@import 'styles/design-tokens';

@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

html, body {
  margin: 0;
  padding: 0;
  font-family: var(--font-sans);
  font-size: var(--text-base);
  font-weight: var(--weight-regular);
  color: var(--color-text);
  background: var(--color-bg);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

h1, h2, h3, h4, h5, h6 {
  font-family: var(--font-heading);
  font-weight: var(--weight-semibold);
  line-height: 1.3;
  margin: 0;
}

button {
  font-family: inherit;
  cursor: pointer;
}

a {
  color: var(--color-accent);
  text-decoration: none;
  &:hover { color: var(--color-accent-hover); }
}

/* Admin layout containers */
.admin-page {
  padding: var(--space-6);
  max-width: 1440px;
  margin: 0 auto;
}

.admin-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
}

/* Override PrimeNG default colors with our tokens */
.p-button {
  background: var(--color-primary);
  border-color: var(--color-primary);
  &:hover { background: var(--color-primary-hover); border-color: var(--color-primary-hover); }
}

.p-button.p-button-text {
  color: var(--color-accent);
  &:hover { background: var(--color-accent-soft); }
}
```

### 3.3 Admin UI is desktop-first

**The admin UI is designed for desktop viewports primarily.** Tenant Admins do their work on laptops, not phones. Per PRD §5.2, admin is a "web interface" — desktop focus.

However, **important screens should still render reasonably on tablet portrait (768px)** so an admin can review on the go. Below 768px, render a "Best viewed on a larger screen" notice + allow read-only access where feasible.

| Breakpoint | Behavior |
|------------|----------|
| Desktop (≥1024px) | Full admin experience: sidebar always visible, multi-column layouts, dense tables |
| Tablet (768–1023px) | Sidebar collapses to icon strip; tables become cards or horizontal-scroll |
| Mobile (<768px) | Render minimal notice: "The admin panel is best used on a tablet or larger screen." Allow login + view-only critical screens. |

This is different from the learner UI which is fully responsive across phone-tablet-desktop. Don't apply learner responsive patterns here.

---

## 4. Folder structure

```
elevity-hub-admin/
├── src/
│   ├── app/
│   │   ├── app.module.ts
│   │   ├── app-routing.module.ts
│   │   ├── app.component.ts
│   │   │
│   │   ├── core/                            ← singleton services
│   │   │   ├── auth/
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.guard.ts
│   │   │   │   ├── role.guard.ts            ← admin role enforcement
│   │   │   │   ├── token.interceptor.ts
│   │   │   │   └── auth.models.ts
│   │   │   ├── api/
│   │   │   │   ├── api-client.service.ts
│   │   │   │   ├── error.interceptor.ts
│   │   │   │   └── mock-api.service.ts      ← Phase 0 only
│   │   │   ├── tenant/
│   │   │   │   ├── tenant-context.service.ts
│   │   │   │   └── theme.service.ts
│   │   │   └── platform/
│   │   │       └── platform.service.ts
│   │   │
│   │   ├── shared/
│   │   │   ├── components/                  ← reusable: data-table, page-header, status-pill, empty-state
│   │   │   ├── pipes/
│   │   │   └── directives/
│   │   │
│   │   ├── layout/                          ← Sakai-derived layout shell
│   │   │   ├── admin-layout/                ← sidebar + topbar + main content area
│   │   │   │   ├── admin-layout.component.ts
│   │   │   │   ├── sidebar/
│   │   │   │   ├── topbar/
│   │   │   │   └── breadcrumb/
│   │   │   ├── auth-layout/                 ← centered card on slate background (login screens)
│   │   │   └── public-layout/               ← minimal (super-admin signup, etc.)
│   │   │
│   │   ├── features/                        ← lazy-loaded modules (one per major surface)
│   │   │   ├── auth/                        ← /admin/login, /admin/forgot-password, etc.
│   │   │   ├── dashboard/                   ← /admin (tenant admin home)
│   │   │   ├── users/                       ← /admin/users — Module 4 territory
│   │   │   ├── departments/                 ← /admin/departments
│   │   │   ├── cohorts/                     ← /admin/cohorts
│   │   │   ├── courses/
│   │   │   │   ├── course-list/             ← /admin/courses
│   │   │   │   ├── course-builder/          ← /admin/courses/:id/edit (Module 5+)
│   │   │   │   ├── lesson-editors/          ← (Module 5)
│   │   │   │   └── quiz-builder/            ← (Module 6)
│   │   │   ├── enrolments/                  ← /admin/enrolments
│   │   │   ├── notifications/               ← /admin/notifications-settings
│   │   │   ├── settings/                    ← /admin/settings (branding, signatory, etc.)
│   │   │   └── audit/                       ← /admin/audit (Phase 1.5 UI)
│   │   │
│   │   └── api-client/                      ← GENERATED from OpenAPI
│   │       └── (generated)
│   │
│   ├── assets/
│   │   ├── images/                          ← placeholder logo, default avatar
│   │   └── fixtures/                        ← static JSON for Phase 0 mocks
│   │
│   ├── environments/
│   │   ├── environment.ts
│   │   ├── environment.staging.ts
│   │   └── environment.prod.ts
│   │
│   ├── styles.scss
│   ├── styles/
│   │   └── design-tokens.scss
│   ├── main.ts
│   └── index.html
│
├── proxy.conf.json
├── angular.json
├── package.json
├── tsconfig.json
└── README.md
```

---

## 5. Core services (skeletons)

Phase 0 builds skeletons that compile. Module 1 fills in the auth logic.

### 5.1 TenantContextService

Reads subdomain from `window.location.hostname`. Same logic as the learner repo (these services are technically duplicated by intent).

```typescript
// src/app/core/tenant/tenant-context.service.ts
import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TenantContextService {
  private _subdomain: string | null = null;

  constructor() {
    const host = window.location.hostname;
    const parts = host.split('.');

    if (parts.length >= 3) {
      const candidate = parts[0].toLowerCase();
      if (!['www', 'api'].includes(candidate)) {
        this._subdomain = candidate;
      }
    }
  }

  get subdomain(): string | null { return this._subdomain; }
  get hasTenant(): boolean { return this._subdomain !== null; }
  get isSuperAdmin(): boolean { return this._subdomain === 'admin'; }
}
```

### 5.2 AuthService (skeleton)

```typescript
// src/app/core/auth/auth.service.ts
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface AdminCurrentUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  roles: string[];
  tenantId: string;
  subdomain: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _currentUser = signal<AdminCurrentUser | null>(null);
  currentUser = this._currentUser.asReadonly();

  constructor(private http: HttpClient) {}

  // Stubs — Module 1 fills these in
  async login(email: string, password: string): Promise<void> {
    throw new Error('Not yet implemented — wire in Module 1');
  }

  async logout(): Promise<void> {
    throw new Error('Not implemented');
  }

  async refreshUser(): Promise<AdminCurrentUser | null> {
    return null;
  }

  get isAuthenticated(): boolean {
    return this._currentUser() !== null;
  }

  get isAdminRole(): boolean {
    return this._currentUser()?.roles.includes('tenant_admin') ?? false;
  }
}
```

### 5.3 RoleGuard

Admin UI requires `tenant_admin` (or `super_admin`) role on every protected route.

```typescript
// src/app/core/auth/role.guard.ts
import { inject, Injectable } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const adminRoleGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    router.navigate(['/login']);
    return false;
  }
  if (!auth.isAdminRole) {
    router.navigate(['/forbidden']);
    return false;
  }
  return true;
};
```

### 5.4 TokenInterceptor

Same shape as learner repo — attaches credentials.

```typescript
// src/app/core/auth/token.interceptor.ts
import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable()
export class TokenInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req.clone({ withCredentials: true }));
  }
}
```

### 5.5 ErrorInterceptor

Same shape — 401 → redirect to admin login.

```typescript
// src/app/core/api/error.interceptor.ts
import { Injectable, inject } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  private router = inject(Router);
  private auth = inject(AuthService);

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<any> {
    return next.handle(req).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 401) {
          this.auth.logout();
          this.router.navigate(['/login']);
        }
        return throwError(() => err);
      })
    );
  }
}
```

### 5.6 ApiClient (skeleton)

```typescript
// src/app/core/api/api-client.service.ts
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ApiClient {
  get baseUrl(): string {
    return `${window.location.origin}/api/v1`;
  }
}
```

### 5.7 Environment files

```typescript
// src/environments/environment.ts
export const environment = {
  production: false,
  apiBaseUrl: '/api/v1',
  enableMockApi: true,    // toggle for Phase 0 before backend exists
};
```

---

## 6. Routing skeleton

```typescript
// src/app/app-routing.module.ts
import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { adminRoleGuard } from './core/auth/role.guard';

const routes: Routes = [
  // Auth — no role check, just login/forgot/reset
  {
    path: 'login',
    loadChildren: () => import('./features/auth/login.module').then(m => m.LoginModule),
  },
  {
    path: 'forgot-password',
    loadChildren: () => import('./features/auth/forgot-password.module').then(m => m.ForgotPasswordModule),
  },
  {
    path: 'reset-password',
    loadChildren: () => import('./features/auth/reset-password.module').then(m => m.ResetPasswordModule),
  },
  {
    path: 'forbidden',
    loadChildren: () => import('./features/auth/forbidden.module').then(m => m.ForbiddenModule),
  },

  // Protected admin routes — wrapped in AdminLayout, guarded
  {
    path: '',
    canActivate: [adminRoleGuard],
    loadChildren: () => import('./features/dashboard/dashboard.module').then(m => m.DashboardModule),
  },
  {
    path: 'users',
    canActivate: [adminRoleGuard],
    loadChildren: () => import('./features/users/users.module').then(m => m.UsersModule),
  },
  {
    path: 'departments',
    canActivate: [adminRoleGuard],
    loadChildren: () => import('./features/departments/departments.module').then(m => m.DepartmentsModule),
  },
  // ... more lazy-loaded modules as we go

  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'top' })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
```

Phase 0: most feature modules have placeholder components rendering "Coming soon". The structure must compile.

---

## 7. Layout shells

### 7.1 AdminLayout

Used for all protected admin routes. Topbar + collapsible sidebar + main content area.

Built from Sakai template. Key parts:
- **Sidebar:** vertical navigation grouped by section (Dashboard, People, Content, Enrolments, Reports, Settings). Collapsible to icon-only on tablet.
- **Topbar:** breadcrumb + search box + notifications bell + tenant brand + user avatar dropdown.
- **Main:** scrollable content area; pages render here.

### 7.2 AuthLayout

Used for: `/login`, `/forgot-password`, `/reset-password`, `/forbidden`.

Visual: centered card on slate-gray background. Small "Elevity Hub" wordmark at top. Footer with links to learner login + support.

### 7.3 PublicLayout

Used for: rare public pages (e.g., terms, privacy if hosted here).

---

## 8. Local dev workflow

### 8.1 Before backend is ready (Phase 0 Days 1–3)

```bash
npm run dev
# → opens http://acme.localtest.me:4200/admin/
```

Use static fixtures in `src/assets/fixtures/` for any data display. Toggle via `environment.enableMockApi = true`.

### 8.2 With backend running (Day 4+)

```bash
# Backend runs at acme.localtest.me:3000
npm run dev
# → frontend at :4200, proxies /api/v1 to :3000
```

`proxy.conf.json` (configured above) routes API calls to local backend.

### 8.3 Subdomain testing

`localtest.me` resolves any subdomain to 127.0.0.1. So `acme.localtest.me:4200` works, and `TenantContextService` sees `subdomain = 'acme'`.

---

## 9. Definition of Done for Phase 0 (admin repo)

1. ☐ `elevity-hub-admin` repo created on GitHub
2. ☐ Angular project initialized with PrimeNG + Sakai integrated
3. ☐ `docs/` populated, `CLAUDE.md` in repo root
4. ☐ Design tokens applied (navy + electric blue visible on rendered pages)
5. ☐ Folder structure matches §4
6. ☐ Core services have skeleton implementations: TenantContextService, AuthService, RoleGuard, ApiClient, TokenInterceptor, ErrorInterceptor
7. ☐ Routing skeleton compiles with placeholder components
8. ☐ Layout shells exist (AdminLayout from Sakai, AuthLayout, PublicLayout)
9. ☐ Admin login screen renders at `http://acme.localtest.me:4200/admin/login` with design tokens visible
10. ☐ `npm run build` succeeds without errors

---

## 10. What Phase 0 does NOT include

- ❌ Actual login logic — Module 1
- ❌ Dashboard widgets, user management UI, course builder, etc. — respective modules
- ❌ Charts/reports — Module 13 (Phase 1.5)
- ❌ Real API integration — Module 1 (backend has nothing to call yet)

---

## 11. After Phase 0

Vivek sends Module 1 (Auth & Sessions) admin UI packet. Contains HTML mockups for:
- Admin login (desktop + mobile-tablet)
- Admin forgot password (desktop + mobile-tablet)
- Admin reset password (desktop + mobile-tablet)

You convert mockups to Angular components, wire to the API client, test against running backend.

---

*Read `02-api-contract.md` next — explains how to call the backend.*
