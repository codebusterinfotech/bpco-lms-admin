# API Contract Reference (Admin UI)

**For:** Main developer building admin UI
**What this is:** Everything you need to know about how to call the backend. Not a complete API reference (each module's spec packet has those details) — this is the *shape* of API interactions.

---

## 1. API base URL pattern

The API is **subdomain-routed**. The same `/api/v1` prefix applies to both central and tenant requests, but the host differs.

### Tenant endpoints (most of them)

Served from the tenant's subdomain:

```
https://acme.elevityhub.com/api/v1/courses
https://acme.elevityhub.com/api/v1/me
https://acme.elevityhub.com/api/v1/lessons/{lessonId}
```

When your Angular app loads at `acme.elevityhub.com/admin/...`, **the API is at the same origin**. Just hit `/api/v1/...` — no CORS, no full URLs needed.

```typescript
// In your ApiClient
get baseUrl(): string {
  return `${window.location.origin}/api/v1`;
  // → 'https://acme.elevityhub.com/api/v1' in production
  // → 'http://acme.localtest.me:4201/api/v1' in local dev (proxied to :3000)
}
```

### Central endpoints (workspace picker, central login, signup, verify)

Served from the root domain:

```
https://elevityhub.com/api/v1/auth/central-login
https://elevityhub.com/api/v1/auth/workspace-picker
https://elevityhub.com/api/v1/signup
https://elevityhub.com/api/v1/certificates/verify/{certId}
```

When your Angular app is loaded at `elevityhub.com/...` (e.g., user is on the central login page), the API is same-origin.

```typescript
// Same baseUrl logic works
get baseUrl(): string {
  return `${window.location.origin}/api/v1`;
  // → 'https://elevityhub.com/api/v1' in this case
}
```

### When you might need cross-origin calls

Rare, but possible:
- Central login form (on `elevityhub.com`) needs to call a tenant endpoint
- Tenant page needs to call a central endpoint (e.g., to look up workspace info)

For these, use the full URL. The backend CORS allows `*.elevityhub.com` with `credentials: true`. Cookies scoped to `.elevityhub.com` work across subdomains.

```typescript
// Example: central page calling a tenant endpoint
fetch('https://acme.elevityhub.com/api/v1/something', {
  credentials: 'include',
})
```

---

## 2. Auth flow — how login actually works

There are **two login surfaces**.

### 2.1 Tenant subdomain login (most common)

User is at `acme.elevityhub.com/login`. They enter email + password. Flow:

```
1. POST https://acme.elevityhub.com/api/v1/auth/login
   Body: { email, password }

2. Backend validates → issues JWT → sets cookie:
   Set-Cookie: elevity_auth=<jwt>; HttpOnly; Secure; SameSite=Lax;
               Domain=acme.elevityhub.com; Max-Age=86400

3. Backend returns:
   {
     user: { id, email, name, roles, tenantId, subdomain },
     redirectTo: '/'  // or '/admin' for admin users
   }

4. Frontend navigates to redirectTo. Cookie auto-sent on next request.
```

**You don't manage the JWT.** Cookie is HttpOnly — your JavaScript can't see it. You only need to:
- Send credentials on every fetch (`credentials: 'include'`)
- Call `/api/v1/me` on app boot to check if the cookie is valid and get current user info

### 2.2 Central login (for users who don't know which tenant they belong to)

User is at `elevityhub.com/login`. They enter email + password. Flow:

```
1. POST https://elevityhub.com/api/v1/auth/central-login
   Body: { email, password }

2. Backend looks up email in public.user_directory
   → finds 1 or more tenants the user belongs to

3a. If exactly ONE tenant:
    Backend returns:
    {
      tenants: [{ tenantId, subdomain, name }],
      exchangeToken: '<one-time-token>'
    }
    Frontend immediately navigates to:
      https://acme.elevityhub.com/admin/auth/callback?exchange=<token>

3b. If MULTIPLE tenants:
    Backend returns:
    { tenants: [...all], pickerToken: '<short-lived-token>' }
    Frontend shows workspace picker UI.
    User clicks a tenant → frontend calls:
      POST https://elevityhub.com/api/v1/auth/workspace-picker
      Body: { pickerToken, tenantId }
      Response: { exchangeToken, subdomain }
    Frontend navigates to:
      https://acme.elevityhub.com/admin/auth/callback?exchange=<token>

4. At https://acme.elevityhub.com/admin/auth/callback?exchange=<token>:
   Frontend immediately calls:
     POST https://acme.elevityhub.com/api/v1/auth/exchange
     Body: { exchangeToken }
   Backend validates token → issues JWT cookie scoped to acme.elevityhub.com
   Frontend navigates to '/' (or /admin)
```

The exchange step is the only way to set a cookie on a subdomain different from the one that authenticated. Don't try to set cookies cross-subdomain directly.

### 2.3 Token refresh

JWT access token expires in 1 hour. There's also a refresh token (90 days) in a separate cookie. The frontend doesn't manage refresh manually — the backend's auto-refresh middleware handles it:

```
1. Frontend makes any request with elevity_auth cookie
2. Backend sees access token expiring soon (< 5 min)
3. Backend rotates: issues new access + refresh tokens, sets cookies
4. Original request proceeds normally
5. Frontend never knew refresh happened
```

If both tokens are expired → backend returns 401. Frontend should redirect to login.

### 2.4 Logout

```
POST https://acme.elevityhub.com/api/v1/auth/logout
→ Backend: revokes session in tenant.sessions (revoked_at = now())
         + clears cookies
→ Frontend: navigates to /login
```

For "logout all devices":
```
POST https://acme.elevityhub.com/api/v1/auth/logout-all
→ Backend: revokes all non-current sessions for the user
```

---

## 3. Auth state in the frontend

### 3.1 On app boot

```typescript
// app.component.ts (or APP_INITIALIZER)
async ngOnInit() {
  try {
    const me = await this.authService.refreshUser();  // calls GET /api/v1/me
    if (!me && this.requiresAuth()) {
      this.router.navigate(['/login']);
    }
  } catch (err) {
    this.router.navigate(['/login']);
  }
}
```

### 3.2 On every protected route

Use an `AuthGuard` that checks `AuthService.isAuthenticated`. If not authenticated, redirect to `/login`.

### 3.3 On 401 from any API call

The `ErrorInterceptor` catches 401 → clears local user state → redirects to `/login`. Don't handle 401 per-component.

```typescript
// src/app/core/api/error.interceptor.ts
@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  constructor(private auth: AuthService, private router: Router) {}

  intercept(req, next) {
    return next.handle(req).pipe(
      catchError(err => {
        if (err.status === 401) {
          this.auth.clearLocalState();
          this.router.navigate(['/login']);
        }
        return throwError(() => err);
      })
    );
  }
}
```

---

## 4. Error response shape

Every error response from the backend has this shape:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_FAILED",
  "message": "Email address is invalid.",
  "details": { "field": "email" },   // optional
  "requestId": "9f8e7d6c-..."         // for support tickets
}
```

- `statusCode`: HTTP status (also reflected in the response status line)
- `code`: machine-readable error code in SCREAMING_SNAKE_CASE. Frontend can switch on this for user-friendly messages.
- `message`: human-readable English error. Show as-is or override with localized version.
- `details`: optional extra context.
- `requestId`: server-generated UUID for log correlation.

### Common error codes you'll see

| Code | HTTP | When |
|------|------|------|
| `AUTH_INVALID_CREDENTIALS` | 401 | Wrong email/password |
| `AUTH_ACCOUNT_LOCKED` | 403 | Too many failed attempts; locked temporarily |
| `AUTH_TOKEN_EXPIRED` | 401 | Refresh token also expired |
| `AUTH_GOOGLE_REQUIRED` | 403 | Tenant is `google_only`; can't use password |
| `AUTH_PASSWORD_REQUIRED` | 403 | Tenant is `password_only`; can't use Google |
| `TENANT_NOT_FOUND` | 404 | Subdomain doesn't exist |
| `TENANT_SUSPENDED` | 403 | Tenant in `suspended` status |
| `VALIDATION_FAILED` | 400 | DTO validation failed (check `details.field`) |
| `RESOURCE_NOT_FOUND` | 404 | The thing you're asking for doesn't exist |
| `RESOURCE_CONFLICT` | 409 | E.g., trying to enrol in a course you're already in |
| `RATE_LIMITED` | 429 | Too many requests |
| `SESSION_EVICTED` | 401 | This session was kicked by the 3-cap rule |

### Frontend handling pattern

```typescript
try {
  await this.api.courses.enrol({ courseId });
} catch (err) {
  switch (err.code) {
    case 'RESOURCE_CONFLICT':
      this.toast.info('You are already enrolled in this course.');
      break;
    case 'TENANT_SUSPENDED':
      this.router.navigate(['/account-issue']);
      break;
    default:
      this.toast.error(err.message || 'Something went wrong.');
  }
}
```

---

## 5. Pagination shape

Endpoints that return lists use this query + response pattern:

**Request:**
```
GET /api/v1/courses?page=1&pageSize=20&q=search&sortBy=createdAt&sortDir=desc
```

**Response:**
```json
{
  "items": [...],
  "total": 247,
  "page": 1,
  "pageSize": 20
}
```

Standard params:
- `page` — 1-indexed page number
- `pageSize` — items per page (max 100)
- `q` — search query (optional)
- `sortBy` — field name to sort by (endpoint-specific)
- `sortDir` — `asc` or `desc`
- Additional filters are endpoint-specific (e.g., `status=active`, `categoryId=...`)

---

## 6. Tenant context — automatic

You **don't need to send tenant info in headers or query params**. The backend resolves the tenant from the request's `Host` header (the subdomain).

✅ This works:
```typescript
fetch('/api/v1/courses', { credentials: 'include' })
// Host: acme.elevityhub.com → backend knows it's tenant 'acme'
```

❌ Don't do this:
```typescript
fetch('/api/v1/courses', {
  headers: { 'X-Tenant': 'acme' }  // ignored by backend; subdomain is the source of truth
})
```

---

## 7. Workspace picker — specific contract

The most complex auth flow. Worth a closer look.

### 7.1 Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/v1/auth/central-login` | Submit email + password from central login page |
| `POST` | `/api/v1/auth/workspace-picker` | After multi-tenant picker, user selects one |
| `POST` | `/api/v1/auth/exchange` | Tenant-side: convert exchange token → cookie |

### 7.2 Sequence

```
User at:           https://elevityhub.com/login
1. POST /api/v1/auth/central-login   (origin: elevityhub.com)
   { email, password }
   →  { tenants: [...], exchangeToken? | pickerToken }

   If single tenant: response has exchangeToken
   If multiple:      response has pickerToken (one-time, 5-min TTL)

User now at:       https://elevityhub.com/workspace-picker (if multi)
2. (Multi tenant case) User clicks workspace
   POST /api/v1/auth/workspace-picker   (origin: elevityhub.com)
   { pickerToken, tenantId }
   →  { exchangeToken, subdomain }

Frontend redirects: https://acme.elevityhub.com/admin/auth/callback?exchange=<token>

User now at:       https://acme.elevityhub.com/auth/callback
3. POST /api/v1/auth/exchange   (origin: acme.elevityhub.com)
   { exchangeToken }
   →  Cookie set on acme.elevityhub.com
      { user, redirectTo: '/' }

Frontend navigates: https://acme.elevityhub.com/
   Cookie now sent automatically on every subsequent request.
```

### 7.3 Why this dance?

Cookies can only be set by the origin that serves them. To get a cookie scoped to `acme.elevityhub.com`, the frontend has to make a request TO `acme.elevityhub.com`. The exchange token is the bridge — short-lived (30 seconds), one-time use, prevents the cookie from being set without explicit user intent.

### 7.4 Token TTLs

| Token | TTL | Single use? |
|-------|-----|-------------|
| `pickerToken` | 5 minutes | Yes |
| `exchangeToken` | 30 seconds | Yes |
| `elevity_auth` cookie (access) | 1 hour | No (refreshed) |
| Refresh token cookie | 90 days | No (rotates on use) |

---

## 8. Subdomain detection — what to know

Your `TenantContextService` reads the subdomain at app start. Logic:

```typescript
const host = window.location.hostname;
// Production:  'acme.elevityhub.com'
// Local dev:   'acme.localtest.me'
// Central:     'elevityhub.com' or 'localtest.me'

const parts = host.split('.');
// 'acme.elevityhub.com' → ['acme', 'elevityhub', 'com']
// 'elevityhub.com' → ['elevityhub', 'com']
// 'localtest.me' → ['localtest', 'me']

const isCentral = parts.length < 3 || parts[0] === 'www';
const subdomain = isCentral ? null : parts[0];
```

**Special subdomains:**

| Subdomain | Meaning |
|-----------|---------|
| `acme`, `globex`, etc. | Regular tenant |
| `try-aurelis-37` | Sandbox tenant (Phase 1.5) |
| `demo` | Demo tenant (Phase 1.5) |
| `www` | Not a tenant — central |
| `api`, `admin` | Reserved — not tenants |

In Phase 1, only regular paid tenants and (manual) enterprise tenants are real. Sandbox + demo subdomains exist but no signup flow yet.

---

## 9. CORS — when you actually hit it

CORS only matters when your Angular app at origin A calls the API at origin B. Most cases this doesn't happen (same-origin).

Cases where CORS applies:

| Frontend origin | API origin | CORS? |
|-----------------|-----------|-------|
| `acme.elevityhub.com` | `acme.elevityhub.com` | No (same origin) |
| `elevityhub.com` | `elevityhub.com` | No (same origin) |
| `acme.elevityhub.com` | `elevityhub.com` | Yes (cross-subdomain) |
| `elevityhub.com` | `acme.elevityhub.com` | Yes (cross-subdomain) |

Backend's CORS config:
- `Origin: *.elevityhub.com` and `*.localtest.me` → allowed
- `Access-Control-Allow-Credentials: true`
- Frontend must send `credentials: 'include'` on cross-origin calls

If you see CORS errors in the browser console: (1) check you're sending `withCredentials: true` / `credentials: 'include'`, (2) check the origin matches one of the allowed patterns, (3) ping the main developer if it still fails.

---

## 10. OpenAPI client generation

The backend exposes its OpenAPI spec at `/api/docs-json` (dev) or as a build artifact `openapi.json` (CI).

### 10.1 Once the backend has endpoints (Day 4+):

```bash
# In elevity-hub-learner repo
npm run openapi:generate
```

This script (defined in `package.json`) calls:
```bash
openapi --input ../elevity-hub-api/openapi.json --output ./src/app/api-client --client axios --useOptions
```

Generated files land in `src/app/api-client/`. Don't edit them — they're regenerated every time the API changes.

### 10.2 Using the generated client

```typescript
import { Configuration, AuthApi, CoursesApi } from '../api-client';

const config = new Configuration({
  basePath: window.location.origin,
  baseOptions: { withCredentials: true },
});

const authApi = new AuthApi(config);
const coursesApi = new CoursesApi(config);

// Fully typed
const me = await authApi.getMe();
const courses = await coursesApi.listCourses({ page: 1, pageSize: 20 });
```

### 10.3 What happens when backend changes the API

The main dev rebuilds → publishes new `openapi.json` → tells Vivek → Vivek tells you (see `TEAM-COORDINATION.md`).

You pull the latest backend repo, run `npm run openapi:generate`, TypeScript compiler shows you what changed.

### 10.4 Until OpenAPI is ready (Phase 0)

Use the `MockApiService` with static fixtures. Build the screens, wire to mocks. Once the real client lands, swap the implementations behind the same interface.

---

## 11. Common API patterns by screen

A few examples to set expectations. Full endpoint contracts arrive with module specs.

### Admin login screen
- `POST /api/v1/auth/login` → sets cookie, returns user with roles
- After success, verify `user.roles` includes `tenant_admin` (or super_admin); if not, log out and show "This account isn't an admin"
- Navigate to `/` (admin dashboard) on success

### Admin dashboard
- `GET /api/v1/me` → current user + tenant info
- `GET /api/v1/tenant/stats` → tenant-level metrics (user count, course count, enrolment activity)
- (Module 4+ adds more specific data calls)

### User list screen (Module 4)
- `GET /api/v1/users?page=1&pageSize=50&q=search&role=instructor&departmentId=...`
- Returns paginated user list with role, status, last active
- Filter UI: role multi-select, status, department, search

### User detail / edit (Module 4)
- `GET /api/v1/users/{userId}` → full user record
- `PATCH /api/v1/users/{userId}` → partial update
- `POST /api/v1/users/{userId}/lock` → force-lock account (Module 1 backend; admin UI in Module 3)
- `GET /api/v1/users/{userId}/sessions` → active sessions (Module 1 backend; admin UI in Module 3)

### Course builder (Module 5+)
- `POST /api/v1/courses` → create draft course
- `GET /api/v1/courses/{id}` → course tree (modules + lessons)
- `POST /api/v1/courses/{id}/modules` → add a module
- `POST /api/v1/modules/{moduleId}/lessons` → add a lesson
- `PATCH /api/v1/lessons/{lessonId}` → update lesson metadata (drip config, etc.)

### Tenant settings (Module 3)
- `GET /api/v1/tenant/settings`
- `PATCH /api/v1/tenant/settings`
- `POST /api/v1/tenant/branding/logo` → upload tenant logo (multipart)

These shapes will be locked in each module's spec. Don't depend on exact paths from this doc — refer to the module spec when implementing.

---

## 12. Quick reference card

```
✓ All calls send credentials (cookie OR future Authorization header)
✓ All URLs use window.location.origin + '/api/v1' for same-origin
✓ Errors come as { statusCode, code, message, details?, requestId }
✓ Pagination: ?page=1&pageSize=20, response { items, total, page, pageSize }
✓ Auth is automatic — backend resolves tenant from subdomain
✓ 401 anywhere → ErrorInterceptor redirects to /login
✓ OpenAPI client is the typed surface; generated from backend spec
✓ Module specs override this doc for endpoint specifics
```

---

*Questions about specific endpoints, error codes, or flows → ask in daily sync. The module specs will contain precise contracts; this doc is the overview.*

## 13. Admin-specific: role verification after login

After every successful login, verify the user has an appropriate admin role:

```typescript
const response = await this.api.auth.login({ email, password });
if (!response.user.roles.includes('tenant_admin') &&
    !response.user.roles.includes('super_admin')) {
  // User authenticated but isn't an admin — log them out
  await this.api.auth.logout();
  this.toast.error('This account does not have admin access. Please use the learner login.');
  return;
}
// All good — navigate to dashboard
this.router.navigate(['/']);
```

The backend doesn't reject non-admin logins to the admin URL — that's the frontend's responsibility. (The backend returns the same user record regardless of which URL they hit.) This pattern keeps the backend simple and lets the admin UI display a clear error.

---

*Questions about specific endpoints, error codes, or flows → ask in daily sync. The module specs will contain precise contracts; this doc is the overview.*
