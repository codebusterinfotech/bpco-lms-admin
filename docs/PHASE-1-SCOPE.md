# Phase 1 Scope (Locked)

**Goal:** Launch with one paying customer using the live system in ~6 weeks.

**Architectural promise:** The database schema is the FULL v2 schema (63 tables, no cuts). What's deferred is *code*, not *schema*. Phase 1.5 items integrate cleanly because the data layer already supports them.

---

## ✅ Phase 1 — IN SCOPE

### Foundation
- Multi-tenancy (schema-per-tenant + `public.user_directory` for cross-tenant lookup)
- Tenant subdomain routing (`acme.elevityhub.com`)
- Workspace picker + central login (`elevityhub.com/login`)
- JWT auth with 3-cap session enforcement
- Password login + Google Sign-In (web)
- Account locking, suspicious login detection
- _PRD: §5, §6, §7, §29_

### Org Structure
- Departments (CRUD)
- Cohorts (CRUD, archive)
- User management (single-record CRUD, invite flow, role assignment)
- Tenant Admin, Instructor, Learner roles
- _PRD: §10 (excluding manager role)_

### Tenant Admin Panel
- Branding (logo, primary color)
- Tenant settings (timezone, GST info, registered name)
- Notification toggles (per-event in-app on/off)
- Onboarding checklist
- _PRD: §24, §3 (excluding billing UI)_

### Course Engine — FULL
- Course CRUD with lifecycle (draft/published/archived)
- Modules + lessons
- **All 8 lesson content types:** video, PDF, audio, text, quiz, image gallery, YouTube, external link
- **All 5 drip modes:** free, sequential lesson, sequential module, scheduled, scheduled+sequential
- Schedule granularity (course/module/lesson) × date mode (relative-enrolment / relative-start / absolute)
- Course duplication
- Multi-collaborator edit access
- Course categories
- Course validity period + re-enrolment policies (auto_renew / notify_only / none)
- Per-course due date default
- _PRD: §11, §12, §15_

### Quiz Engine — FULL
- Per-quiz question pool (3 question types: single_choice, multiple_choice, true_false)
- Configurable pass mark, attempt cap, cooldown, time limit
- Question + option randomization
- Partial credit for multiple_choice
- Per-question explanations
- Course-level final quiz + module-level + lesson-level quizzes
- _PRD: §13_

### Enrolment
- Individual + department + cohort + self-enrolment
- Source snapshot (frozen at enrolment time)
- Duplicate enrolment audit log
- Validity-based expiry
- Re-enrolment with optional progress preservation
- _PRD: §14_

### Progress & Compliance
- Lesson progress (per-type tracking — video watch %, PDF pages, etc.)
- Module + course progress rollup
- Course completion rules (required lessons, required quizzes)
- Due date tracking + overdue flagging
- Reminder schedule (7-day, 2-day, due-today, overdue)
- _PRD: §16, §17_

### Content Storage
- DO Spaces (S3-compatible) for files
- Bunny.net Stream for video
- Signed URLs / tokens (no direct CDN URLs)
- TUS resumable uploads
- Per-tenant path isolation
- _PRD: §28_

### In-app Notifications
- 29 event types fire in-app
- Per-tenant event toggle + per-user opt-out
- Read tracking, mark unread, archive
- 90-day auto-archive
- _PRD: §23 (in-app channel only)_

### Audit Logs (backend writes)
- Append-only via DB role permissions
- All mutating operations logged
- _PRD: §31 (writes only; admin viewing UI deferred)_

### Search
- Basic ILIKE pattern matching across users, courses, cohorts, departments
- (Will upgrade to Postgres FTS in Phase 1.5 — vectors + triggers already in schema)
- _PRD: §30 (simplified)_

### Infrastructure
- DigitalOcean (Bangalore region)
- Nginx with wildcard `*.elevityhub.com`
- Let's Encrypt wildcard SSL (DNS-01)
- Manual tenant provisioning by Vivek for first customer

---

## ⏸ Phase 1 — DEFERRED to Phase 1.5

These items WILL ship eventually. Schema, events, and integration points are already in place in Phase 1.

| Item | PRD ref | Why deferred | What's already in place |
|------|---------|--------------|------------------------|
| Mobile app (Capacitor + Play Store + App Store) | §27 | Store submission cycles add 5–15 calendar days | Backend accepts JWT via Authorization header (not just cookies). `sessions.client_platform` column populated. |
| Sandbox tenants (24h trial) | §8.2, §8.3 | Self-serve signup flow is complex | `tenants.kind` accepts `'sandbox'`. `expires_at`, `deletes_at` columns exist. `public.sandbox_signups` table exists. |
| Demo tenant (`demo.elevityhub.com`) | §8.1 | Marketing-side feature, not launch-critical | `tenants.kind` accepts `'demo'`. `users.expires_at` column exists. |
| Certificates (PDF generation + verification) | §18 | Heavy module on its own | `courses.certificate_trigger` column. `certificates` and `certificate_registry` tables. `course_completed` event fires in Phase 1. |
| Paid courses (learner checkout via Razorpay) | §19, §25.7 | Razorpay learner flow + tax + receipts | `courses.access_type` includes `'paid'`. `course_transactions` table. Razorpay webhook stub. |
| Manager role + team dashboards | §7.3 (manager parts), §20 | UI-heavy, not blocking first sale | `user_roles.role` accepts `'manager'`. `users.manager_id` self-FK. |
| Razorpay subscriptions (self-serve billing) | §25 | First customer pays via bank transfer + manual invoice | `tenant_subscriptions`, `invoices`, `invoice_payments` tables. Razorpay webhook controller logs payloads. |
| Audit log admin UI | §31 (viewing) | Backend writes work without UI | `audit_logs` table is being written from day 1. |
| Email notifications via Resend | §23.6, §23.7 | In-app covers launch; email needs template polish + deliverability setup | `email_logs` table. `tenant_notification_settings.email_enabled` defaults to false. NotificationService has stub email path. |
| Reports & analytics | §13 | List views in admin suffice for launch | `report_*` tables exist as caches. Background job framework ready. |
| Postgres FTS (full-text search) | §30 | ILIKE suffices for launch with low data volume | `search_vector` columns + GIN indexes + triggers all run on every write. Query layer uses ILIKE; swap to `to_prefix_tsquery()` later. |
| Bulk operations + CSV import | §4 (bulk parts) | Single-record ops cover launch | `csv_imports` table exists, empty. |

---

## How to keep Phase 1.5 integration safe

These are the rules that prevent Phase 1 code from making Phase 1.5 work harder.

1. **Never strip schema.** If a column, table, or check-constraint value isn't used yet, leave it. Migrating tenant schemas later is expensive.

2. **Always fire events, even if no email goes out.** Phase 1 notification service writes the in-app record. The email-send branch is a stub that logs and returns. Phase 1.5 fills the stub; no event re-firing needed.

3. **All mutations write to `audit_logs`.** Even though there's no admin UI in Phase 1. The data is built up so Phase 1.5's UI has history to display.

4. **Backend accepts auth via both cookie and `Authorization` header from day 1.** Web uses cookies, Phase 1.5 mobile will use the header. Don't tie auth to cookies only.

5. **`StorageService.buildStorageKey()` is the only key construction path.** All tenant paths flow through it. When Phase 1.5 adds certificate PDFs or export archives, they use the same helper.

6. **Multi-role per user from day 1.** Even though manager role is deferred, the `user_roles` join table is used. A user with `['tenant_admin', 'learner']` works. Phase 1.5 just adds `'manager'` rows for the right users.

7. **`tenants.kind` is checked in code, not assumed.** Phase 1 only creates `'paid'` and `'enterprise'` tenants. But every tenant-aware code path branches on `kind` instead of assuming `'paid'`. Phase 1.5 adds `'sandbox'` and `'demo'` handling without touching existing branches.

8. **Course `access_type` checked, not assumed.** Even though Phase 1 only has `'free'` and `'admin_assigned'` courses, code checks the field. Adding `'paid'` later is one new branch.

9. **Storage keys, IDs, and timestamps are URL-safe and time-zone-aware.** No assumptions about "all users are in IST". Tenant timezone respected from day 1.

10. **Schema-per-tenant migration pattern is in place from day 1.** Even if Phase 1 doesn't add new tenant tables, the migration runner that can iterate all tenants must work. Phase 1.5 will rely on it.

---

*This file is the single source of truth for "what's in" vs "what's out" of Phase 1. If a question comes up about whether to build something, check here first. If it's not listed under "IN SCOPE", it's deferred.*
