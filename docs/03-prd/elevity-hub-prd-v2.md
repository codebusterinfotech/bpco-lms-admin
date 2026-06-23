# Elevity Hub — Product Requirements Document

**Phase 1 Scope — Multi-tenant SaaS for Mid-Size Indian Companies**

Prepared by **Code Buster**, Ahmedabad, Gujarat
Version 2.0 — June 2026

# Table of Contents

| **01** | Document Purpose and Scope |
| --- | --- |
| **02** | What is New in Version 2.0 |
| **03** | Product Vision |
| **04** | Target Market and Personas |
| **05** | Product Architecture Overview |
| **06** | Identity, Authentication and Login Surfaces |
| **07** | User Roles and Permissions |
| **08** | Demo Workspace and Self-Try Sandbox |
| **09** | Tenant Onboarding and Provisioning |
| **10** | Organisation Structure |
| **11** | Course Management (Core) |
| **12** | Lesson Content Types |
| **13** | Quiz and Assessment Engine |
| **14** | Enrolment and Access Rules |
| **15** | Drip and Unlock Rules |
| **16** | Completion Logic |
| **17** | Compliance, Due Dates and Reminders |
| **18** | Certificate Engine |
| **19** | Learner Experience |
| **20** | Manager Experience |
| **21** | Instructor and Tenant Admin Authoring |
| **22** | Reports and Analytics |
| **23** | Notifications System |
| **24** | Branding and Customisation |
| **25** | Billing and Subscription |
| **26** | Plan Configuration and Storage Quotas |
| **27** | Mobile App and PWA |
| **28** | Content Storage and Video Infrastructure |
| **29** | Session Management and Security |
| **30** | Search and Discovery |
| **31** | Activity Logs and Audit |
| **32** | Non-Functional Requirements |
| **33** | Out of Scope for Phase 1 |
| **34** | Standalone Clone Considerations |
| **35** | Phase 2 Candidates |
| **36** | Glossary |

# 01. Document Purpose and Scope
This document is version 2.0 of the Product Requirements Document for Elevity Hub. It supersedes version 1.0 entirely and is the single source of truth for what the product is, who it is built for, what it does, and where its boundaries lie for the first commercial release.

Elevity Hub is a multi-tenant corporate Learning Management System built by Code Buster, a Gujarat-based product company. Version 2.0 reflects a meaningful tightening of scope and a number of architectural decisions taken after version 1.0 was reviewed.

## 1.1 What this document covers

- The product vision and the buyer it serves

- The user roles supported and what each role can do

- The core course, module, lesson and quiz model that powers all learning

- Enrolment, drip, completion, compliance and certification rules

- Demo workspace, self-try sandbox and the paid onboarding flow

- Notification behaviour, branding, billing, mobile and PWA experience

- Content storage, video infrastructure and quota enforcement

- Session management and security expectations

- Non-functional expectations for the Phase 1 release

## 1.2 What this document does not cover
Database schema, API contracts, screen-by-screen UI specifications and infrastructure topology are intentionally excluded from this PRD. These are downstream artefacts that will be produced in separate documents once the PRD is signed off. Detailed visual design is produced as a parallel workstream for admin and learner surfaces.

## 1.3 Audience
The intended readers are the founder, the development team of two to three engineers, future hires, prospective enterprise buyers who request product depth before purchase, and any agency or contractor engaged for design or content work.

## 1.4 Versioning
This document is versioned independently from the product. Any future change to scope, behaviour or feature definition is recorded as a new version of this PRD, not as an inline edit, so historical decisions stay traceable. Version history is maintained as a changelog appendix.

# 02. What is New in Version 2.0
This section summarises the meaningful changes from version 1.0. The detail behind each change is in the relevant section that follows.

## 2.1 Identity and authentication

- Phone-based identity dropped from Phase 1; email-only login for all tenants

- Workspace picker added for users whose email exists in multiple tenants

- Credentials are per-tenant, not shared across tenants for the same email

- Google Sign-In added as an alternative login method, tenant-toggleable

- Central login at elevityhub.com/login complements tenant subdomain login

## 2.2 Roles and permissions

- Tenant Admin has full authoring rights without needing a separate Instructor role

- Manager-driven enrolment is tenant-configurable, default enabled

- Instructor enrolment request workflow removed entirely

- All admin actions are logged with who, what and when for audit

## 2.3 Lesson and content

- Two new lesson content types added: YouTube link and external link, total eight types

- No content downloads anywhere in Phase 1, including PDF

- PDF opens inside the mobile app, not handed off to native viewers

- Storage tracking at lesson, course and tenant level with plan-driven quotas

- Bandwidth measured silently, not exposed or capped in Phase 1

## 2.4 Quiz engine

- Quiz question types reduced to three: single choice, multiple choice, true or false

- Short text and question pool selection deferred to Phase 2

## 2.5 Drip and unlock

- Drip modes expanded to five, including a combined Scheduled and Sequential mode

- Two-axis scheduling model: granularity (course, module, lesson) and date mode (relative, absolute)

## 2.6 Notifications

- Email scope reduced to four event types: invite, password reset, storage warnings, billing

- Everything else delivered in-app only

- Full 26-event notification catalogue with tenant-level toggles per event and per channel

- Read and unread tracking with mark-unread support

## 2.7 Onboarding

- Fourteen-day free trial replaced with two distinct exploration paths

- Fixed learner demo at demo.elevityhub.com, public access, no signup

- Twenty-four hour admin sandbox with disposable readable subdomain, unlimited re-tries

- Paid signup is a direct purchase flow, no separate marketing account

## 2.8 Billing

- Plan attributes (user cap, storage limit, price) stored as central configuration, changeable platform-wide

- Super Admin can override billing on any tenant with optional expiry

- Subscription and invoice access is inside the tenant subdomain only

## 2.9 Sessions

- Hard cap of three concurrent sessions per user, oldest evicted on a fourth login

- Session eviction notification delivered in-app to the affected user

## 2.10 Mobile and PWA

- Mobile app is Angular wrapped with Capacitor, sharing code with learner web app

- Learner web app is also PWA-installable with dynamic per-tenant manifest

# 03. Product Vision
## 3.1 The problem
Mid-size Indian companies between twenty and five hundred employees have a structural training gap. They have outgrown ad-hoc training over email and recorded video calls, but they are too small to justify the price tag of legacy enterprise platforms. The result is that training in these companies runs on a patchwork of unlisted video links, shared drives, WhatsApp groups and informal tracking spreadsheets.

This is especially acute in two verticals where regulated, repeatable training matters: IT services companies onboarding new joiners onto delivery practices, and pharmaceutical companies running periodic SOP and compliance refreshers. In both cases, the absence of a structured platform creates real business risk.

## 3.2 The product
Elevity Hub is a multi-tenant corporate LMS built specifically for this segment. It packages course authoring, learner enrolment, progress tracking, certification and compliance reporting into a single platform that a tenant admin can set up in a day and a learner can use on day one.

The product runs as a SaaS on subdomains under elevityhub.com, with each corporate tenant getting an isolated workspace. Learners access courses through a web interface that is also installable as a Progressive Web App, and through a native mobile app on Android and iOS. Administrators, instructors and managers work primarily on the web.

## 3.3 The dual-purpose product strategy

| **Why the core engine matters more than the surface** Elevity Hub is being built with a second use case in mind from day one. The same core platform must serve as the foundation for a standalone paid-course product, where individual creators or training businesses sell courses to end customers. The corporate features sit on top, but the heart of the product, courses, lessons, quizzes, content delivery, progress tracking and certificates, must be strong enough to power both. |
| --- |

Every design and implementation decision on the core learning engine is evaluated against two questions. Does it serve the corporate tenant who is enrolling employees into mandatory training? And does it stay clean enough to power a future product where the same engine sells a paid course to an individual learner? When these pull in different directions, the corporate use case wins for Phase 1, but the design must not foreclose the standalone path.

## 3.4 Phase 1 vision statement
By the end of Phase 1, a corporate L and D manager in an Ahmedabad-based IT services company with two hundred employees should be able to sign up at **elevityhub.com**, get her tenant provisioned within minutes, invite her team, group them by department, build a structured onboarding course with videos and quizzes, enrol the relevant departments, set a due date, and watch a clean dashboard light up as learners complete the course. The certificate is available to the learner inside the app for download. The compliance report is one click away. None of this requires a sales call or a setup consultant.

## 3.5 Success criteria

- A new tenant can self-provision and run their first course within twenty-four hours of signup, without contacting support

- A learner can complete a course end-to-end on the mobile app or PWA, including video, quiz and certificate

- A tenant admin can produce a department-level completion report in under thirty seconds

- A course built once can be reused across multiple cohorts and departments with no duplication

- Razorpay-powered self-serve billing collects monthly subscription payments without manual intervention

# 04. Target Market and Personas
## 4.1 Ideal Customer Profile
The ideal customer for Phase 1 is a privately held Indian company employing between fifty and three hundred people, with a recognisable L and D function or HR-led training mandate. The company has at least one regulatory or repeatable training need that drives the purchase decision.

| **Attribute** | **Profile for Phase 1** |
| --- | --- |
| **Company size** | 50 to 300 employees, strongest fit at 100 to 200 |
| **Geography** | Ahmedabad first, then Pune, Bangalore and Hyderabad in priority order |
| **Verticals** | IT services and pharmaceutical companies as the two anchor verticals |
| **Buyer** | Head of L and D, HR Manager, or in smaller firms the COO or founder |
| **Budget** | Rs 5,000 to Rs 25,000 per month on a training platform |
| **Technical maturity** | Uses Google Workspace or Microsoft 365, has a basic HRMS, no existing LMS |
| **Trigger event** | Headcount growth, a failed audit, a new compliance requirement, or a training mandate from leadership |

## 4.2 Personas
### Priya, Head of L and D (Buyer)
Priya runs L and D for a 180-person IT services firm. She has a budget, a mandate to formalise onboarding, and three other functions on her plate. She does not want to evaluate ten platforms. She wants something credible with clear pricing that can be tested over a weekend, no sales call required. She measures her own success by new joiner ramp time, compliance closure rate, and how little she has to chase people on WhatsApp.

### Rohan, HR Operations Lead (Tenant Admin)
Rohan is the operational owner inside the tenant. He receives the platform on Priya's behalf and is responsible for setting it up, inviting users, building or uploading courses, and running reports. His benchmark for ease is Zoho People and Greytip. His worst day is when leadership asks for last quarter's completion data and he has to stitch it together by hand.

### Anita, Engineering Manager (Manager)
Anita manages a team of twelve developers. She uses Elevity Hub maybe twice a week to check who has completed what, and who is overdue. She does not want to learn the full admin panel. She wants a simple dashboard for her team.

### Vikram, Senior Architect (Instructor)
Vikram is a subject matter expert asked to build a course on deployment practices. He is not a content creator by trade. He needs to record a screen, type explanations and add a few questions, in about four hours of work. The course builder must not become his second job.

### Sneha, Junior Developer (Learner)
Sneha joined three weeks ago. She has been enrolled in three mandatory courses. She does most of her learning on her phone during the commute in twenty-minute windows. The mobile experience must work for her or the product fails.

# 05. Product Architecture Overview
This section gives a non-technical overview of how Elevity Hub is structured. Detailed technical architecture sits in a separate document.

## 5.1 Multi-tenancy model
Elevity Hub is multi-tenant. Each corporate customer is a tenant with an isolated workspace, its own subdomain, its own users, its own courses, its own data and its own branding. Tenants cannot see each other's data. The platform itself runs as a single application, but data isolation is enforced at every layer.

Each tenant is addressed by a subdomain of the form acme.elevityhub.com. The subdomain is chosen at signup and cannot be changed afterwards in Phase 1. Custom domains are out of scope for Phase 1.

## 5.2 Application surfaces

| **Surface** | **Purpose** |
| --- | --- |
| **Marketing site** | Public site at elevityhub.com for product discovery, pricing, blog, central login and signup |
| **Demo workspace** | Public learner demo at demo.elevityhub.com, no login required |
| **Self-try sandbox** | Twenty-four hour admin sandbox with a disposable subdomain like try-aurelis-37.elevityhub.com |
| **Superadmin panel** | Internal panel used by Code Buster to provision tenants and monitor the platform |
| **Tenant admin panel** | Web interface used by tenant admins, instructors and managers |
| **Learner web app** | Web interface for learners, also PWA-installable per tenant |
| **Learner mobile app** | Single shared Elevity Hub native app on Android and iOS, learner only |

## 5.3 Technology approach (non-implementation summary)
Both the admin and learner web apps are Angular applications. The learner Angular app is also wrapped with Capacitor to produce the Android and iOS native apps published to the Play Store and App Store. Web, PWA and mobile share a single Angular codebase. A single NestJS API serves all surfaces. The detailed architecture, deployment topology and vendor choices are in the architecture document.

## 5.4 Core entities at a glance
The data model is anchored on a small set of core entities. The DB design document will expand each into a full schema.

- Tenant - the corporate customer workspace

- User - a person with one or more roles inside a tenant

- Department - an organisational grouping inside a tenant

- Cohort - a named set of users assembled by an admin for targeted enrolment

- Course - the top-level learning unit

- Module - a logical group of lessons inside a course

- Lesson - a single unit of content

- Quiz - an assessment that lives as a lesson type

- Enrolment - the link between a user and a course, carrying progress and due date

- Certificate - issued on satisfying course or quiz completion rules

- Session - an active authenticated session for a user, capped at three concurrent

- Notification - in-app or email message delivered to a user with read tracking

# 06. Identity, Authentication and Login Surfaces
Identity in Phase 1 is email-based. Every user inside a tenant is uniquely identified by an email address within that tenant. Phone-based identity is explicitly deferred to Phase 2.

## 6.1 Credentials model
Credentials are scoped per tenant. A user record at Acme and a user record at Beta Corp with the same email address are operationally two separate accounts, each with its own password, session history and profile. This isolation ensures that compromising credentials in one tenant cannot be used to access another.

This has practical implications. A user who is an employee of two organisations on Elevity Hub will set up a password for each. If they reuse the same password across both, the workspace picker on login (see below) will offer them both. If they use different passwords, only the tenant whose password matches will surface.

## 6.2 Login surfaces
There are three login surfaces in Phase 1, all functionally equivalent in terms of what they authenticate, differing only in the scope of the credential search.

### Tenant subdomain login
Located at acme.elevityhub.com/login. The default path for known users. The credential search is scoped to that tenant only. This is the login page that invite emails and password reset emails link to.

### Central login
Located at elevityhub.com/login. The fallback for users who do not remember their tenant subdomain or who belong to multiple tenants. The credential search runs across all tenants. If multiple tenants match the credential, the workspace picker appears.

### Mobile app login
The Capacitor mobile app login screen functions like the central login. The app does not know which tenant the user belongs to until after authentication. The credential search runs across all tenants, and the workspace picker appears if multiple match.

## 6.3 The workspace picker
When a credential matches user records in more than one tenant, the user is shown a workspace picker after authentication. The picker lists each matching tenant by name and logo. The user selects one to enter. The session is then scoped to that single tenant.

If only one tenant matches, the picker is skipped and the user lands directly inside that tenant. If no tenant matches, the user sees the standard invalid credentials message.

## 6.4 Failed login behaviour on tenant subdomain login
When a user attempts to log in at acme.elevityhub.com/login with credentials that match only a different tenant (e.g., Beta), they see the same invalid credentials message they would see for a wrong password. The platform never reveals from a tenant subdomain that an email exists in another tenant. Users who need cross-tenant access use the central login at elevityhub.com/login.

## 6.5 Wrong subdomain handling
If a user navigates to a subdomain that does not exist (e.g., acmecorp.elevityhub.com when the real one is acme.elevityhub.com), they see a friendly not-found page with a link to the central login. They are not asked to guess the right subdomain.

## 6.6 Switch Organization
A user inside Tenant A who needs to access Tenant B uses the Switch Organization action from their profile menu. This logs them out of Tenant A and redirects to the central login. They re-authenticate, the workspace picker reappears, and they enter Tenant B.

## 6.7 Logout
Logout from any tenant subdomain returns the user to the central login page at elevityhub.com/login. From there they can log in again to any tenant they have access to.

## 6.8 Google Sign-In
Google Sign-In is supported as an alternative login method on all three login surfaces. Each tenant can enable or disable Google Sign-In for its users, alongside or instead of password login. The default tenant setting is both methods enabled.

### Google Sign-In behaviour

- Google email must exactly match the user's email on the tenant user record

- Google Sign-In is an authentication path only and does not auto-provision new users; users must be invited explicitly by the tenant admin

- If a user's Google email does not match any user record on the tenant being attempted, the login is rejected with a clear message

- After successful Google authentication, the workspace picker still applies if the email exists in multiple tenants

- On the Capacitor mobile app, Google Sign-In is implemented via the Capacitor Google Auth plugin

### Tenant authentication mode setting
Each tenant configures its allowed authentication methods. At least one must be enabled. The choices are:

- Password only

- Google only

- Both password and Google (default)

## 6.9 Password reset
Password reset is initiated from the login page by entering the email and clicking Forgot Password. A reset link is emailed to the user. The reset link is scoped to the specific tenant user record, so a user who forgets their password in one tenant resets only that tenant's password. The reset link expires after thirty minutes.

## 6.10 Super Admin access
The Super Admin role used by Code Buster has its own dedicated login at a separate internal URL not shared with customers. It is not accessible through the central login or any tenant subdomain. Super Admin authentication uses strong password policy with optional IP allowlisting. Multi-factor authentication for Super Admin is a Phase 2 item.

# 07. User Roles and Permissions
Phase 1 supports five distinct roles. Roles are assigned by the tenant admin, except for the Super Admin role which sits outside the tenant boundary.

## 7.1 Role definitions
### Super Admin
The Elevity Hub platform owner. This role exists only at the platform level, not inside any tenant. The Super Admin can create tenants, provision subscriptions, suspend tenants, apply billing or storage overrides, view platform-wide usage metrics and issue refunds or credits. The Super Admin does not see learner-level data inside any tenant. This role belongs to Code Buster.

### Tenant Admin
The full owner of a tenant workspace. Created automatically when a tenant signs up, the Tenant Admin has every right inside the tenant: full course authoring, full user management, all reports, billing, branding and settings. A tenant can have multiple Tenant Admins. The first Tenant Admin cannot be removed until another is promoted.

### Manager
A user who manages a group of learners. Managers can view progress and reports for their direct reports, receive notifications about overdue learners on their team, and (if the tenant has enabled it) enrol their reportees into existing courses. Managers cannot create or modify courses, manage users, or change tenant settings.

### Instructor
A user designated to build and manage courses. Instructors can create courses, add modules and lessons, build quizzes, upload content, and publish their own courses. They can see progress data only for courses they own. The Instructor role is optional; a Tenant Admin can author courses directly without needing an Instructor role assigned.

### Learner
The default role for any user added to a tenant. Learners see only their enrolled courses, their own progress and their own certificates. They cannot see other learners' data or any admin surfaces.

## 7.2 Permission matrix
The table below captures the canonical permission set. Permission categories not listed default to no access for all non-admin roles.

| **Capability** | **Super** | **Tenant Admin** | **Manager** | **Instructor** | **Learner** |
| --- | --- | --- | --- | --- | --- |
| **Create or suspend tenants** | Yes | No | No | No | No |
| **Override billing or storage on a tenant** | Yes | No | No | No | No |
| **Manage tenant settings and branding** | No | Yes | No | No | No |
| **Configure authentication methods (password, Google)** | No | Yes | No | No | No |
| **Invite, deactivate or remove users** | No | Yes | No | No | No |
| **Create departments and cohorts** | No | Yes | No | No | No |
| **Assign roles to users** | No | Yes | No | No | No |
| **Create and publish any course** | No | Yes | No | No | No |
| **Create and publish own courses** | No | Yes | No | Yes | No |
| **Edit any course in the tenant** | No | Yes | No | No | No |
| **Edit own courses only** | No | Yes | No | Yes | No |
| **Enrol any user into any course** | No | Yes | No | No | No |
| **Enrol direct reports (if tenant enabled)** | No | Yes | Yes | No | No |
| **View tenant-wide reports** | No | Yes | No | No | No |
| **View team reports** | No | Yes | Yes | Own courses | No |
| **Consume enrolled courses** | No | Yes | Yes | Yes | Yes |
| **View own certificates** | No | Yes | Yes | Yes | Yes |
| **Manage billing and subscription** | No | Yes | No | No | No |
| **View activity logs (tenant scope)** | No | Yes | No | No | No |

## 7.3 Role layering
A single user can hold more than one role. A Tenant Admin is also implicitly a Learner and can consume courses. A Manager can also be an Instructor if assigned. The interface adapts to whichever role context the user is in. The effective permission is the union of all assigned roles. Users with multiple roles land on the highest-privilege surface by default, with a role switcher available in the UI.

## 7.4 Role changes
Role changes take effect immediately. Removing a role does not delete any data the user produced or interacted with. A Learner promoted to Instructor retains all their prior course progress. Every role assignment and removal is logged in the activity log.

# 08. Demo Workspace and Self-Try Sandbox
Phase 1 provides two distinct exploration paths for prospective buyers before they commit to a paid subscription. They serve different evaluation needs.

## 8.1 Demo workspace (learner experience)
The demo workspace at demo.elevityhub.com is a public, persistent demo of the learner experience. It is open to anyone with no signup required. Visitors enter their email on a short form, and a temporary demo learner is auto-created and auto-enrolled in a pre-built demo course.

### How it works

- Visitor lands on demo.elevityhub.com

- Enters their email address (no verification, no password)

- Backend creates a demo learner inside the dedicated demo tenant, auto-enrols them in the demo course

- Visitor is logged in and lands on the learner home view

- They consume the demo course end-to-end on web or mobile browser, including video, PDF, audio, quiz and image gallery lessons

- On completion they earn a watermarked demo certificate

### Demo workspace constraints

- The demo tenant is flagged is_demo and is segregated from real tenant metrics in the Super Admin panel

- Demo learners are real user records with real progress, but expire and are deleted within twenty-four hours of creation

- Quiz scoring and certificate generation are server-side, identical to a real tenant

- Certificates are watermarked DEMO and have a verification URL that resolves to a clear demo-certificate page

- No emails are ever sent from the demo workspace, even when the underlying system would normally trigger them

- Demo access is web only (browser on desktop and mobile) and PWA-installable; the Capacitor mobile app does not offer demo access in Phase 1

### Re-entry
A visitor entering the same email within twenty-four hours picks up where they left off. After expiry, the record is deleted and a fresh demo is created on next visit.

### Inside-sandbox demo handoff
A buyer inside the admin sandbox can click Try Learner App from the admin panel. This opens demo.elevityhub.com in a new tab with the buyer auto-logged-in as a demo learner using their already-known email. They evaluate the learner experience without re-entering credentials.

## 8.2 Self-try sandbox (admin experience)
The self-try sandbox lets a prospective buyer evaluate the admin and authoring experience for twenty-four hours, with full access to a constrained workspace. Sandboxes can be re-created any number of times by the same email; each is independent.

### How it works

- Buyer clicks Start Free Try on the marketing site

- Enters their email and verifies it

- Backend provisions a sandbox at a readable random subdomain like try-aurelis-37.elevityhub.com

- Pre-seeded with sample courses, sample users, sample data so the workspace is populated immediately

- Buyer is logged in as the Tenant Admin of the sandbox

- They explore for up to twenty-four hours, build sample courses, configure settings, see what real usage feels like

### Sandbox constraints

- No real user invites can be sent; the sandbox is single-occupant

- Pre-seeded sample data populates dashboards and reports

- Storage is capped lower than the Starter plan (typically 500 MB to 1 GB)

- No real Razorpay transactions; billing UI is visible but in test or sandbox mode

- No real emails are sent from sandboxes

- Certificates generated in a sandbox are watermarked SANDBOX

- Subdomain is disposable and recycled after expiry

### Sandbox lifetime and cleanup

- Active access: twenty-four hours from creation

- Grace period: twenty-four additional hours after active access ends, during which the sandbox is read-only

- Hard delete: forty-eight hours after creation, the sandbox and all its data are permanently removed

- Nightly cleanup job handles deletion of expired sandboxes and recycles their subdomains

### Re-tries
A buyer who needs more time can simply start a new sandbox after their previous one expires. Each new sandbox is independent with a fresh subdomain. No data carries over between sandboxes. There is no cooldown or limit on re-tries per email.

### Sandbox to paid signup
Nothing transfers from a sandbox to a paid tenant. When the buyer decides to subscribe, they go through the normal paid signup flow on the marketing site and choose their real production subdomain at that point.

## 8.3 Abuse prevention

- Email verification required for sandbox creation

- Rate limiting on demo and sandbox signup endpoints per IP per day

- Captcha on signup forms

- Super Admin alerts on unusual signup patterns

# 09. Tenant Onboarding and Provisioning
There are two paths to becoming a paying tenant. Self-serve is the default for Starter and Growth plans. Enterprise tenants are provisioned manually.

## 9.1 Self-serve paid signup
The signup flow is a single integrated checkout on the marketing site, not a separate marketing-site account followed by a purchase. The buyer becomes a Tenant Admin of a new tenant at the moment payment succeeds.

### Signup flow

- Buyer clicks Get Started on the marketing site pricing page

- On elevityhub.com/signup, enters their email and sets a password (this becomes the first Tenant Admin)

- Enters company name and chooses a subdomain (acme.elevityhub.com), the system reserves it for fifteen minutes

- Optionally enters GST number and other business details

- Selects plan (Starter or Growth)

- Completes Razorpay checkout for the first month's payment and stores the payment method or recurring instruction

- On payment success, the subdomain is fully created (DNS and routing provisioned), the tenant workspace is set up, and the buyer is redirected to acme.elevityhub.com logged in as the Tenant Admin

### Subdomain reservation

- A subdomain is reserved for fifteen minutes after the buyer selects it during signup

- If two buyers attempt to reserve the same subdomain simultaneously, the first to complete payment wins

- If payment is not completed within fifteen minutes, the reservation expires and the subdomain becomes available again

- The subdomain is fully created only after payment succeeds; before that it exists only as a fifteen-minute lock

## 9.2 Enterprise onboarding
Enterprise customers, defined as anything outside Starter and Growth plans or any tenant requiring custom terms, follow a manual path. The buyer fills a contact form on the marketing site indicating estimated user count, vertical and a preferred contact channel. The Super Admin reviews the request, agrees commercial terms offline, and provisions the tenant manually from the Super Admin panel.

Manual provisioning includes setting the subdomain, creating the first Tenant Admin account, configuring the user and storage caps, and sending an invitation email through Resend. The Tenant Admin completes the rest of the setup themselves from inside the workspace.

## 9.3 First-run experience
On first login to a fresh tenant, the Tenant Admin sees a guided onboarding checklist. The checklist is not blocking and can be dismissed at any time. It includes:

- Upload your company logo

- Set your brand colour

- Configure allowed authentication methods (password, Google, or both)

- Create your first department

- Invite your first batch of users

- Build or import your first course

- Enrol a department or cohort in the course

Each step links directly to the relevant section of the admin panel. Completion of each step is tracked silently and surfaces in the Super Admin panel as an activation funnel metric.

## 9.4 Tenant suspension and reactivation
A tenant may be suspended for non-payment after a grace period, or manually by the Super Admin. A suspended tenant is read-only for the Tenant Admin (so they can reactivate by paying) and fully inaccessible to all other roles. Data is preserved for ninety days after suspension. Hard deletion happens only on explicit request from the Tenant Admin or after ninety days of non-recovery, whichever comes first.

The Super Admin can override standard suspension behaviour with manual hold (full access, billing paused), billing override (custom price, terms or expiry), or grace period extension. See Section 25.6 for billing overrides.

# 10. Organisation Structure
The organisational structure inside a tenant is intentionally minimal in Phase 1. It exists to make enrolment targetting fast and reporting meaningful, not to replicate an HRMS.

## 10.1 The three enrolment targets
Every enrolment in Elevity Hub targets one of three units.

| **Target** | **When to use** |
| --- | --- |
| **Individual** | Enrolling one specific user, used for one-off assignments, makeup training or curated learning paths |
| **Department** | Enrolling every member of a department, used for mandatory training that applies to a function (e.g., all of QA, all of Sales) |
| **Cohort** | Enrolling a named, manually assembled group, used for new joiner batches, cross-functional groups, or any subset that does not match a department |

## 10.2 Departments
A department is a tenant-defined organisational unit. Common examples include Engineering, Sales, Operations, HR, QA, Pharma Regulatory. There is no enforced taxonomy and no nesting. A department in Phase 1 is a flat label.

Every user belongs to exactly one primary department. The Tenant Admin can move a user between departments at any time. When a user is moved, their historical enrolments and progress are preserved unchanged. New department-targeted enrolments after the move apply to the new department.

### Department attributes

- Name (required, unique within tenant)

- Short code (optional, used in reports)

- Description (optional)

- Department head (optional, must be an existing user)

## 10.3 Cohorts
A cohort is an ad-hoc group of users assembled for a specific enrolment purpose. Cohorts solve the enrolment cases that departments cannot, without forcing the admin to create artificial sub-departments.

### Cohort behaviour

- A cohort has a name and optional description

- Members are added or removed manually by the Tenant Admin

- A user can belong to any number of cohorts simultaneously

- Cohorts are reusable; the same cohort can be enrolled in multiple courses over time

- Removing a user from a cohort does not unenrol them from courses they were already enrolled in via that cohort

- Cohorts can be archived when no longer needed; archived cohorts remain for reporting history but cannot be used for new enrolments

## 10.4 User profile fields

| **Field** | **Required** | **Notes** |
| --- | --- | --- |
| **Full name** | Yes | Used everywhere in the UI and on certificates |
| **Email** | Yes | Unique within tenant, used for login |
| **Department** | Yes | One primary department per user |
| **Designation** | No | Free-text job title, used in reports and certificates |
| **Employee ID** | No | Tenant-defined, used for HRMS reconciliation |
| **Mobile number** | No | Optional profile field; not used for authentication or notifications in Phase 1 |
| **Joining date** | No | Useful for new-joiner reporting |
| **Manager** | No | Reference to another user, drives manager dashboard visibility |

## 10.5 Deactivated users and the plan cap
When a user is deactivated, they are immediately excluded from the tenant's plan user cap. The tenant is not penalised for retaining offboarded employee records. Activity logs, certificates and historical progress are preserved indefinitely for compliance and reporting.

# 11. Course Management (Core)

| **This is the heart of the product** The course, module and lesson model is the most important part of Elevity Hub. It is the engine that powers every learner interaction, every enrolment, every certificate and every report. It is also the part that will be reused verbatim in any future standalone clone. Every design choice in this section is made to serve both the corporate and the standalone use case without compromise. |
| --- |

## 11.1 Course hierarchy
Courses follow a three-level structure: Course, then Module, then Lesson. This gives enough structure for meaningful organisation without overwhelming the course builder. The hierarchy is enforced. A lesson cannot exist outside a module, and a module cannot exist outside a course.

### Course
A course is the top-level unit of learning. A learner is enrolled in a course, completes a course, and earns a certificate from a course. Every other entity in the learning model exists in service of the course.

### Module
A module is a logical grouping of lessons inside a course. Modules give the learner a sense of structure and progress. A typical course has between three and eight modules. Modules can be ordered and renamed at any time before publication.

### Lesson
A lesson is a single unit of content. It is what the learner consumes. A lesson can be a video, a PDF, an audio track, a text page, a quiz, an image gallery, a YouTube link or an external link. A lesson belongs to exactly one module.

### Future Section layer
A Section level between Module and Lesson is architecturally anticipated for a future phase, as a pure organisational grouping inside a module. Progress, drip and completion rules are scoped to modules and lessons only, never to sections. Phase 1 does not implement sections.

## 11.2 Course attributes

| **Attribute** | **Required** | **Description** |
| --- | --- | --- |
| **Title** | Yes | Up to 120 characters, shown to learners and on certificates |
| **Slug** | Auto | URL-friendly identifier, generated from the title, editable before publish |
| **Cover image** | No | Thumbnail shown in catalog and learner dashboard, recommended 16:9 |
| **Short description** | Yes | One-line summary up to 240 characters, used in catalog cards |
| **Full description** | No | Rich-text long description shown on the course detail page |
| **Category** | No | Tenant-defined tag for catalog filtering (e.g., Compliance, Technical, Soft Skills) |
| **Estimated duration** | No | Manual hours and minutes, set by instructor, shown to learners |
| **Drip rule** | Yes | One of five drip modes, see Section 15 |
| **Completion rule** | Yes | How the course is marked complete, see Section 16 |
| **Certificate setting** | Yes | On course completion, on quiz pass, both, or none, see Section 18 |
| **Default due-date offset** | No | Optional N days from enrolment, used as default unless overridden by enroller |
| **Validity period** | No | Optional expiry duration after which the course must be retaken |
| **Visibility** | Yes | Draft, Published or Archived; only Published courses can be enrolled |

## 11.3 Course lifecycle states
### Draft
A course is in Draft state from creation until explicitly published. Draft courses are visible only to the course owner, instructors with shared edit access, and Tenant Admins. Draft courses cannot be enrolled. All edits are saved continuously.

### Published
Once published, a course is available for enrolment. It can still be edited, but certain changes (deleting a lesson that learners have completed, changing a quiz that learners have passed) are blocked or require explicit confirmation. Lesson additions and content updates are always allowed.

### Archived
An archived course is hidden from the catalog and from new enrolments, but existing enrolments continue uninterrupted. Learners who are mid-course can still complete it. Archived courses can be unarchived at any time.

## 11.4 Course versioning in Phase 1
Phase 1 does not support formal course versions. When a course is edited after publication, the change applies to all learners immediately. The instructor is shown a clear warning when making changes that may affect in-flight learners. Full version control with snapshots is a Phase 2 item.

## 11.5 Course ownership and collaboration
Every course has a designated owner, by default the user who created it. The Tenant Admin can reassign ownership. Multiple users can be granted edit access to a single course. Reporting and analytics for the course are visible to the owner, all collaborators, and the Tenant Admin.

## 11.6 Re-enrolment policy
Courses can specify a re-enrolment policy when validity is set. The options are:

- Auto re-enrol on expiry: the learner is automatically enrolled again when their certificate or completion expires

- Notify only: the learner is notified of expiry but must be enrolled again manually

- No re-enrolment: completion is final, no expiry tracking applied

## 11.7 Course duplication
Any course in a tenant can be duplicated by a user with edit access. Duplication creates a fresh draft with all content copied. Enrolments and progress data do not transfer. Course duplication is scoped to within a single tenant; courses cannot be moved or exported between tenants in Phase 1.

# 12. Lesson Content Types
Phase 1 supports eight lesson content types. Each is treated as a first-class type. Adding new lesson types in Phase 2 should not require schema changes to existing types.

## 12.1 Video lesson
The primary lesson type for most corporate training. Videos are uploaded by the instructor through the course builder and processed by the platform's video pipeline.

### Behaviour

- Single video file per lesson, maximum 5 GB per file

- Resumable upload from the instructor side

- Fast and secure playback for the learner with adaptive bitrate

- Token-based access: the database stores only the video identifier, not a URL; short-lived tokens are issued on demand per session

- Playback position is saved continuously; the learner resumes from where they left off across devices

- Playback speed control (0.5x to 2x)

- Optional minimum watch percentage threshold for completion (default 90%)

- Download is not available in Phase 1

- Captions and transcripts are out of scope for Phase 1

## 12.2 PDF lesson
Used for slide decks, reference materials, policy documents and any non-video content.

### Behaviour

- Single PDF file per lesson, maximum 250 MB

- Rendered in an inline viewer on web

- On mobile, opens inside the app using the in-app PDF viewer, not handed off to native viewers

- Download is not available in Phase 1

- Completion is marked by the learner explicitly, or automatically when they reach the last page

## 12.3 Audio lesson
Used for podcasts, recorded discussions, and any audio-first content.

### Behaviour

- Single audio file per lesson, maximum 500 MB, mp3 or m4a

- Standard audio player with seek, speed and resume

- Background playback on mobile is supported (audio continues when the screen is locked)

- Download is not available in Phase 1

- Completion based on minimum listening percentage or explicit mark complete

## 12.4 Text and rich text lesson
A written lesson built directly in the course editor.

### Behaviour

- Rich-text editor with headings, lists, links, embedded images, code blocks and tables

- Embedded images stored on the platform's content storage

- Completion is marked by the learner explicitly, or automatically when they scroll past the bottom

## 12.5 Quiz lesson
A full quiz embedded as a lesson type. Detailed quiz behaviour is covered in Section 13.

- Acts like any other lesson in the module sequence

- Can be placed at the end of a module as a checkpoint, or at the end of a course as a final assessment

- Drip and unlock rules apply to quiz lessons the same way they apply to other lessons

## 12.6 Image gallery lesson
A sequence of images presented in order.

### Behaviour

- Multiple image uploads per lesson, drag-to-reorder, maximum 100 MB per image

- Each image has an optional caption

- Swipeable gallery on mobile, carousel on web

- Completion is marked when the learner has viewed all images, tracked by position

## 12.7 YouTube link lesson
Used to embed third-party YouTube content as a lesson without re-uploading it.

### Behaviour

- Instructor pastes a YouTube URL or video ID

- Lesson plays the video using the YouTube IFrame Player embedded inside the app, on web and mobile

- Completion is by explicit mark complete, or via minimum watch percentage tracked through the YouTube Player API where available

- Risk acknowledged: YouTube videos can be deleted or made private by the original uploader, breaking the lesson. Instructors should use this type only for stable external references

- Ads from YouTube may play if the source video carries them

## 12.8 External link lesson
Used to direct learners to any external resource: a blog post, a Notion page, a vendor documentation site, a Loom recording, and so on.

### Behaviour

- Instructor pastes any external URL

- On web, the link opens in a new browser tab

- On Capacitor mobile app, the link opens via the Capacitor Browser plugin (SFSafariViewController on iOS, Custom Tabs on Android), not inside the webview

- Lesson view shows an Open Resource button with a short instructor-supplied description

- Completion is by explicit mark complete only; the platform cannot track what happens on the external site

## 12.9 Lesson-level attributes (common)

- Title, shown in the module outline and breadcrumb

- Order, set by drag-and-drop in the editor

- Estimated duration, manual entry by instructor

- Required for completion, toggle to mark optional

- Description, optional short note shown above the content

- Storage size, tracked automatically based on uploaded content

# 13. Quiz and Assessment Engine
The quiz engine is reliable, flexible enough to handle the common assessment patterns in corporate training, and simple enough that an instructor can build a quiz in five minutes.

## 13.1 Question types

| **Type** | **Behaviour** |
| --- | --- |
| **Single choice** | One correct answer from a set of options, presented as radio buttons |
| **Multiple choice** | Multiple correct answers from a set of options, presented as checkboxes; partial credit configurable per question |
| **True or false** | A specialised single-choice with exactly two options |

Short text and other free-form question types are deferred to Phase 2.

## 13.2 Quiz configuration

- Pass mark expressed as a percentage (default 70%)

- Question order can be randomised per attempt

- Option order within each question can be randomised per attempt

- Maximum attempts allowed (default unlimited, configurable per quiz)

- Cooldown between attempts (optional, set in hours)

- Time limit per quiz (optional, in minutes)

- Show correct answers after submission (yes / no / only after passing)

- Show explanation per question after submission (optional per-question explanation)

## 13.3 Question pool
Each quiz has its own question pool. Questions are not shared across quizzes in Phase 1. Random selection of a subset from a larger pool is deferred to Phase 2; in Phase 1 every question in the quiz is shown to every learner, optionally with randomised order.

## 13.4 Attempt lifecycle

- Learner opens the quiz lesson and sees the instructions, total questions and pass mark

- Learner clicks Start Attempt; the attempt is timestamped and the timer (if any) begins

- Learner answers questions with progress saved continuously

- Learner clicks Submit; the system scores the attempt server-side and returns the result

- Learner sees the score, pass or fail, and (if configured) correct answers and explanations

- If failed and retries are allowed, the learner sees a Retry button (gated by cooldown if set)

## 13.5 Scoring and pass mark
Scoring is automatic for all three supported question types. Each question carries a default weight of one point. The instructor can override the weight per question. The pass mark is calculated as percentage of total points earned.

For multiple choice questions with partial credit enabled, the score per question is the number of correct selections minus the number of incorrect selections, clamped to zero. For partial credit disabled, the score is full marks only if the selection exactly matches the correct set.

## 13.6 Quiz as completion gate
When the course drip rule is Sequential and the current lesson is a quiz, the learner must pass the quiz before the next lesson unlocks. Failed attempts within the retry limit do not block, but the cooldown period must elapse before the next attempt.

## 13.7 Attempt history
Every quiz attempt is stored permanently. The learner sees their own attempt history with score, pass or fail and timestamp. The instructor and admin see attempt history per learner, including individual question responses, for analysing common failure points.

# 14. Enrolment and Access Rules
Enrolment is the link between a user and a course. It is the central object that drives access, progress, due dates, certificates and reporting.

## 14.1 Who can enrol learners

- Tenant Admin: enrol any user in any course

- Manager: enrol direct reports (users where the manager is set on the profile) into any published course, only if the tenant has enabled manager-driven enrolment; default is enabled

- Instructors: cannot enrol learners

- Learners: cannot self-enrol in Phase 1 (the data model supports a self-enrol flag, but the catalog UI is deferred)

## 14.2 Enrolment targets
Every enrolment is created against one of three targets: an individual, a department, or a cohort. When the target is a department or cohort, the system creates one enrolment record per member, not a group enrolment. Each learner needs their own progress, due date and certificate, so per-member records are essential. The enrolment source field on each record remembers whether the enrolment originated from an individual, department or cohort action.

## 14.3 Enrolment lifecycle

| **State** | **Meaning** |
| --- | --- |
| **Active** | Learner has been enrolled and the course is in progress or not yet started |
| **Completed** | All required lessons completed and any required quiz passed; certificate issued if applicable |
| **Expired** | Course validity period has elapsed; re-enrolment behaviour follows the course policy |
| **Cancelled** | Admin explicitly removed the enrolment; progress is retained but the course is no longer accessible |

## 14.4 Enrolment attributes

- Course reference and user reference

- Enrolment source (individual, department or cohort, with the originating ID)

- Enrolled by (the admin or manager who created the enrolment)

- Enrolled at timestamp

- Due date (optional, set per enrolment, defaults from course-level default if defined)

- Started at timestamp (set on first lesson access)

- Completed at timestamp

- Progress percentage (computed from completed lessons)

- Current lesson reference (for resume)

## 14.5 Course-level default due date
A course can carry an optional default due-date offset (e.g., 30 days from enrolment). When an enrolment is created, the due date is set to enrolment date + offset. The person creating the enrolment can override the default at enrolment time. If the course has no default, the enroller sets the due date per enrolment manually, or leaves it blank for no due date.

## 14.6 Duplicate enrolment handling
If a learner is targeted for the same course twice (e.g., once individually and once as part of a department), only one active enrolment exists. The second attempt is detected and either skipped or updates the existing enrolment's due date if the new one is earlier. The system logs both enrolment intents for audit, even though only one record exists.

## 14.7 Unenrolment
Tenant Admins can unenrol a learner from a course at any time. Unenrolment cancels the enrolment but does not delete progress data. If the same learner is re-enrolled later, they start fresh by default. The admin has an option to preserve prior progress, which is useful for compliance scenarios where a learner needs to redo a course due to policy update but previous completion should remain in the audit trail.

# 15. Drip and Unlock Rules
Drip rules control how a learner moves through a course. They are set at the course level and apply uniformly to every learner in that course. Phase 1 supports five drip modes.

## 15.1 The five drip modes
### Mode 1: Free navigation
All lessons are accessible from the moment of enrolment. The learner can navigate in any order. No completion gating, no schedule gating. Used for reference courses, optional learning libraries and curated paths.

### Mode 2: Sequential lesson unlock
The next lesson unlocks only when the current lesson is marked complete. The learner moves linearly through the course. Used for structured training, onboarding flows and compliance courses.

### Mode 3: Sequential module unlock
Lessons within a module can be navigated freely, but the next module unlocks only when every required lesson in the current module is complete. Used for courses where modules are thematically distinct but lessons within reinforce each other.

### Mode 4: Scheduled unlock (pure schedule)
Lessons or modules unlock by date. No completion gating between lessons. Once a module or lesson opens by schedule, the learner can freely access whatever is open. Used for cohort-paced courses, multi-week training and gradual content release.

### Mode 5: Scheduled and Sequential (combined)
Lessons or modules unlock by date AND require the previous lesson to be complete. Both conditions must hold. The strictest mode. Used for compliance training where pacing matters and order matters.

## 15.2 The two-axis scheduling model (for Modes 4 and 5)
Schedule dates can be configured at three granularities and in two date modes. The instructor picks one combination per course.

### Granularity axis

- Course-level cadence: one rule for the whole course (e.g., new module every 7 days)

- Per-module schedule: each module has its own date or offset

- Per-lesson schedule: each lesson has its own date or offset

### Date mode axis

- Relative to enrolment (self-paced cohort): offsets in days or weeks from each learner's enrolment date

- Relative to a course start date (cohort-paced): single fixed start, all learners see the same unlock dates

- Absolute dates (cohort-paced): specific calendar dates set per module or per lesson

## 15.3 Visual treatment of locked lessons
Locked lessons are visible to the learner in the course outline but greyed out with a lock icon. Tapping or hovering a locked lesson shows the lock reason: complete the previous lesson, complete the previous module, or unlocks on a specific date. If both conditions block (Mode 5), both are shown.

## 15.4 Drip rule changes after enrolment
Changing the drip rule on a course with active enrolments is permitted but warned. If a learner was progressing under Sequential and the rule changes to Free, they immediately gain access to all lessons. If the rule tightens, they are restricted from this moment forward, but completed lessons remain complete.

## 15.5 Optional lessons and drip
Lessons marked as not required for completion are skippable in any drip mode. Under Sequential, completing an optional lesson is treated the same as skipping it for unlock purposes.

## 15.6 Future enhancements (Phase 2)

- Business-day-only unlocks (skip weekends and holidays)

- Time-of-day precision on unlock

- Per-learner schedule overrides

- Branching schedules based on quiz performance

- Per-cohort schedule overlays on a single course

# 16. Completion Logic
## 16.1 Lesson completion criteria
Two lesson completion criteria are supported. The instructor selects one per lesson.

### Marked complete by learner
The learner explicitly clicks Mark as Complete after consuming the lesson. Works for all content types. The default and most common choice.

### Quiz passed with minimum score
Specific to quiz lessons. The lesson is complete when the learner achieves at least the configured pass mark on any attempt. Once passed, the lesson is permanently marked complete even if the learner takes further attempts and fails.

## 16.2 Why minimum watch time is not in Phase 1
Minimum watch time or minimum time-on-lesson was considered but excluded from Phase 1. The signal is unreliable on slow connections and creates friction without real assurance of attention. Phase 1 relies on the learner's mark-complete action, which fits the corporate context where managers verify completion through quizzes and reports.

## 16.3 Course completion
A course is marked complete for a learner when all of the following are true:

- Every required lesson in every module is marked complete

- Every required quiz lesson has at least one passing attempt

- If a final course quiz is configured separately, that quiz has been passed

Optional lessons do not affect course completion. A learner can finish a course with optional lessons untouched.

## 16.4 Completion timestamp
Course completion is timestamped at the moment the last required lesson is marked complete. The timestamp is server-authoritative and is the basis for certificate issue date, validity calculation, and all completion reports.

## 16.5 Recomputing completion on course edits
If an instructor adds new required lessons to a published course, learners who had already completed it are not retroactively marked incomplete. Their existing completion stands. The new required lesson is added to the course outline but not enforced against historical completions. New enrolments after the change see the updated requirements.

If an instructor removes a required lesson, learners who had completed only because that lesson was previously satisfied retain their completion status.

## 16.6 Re-enrolment and completion history
Each enrolment carries its own completion record. A learner re-enrolled in the same course gets a fresh enrolment with a fresh completion state. Both enrolments and their completion states are preserved for audit and reporting.

# 17. Compliance, Due Dates and Reminders
Compliance in Phase 1 is the combination of due-date assignment, in-app reminders, overdue tracking and reporting.

## 17.1 Due dates per enrolment
Every enrolment carries an optional due date, set at enrolment time. Due dates are independent of the enrolment date and can be relative (X days from enrolment) or absolute (a specific calendar date). Internally, all due dates are stored as absolute timestamps.

## 17.2 Reminder schedule
The system sends reminder notifications to learners as the due date approaches. The default schedule is:

- Seven days before due date

- Two days before due date

- On the due date itself if the course is still incomplete

Reminders are delivered in-app only in Phase 1. Email reminders are not sent (see Section 23 for the full email scope). Reminder timing can be configured at the tenant level.

## 17.3 Overdue handling
When a learner crosses their due date without completing the course, the enrolment is flagged as overdue. Overdue learners are:

- Highlighted in the Tenant Admin's compliance dashboard with a clear status badge

- Listed in the Overdue Learners report

- Surfaced to the learner's manager (if assigned) through the manager's dashboard

- Notified once in-app on becoming overdue

Overdue status does not block the learner from completing the course. They can continue and complete after the due date, at which point the overdue flag is cleared and the completion is recorded with the actual date.

## 17.4 What is not in Phase 1

- Automatic platform-wide annual or quarterly re-training scheduling

- SLA-style escalation chains (escalate to HR after N days)

- Audit-grade compliance certificates with digital signatures and tamper-evident chains

## 17.5 Compliance dashboard
The Tenant Admin's compliance dashboard shows at a glance:

- Count of overdue learners across the tenant

- Courses with the highest overdue rates

- Departments with the highest non-completion rates

- Upcoming due dates in the next seven and thirty days

# 18. Certificate Engine
Certificates are visible proof of learning. They matter for compliance audits, internal recognition, learner motivation and external credibility.

## 18.1 When a certificate is issued
Certificate issuance is configured per course. The four options are:

| **Setting** | **Trigger** |
| --- | --- |
| **On course completion** | Issued when the course is fully complete per Section 16 |
| **On quiz pass** | Issued when a specified quiz is passed, even if other lessons remain incomplete |
| **On both** | Two certificates issued, one for completion and one for the quiz pass |
| **No certificate** | Course does not issue a certificate |

## 18.2 Certificate content
A Phase 1 certificate carries the following content. The visual design is fixed for Phase 1 with a single template. Custom templates are a Phase 2 item.

- Tenant logo at the top

- Certificate title (e.g., Certificate of Completion)

- Learner full name as on profile

- Learner designation (if filled on profile)

- Course title

- Date of issue

- Validity period (if set on course)

- Unique certificate ID

- Tenant name and registered identifier

- Signatory name and title

- Public verification URL with QR code

## 18.3 Signatory configuration
Each tenant has a default signatory (name, title, optional signature image), set in tenant settings. Individual courses can override the default if a different signatory is needed (e.g., a compliance officer for compliance training). If no course-level override is set, the tenant default applies.

## 18.4 Certificate generation
Certificates are generated on demand the first time the learner views or downloads them, then cached. Generation is server-side, producing a PDF. The cache is invalidated only if underlying data changes. First generation typically takes one to three seconds.

## 18.5 Certificate download
The certificate PDF is downloadable by the learner from inside the app on web and mobile. This is the one content artifact that is deliberately downloadable in Phase 1 (lesson content is not). The learner can also share the verification URL directly without downloading.

## 18.6 Public verification
Every certificate carries a unique ID and a public verification URL of the form elevityhub.com/verify/{certificate_id}. The verification page shows learner name, course title, issuing tenant, date of issue and current validity status. The page is public, requires no login, and exposes only what is needed to confirm authenticity.

## 18.7 Certificate expiry
If the course has a validity period, the certificate carries an expiry date. After expiry, the verification page states the certificate has expired. The learner is notified in-app before expiry. Expired certificates are not deleted and remain accessible and verifiable with their expired status shown plainly.

## 18.8 Certificate re-issue
If a learner's name or designation is corrected on their profile after issuance, the certificate can be re-issued by the Tenant Admin. Re-issue creates a new PDF with corrected details but retains the same certificate ID and issue date. The original is replaced and the activity log records the re-issue event.

# 19. Learner Experience
The learner experience must be fast, clean and respectful of attention. Most learners interact with Elevity Hub in short windows, often on a mobile device. The product reduces friction at every touch point.

## 19.1 Learner home
On first login, the learner lands on a home view that shows:

- Continue Learning - the course they last opened, with a one-tap resume

- Due Soon - courses with a due date in the next thirty days, sorted by urgency

- Recently Enrolled - courses they were enrolled in recently and have not yet started

- Completed - a short list of recently completed courses with one-tap certificate access

The home view is the same on web and mobile. The information density adjusts to the device but the structure is consistent.

## 19.2 Course detail page
The course detail page is where the learner sees what the course is about and starts or resumes their journey.

- Course cover image, title and short description

- Estimated duration and number of lessons

- Progress bar showing percentage completed

- Due date if set, with a visible countdown if within seven days

- Module outline with each module's lessons listed and lock state shown

- Resume button that takes the learner to the current lesson

- Full description

- Certificate preview link if one has been issued

## 19.3 Lesson player layout
The lesson player is the most-used screen in the platform. It is built around three constraints: the content is the focus, the controls are predictable, and the next step is always obvious. Detailed layouts will be finalised through HTML mockup iterations during the design phase before any Angular implementation.

### Web layout (desktop)

- Top bar: course title, current lesson title, progress indicator

- Main content area showing the lesson

- Curriculum sidebar on the right, always visible, showing the full course outline

- Footer: Previous, Mark as Complete, Next buttons

### Mobile layout (responsive web and Capacitor app)

- Full-screen lesson navigation when a lesson is opened

- Curriculum opens as a slide-over drawer, not always visible

- Sticky bottom navigation with Previous, Mark Complete, Next

- Video lessons auto-rotate to landscape on fullscreen

- Swipe gestures for lesson navigation

- Hardware back button (Android) and swipe-back gesture (iOS) handled natively

## 19.4 Lesson player behaviour

- Progress is saved continuously, not only on Mark Complete

- Resume picks up exactly where the learner left off, including video seek position

- Switching devices mid-lesson is seamless within a few seconds of sync

- Mark as Complete is enabled after reasonable engagement signals (scrolled the text, opened the PDF, played some of the video). This is a soft signal, not a hard gate

## 19.5 Quiz experience for the learner

- One question per screen on mobile, multiple per screen on web (instructor configurable)

- Question counter and remaining time if a time limit is set

- Save and Continue Later if the quiz has no time limit

- Submit confirmation screen showing count of unanswered questions

- Result screen with score, pass or fail, and (if configured) per-question feedback

## 19.6 Learner profile
The learner profile page allows:

- View and edit full name, designation and profile photo

- Change password

- View certificate library

- View active sessions and revoke them (see Section 29)

- View notification preferences

Email, department and manager are not editable by the learner. Those are tenant-managed fields.

## 19.7 Notifications inbox
A bell icon in the header opens the in-app notifications inbox. The inbox shows recent notifications with read and unread status. Tapping a notification marks it read and navigates to the relevant context. Notifications older than ninety days are archived but remain searchable. Read tracking and mark-unread are covered in Section 23.

# 20. Manager Experience
Managers are not power users of the platform. They use it occasionally, to know where their team stands. The manager experience must answer their core question in under thirty seconds: who on my team is doing what, and who is falling behind.

## 20.1 Manager dashboard
Default view when a user with the Manager role logs in:

- Team overview card with total members, average completion percentage, overdue count

- Overdue Learners - direct reports past course due dates

- Due Soon - direct reports with courses due in the next seven days

- Recently Completed - direct reports who finished a course in the last fourteen days

## 20.2 Team list
Shows every direct report with photo, name, designation, count of active enrolments, completion percentage and overdue count. Clicking a team member opens their detail view.

## 20.3 Team member detail view

- Basic profile information

- List of all active enrolments with progress, due dates and current lesson

- List of completed courses with completion dates and certificate links

- Quiz performance across all attempts

- Total learning time in the current month and year

The Manager cannot edit the learner's profile or change enrolments. They can only view and (if enabled) enrol in new courses.

## 20.4 Manager-initiated enrolment
Whether Managers can enrol their direct reports is a tenant-level setting (default enabled). When enabled, the enrolment screen is simplified:

- Pick the course from a searchable list

- Pick one or more direct reports

- Set a due date

- Confirm

Managers can only enrol users who are their direct reports. The list of available learners is filtered automatically.

## 20.5 Manager reports
Managers access a focused subset of reports, scoped to their direct reports only:

- Team Completion Report

- Overdue Report

- Quiz Performance

## 20.6 Manager-Learner relationship
In Phase 1, a learner has at most one manager. The relationship is set on the learner's profile by the Tenant Admin. A Manager only sees the dashboards if they have at least one direct report. A user can hold the Manager role and other roles simultaneously. Multiple managers per learner and matrix structures are Phase 2 items.

# 21. Instructor and Tenant Admin Authoring
Both the Instructor role and the Tenant Admin role have full course authoring capability. Phase 1 does not require a separate Instructor role; a Tenant Admin can author courses directly. The Instructor role exists for tenants who want to delegate authoring.

| **Course builder UI** The course builder is the most important authoring surface in the product. It will go through iterative HTML mockup design rounds before any Angular implementation begins. The behaviour and principles below are committed; the detailed layout is a design deliverable. |
| --- |

## 21.1 Author dashboard

- My Courses - all courses they own or co-edit, with status badges

- Recent Activity - recent enrolments, completions and quiz attempts on their courses

- Pending Drafts - courses started but not yet published

- Quick Create button to start a new course

## 21.2 Course builder principles

- Continuous autosave with a clear last-saved-at timestamp

- Drag-and-drop reordering for modules and lessons

- Inline rename for modules and lessons

- One-click duplicate for any module or lesson

- Course-level preview that opens the learner view in a new tab

- Clear visual indication of draft vs published state

- Lock indicator on lessons that have been completed by enrolled learners (warns the author before destructive edits)

## 21.3 Content authoring per type

- Video - drag-and-drop upload with progress, resumable for large files, processing status, preview

- PDF - upload with size validation, preview render

- Audio - upload, preview player, waveform display

- Text - rich-text editor with toolbar, image embed, table support

- Quiz - question authoring with type picker, options editor, correct answer marker, explanation

- Image gallery - multi-image upload, drag-to-reorder, per-image caption

- YouTube link - URL input with thumbnail preview, validation

- External link - URL input with description field, no preview

## 21.4 Publishing a course
Publishing is a single click but is gated by basic validation:

- At least one module with at least one lesson per module

- Each lesson has content uploaded or text written

- Each quiz has at least one question with a correct answer marked

- Course title, short description and drip rule are set

The author sees a checklist of unmet requirements, each linking to the relevant area of the builder.

## 21.5 Course analytics for the author

- Total enrolments and breakdown by status

- Average completion time

- Drop-off points (lessons where many learners stop)

- Quiz performance: average score, pass rate, most-missed questions

- Recent completions list with learner names and timestamps

## 21.6 Course duplication
Any course in the tenant can be duplicated by a user with edit access. Duplication creates a fresh draft with all content copied. Enrolments and progress data do not transfer. Useful for creating variants or starting points.

# 22. Reports and Analytics
Phase 1 ships with five core reports. Each has fixed structure with filtering and CSV export. Custom report builders and scheduled emails are Phase 2 items.

## 22.1 Learner Progress per Course
Progress data for every learner enrolled in a specific course. Filterable by status, department, cohort and date range.

- Learner name and designation

- Department

- Enrolment source (individual, department, cohort)

- Enrolled date and due date

- Progress percentage

- Status (Active, Completed, Overdue, Expired)

- Last activity timestamp

- Time spent

## 22.2 Department Completion Report
Aggregate completion data per department across all courses or filtered to a specific course.

- Department name and total learners

- Total active enrolments

- Completed count and percentage

- Overdue count and percentage

- Average completion time

## 22.3 Quiz Scores and Performance
Quiz attempt data across all learners. Two views: per attempt or aggregated per learner.

### Attempt view columns

- Learner name and department

- Course and quiz title

- Attempt number and timestamp

- Score percentage and result

- Time taken

### Aggregate view columns

- Learner name and department

- Best score across attempts

- Number of attempts

- Final result

## 22.4 Overdue and At-Risk Learners
Every learner with at least one overdue enrolment, or due in the next seven days with progress below 50%.

- Learner name and department

- Manager (if assigned)

- Course title

- Due date

- Days overdue (or days until due if at-risk)

- Current progress percentage

- Last activity timestamp

## 22.5 Certificate Issuance Report
Every certificate issued by the tenant. Filterable by course, department, date range and validity status.

- Learner name and department

- Course title

- Certificate ID

- Issue date

- Expiry date (if applicable)

- Validity status

- Verification URL

## 22.6 Report export
Every report exports to CSV with applied filters. Generated on demand and downloaded directly. Scheduled exports to email are a Phase 2 item.

## 22.7 Real-time vs cached data
Reports are generated against live data when opened. No separate ETL or data warehouse in Phase 1. Heavy reports may take a few seconds on large tenants; acceptable for Phase 1 scale.

# 23. Notifications System
## 23.1 Email scope in Phase 1
Phase 1 takes an in-app-first approach. Only four event types are delivered via email. Everything else is in-app only. This keeps email volume minimal, avoids deliverability concerns at early scale, and respects tenant inboxes.

### Events sent via email in Phase 1

- Account creation invite (one-time per user, sent to user's email)

- Password reset link (sent to user's email)

- Storage quota warnings at 80%, 95%, 100% (sent to Tenant Admin)

- Billing events: payment success, payment failure, plan changes, renewal reminders (sent to Tenant Admin)

All other events in the catalogue below deliver to the recipient's in-app inbox only.

## 23.2 Full notification catalogue
The table below lists all 26 notification events in Phase 1. Each event is shown with default recipients and default channels. Tenant Admins can toggle delivery per event and per channel from Notification Settings (Section 23.4), except for events marked Mandatory which cannot be disabled.

| **Event** | **Recipient** | **Channels** | **Toggleable** |
| --- | --- | --- | --- |
| **Account created / invite** | User | Email | Mandatory |
| **Password reset** | User | Email | Mandatory |
| **Course assigned** | Learner | In-app | Yes |
| **Due in 7 days** | Learner | In-app | Yes |
| **Due in 2 days** | Learner | In-app | Yes |
| **Due today** | Learner | In-app | Yes |
| **Course overdue** | Learner + Manager | In-app | Yes |
| **Course completed** | Learner | In-app | Yes |
| **Course content updated** | Enrolled learners | In-app | Yes |
| **Quiz passed** | Learner | In-app | Yes |
| **Quiz failed (retries left)** | Learner | In-app | Yes |
| **Quiz attempts exhausted** | Learner + Manager | In-app | Yes |
| **Certificate issued** | Learner | In-app | Mandatory |
| **Certificate expiring (30d)** | Learner | In-app | Yes |
| **Certificate expired** | Learner | In-app | Yes |
| **Team member overdue** | Manager | In-app | Yes |
| **Manager weekly digest** | Manager | In-app | Yes |
| **New Tenant Admin added** | All Tenant Admins | In-app | Yes |
| **Storage 80% / 95% / 100%** | Tenant Admin | In-app + Email | Yes (email mandatory) |
| **Payment success** | Tenant Admin | Email | Mandatory |
| **Payment failed** | Tenant Admin | In-app + Email | Mandatory |
| **Plan changed** | Tenant Admin | In-app + Email | Mandatory |
| **Role changed** | Affected user | In-app | Yes |
| **Account locked** | User + Tenant Admin | In-app | Mandatory |
| **Account deactivated** | Affected user | In-app | Yes |
| **Session evicted (3-cap)** | Affected user | In-app | Yes |

## 23.3 Read and unread tracking
Every in-app notification is stored as an individual record per recipient with full read state.

- Read at timestamp: set when the user opens the notification, null if unread

- Read on device: web or mobile, captured for engagement analytics

- Mark as unread: users can mark a read notification back to unread

- Bulk Mark All Read available; bulk Mark All Unread is not

- Archived flag: notifications auto-archive after ninety days but remain searchable; archived ones older than twenty-four months are hard-deleted

## 23.4 Tenant notification settings
The Tenant Admin sees a Notification Settings page with the full catalogue. For each toggleable event the admin can:

- Enable or disable the event per channel (in-app, email where applicable)

- Override the recipient set where applicable (e.g., for Course Overdue, choose Learner only, Manager only, both, or neither)

Mandatory events show a locked indicator with a tooltip explaining why. Group toggles are available for convenience (All Course Notifications, All Quiz Notifications, etc.) but do not delete individual settings underneath.

## 23.5 User notification preferences
Each user has a notification preferences page in their profile. Users can opt out of in-app notification categories where the event is non-mandatory. The user's preferences apply on top of the tenant's settings: if the tenant has disabled an event, no user receives it regardless of preference.

## 23.6 Sending infrastructure
Platform emails are sent from noreply@elevityhub.com via Resend. Sender name is configurable per tenant (defaults to tenant name). Reply-To address is configurable per tenant (defaults to no-reply). Phase 1 does not support custom sending domains; tenant-owned email backends are a Phase 2 enterprise feature.

## 23.7 Bounce and complaint handling

- Resend webhook handlers capture bounces and complaints

- Hard bounces mark the user's email as undeliverable and alert the Tenant Admin

- Spam complaints same treatment plus logged for review

- Per-user frequency cap: no more than five platform emails to one user in any twenty-four hours (rarely relevant at Phase 1 volume but kept as a guardrail)

# 24. Branding and Customisation
## 24.1 What is brandable in Phase 1

| **Element** | **Configuration** |
| --- | --- |
| **Tenant logo** | PNG or SVG, displayed in headers and on certificates |
| **Primary brand colour** | Single hex code, applied to primary buttons, active states, progress bars and accents |
| **Tenant name** | Shown in workspace title, email sender name and certificate footer |
| **Email sender name** | Display name for outbound platform emails; defaults to tenant name |
| **Email reply-to address** | Where replies to platform emails land; defaults to no-reply |
| **Certificate signatory** | Default signatory name and title on certificates; can be overridden per course |

## 24.2 What is not brandable in Phase 1

- Custom domains (e.g., learn.acme.com)

- Removal of Elevity Hub branding from learner-facing footers

- Custom email templates

- Custom certificate templates beyond logo, brand colour and signatory

- Light or dark mode toggle

- Multiple secondary colours

- Tenant-owned sending domain for outbound emails

## 24.3 Logo specifications

- PNG with transparency or SVG

- Recommended dimensions: 240x80 pixels

- Maximum file size: 1 MB

- Rendered at multiple sizes from a single upload

## 24.4 Brand colour derivation
The tenant's primary hex colour drives a derived palette: darker hover state, lighter background tint, accessible text colour against the brand. Derivations are automatic and not configurable in Phase 1.

## 24.5 Scope of branding
Branding applies to all surfaces tenant users see: admin panel, learner web app, PWA manifest, mobile app (logo and colour), email notifications and certificates. The marketing site elevityhub.com is not brandable; it carries Elevity Hub branding. The public certificate verification page shows both Elevity Hub and the tenant brand.

## 24.6 PWA per-tenant manifest
Each tenant's PWA manifest is generated dynamically with the tenant's logo, brand colour, app name and start URL. When a learner installs the PWA from acme.elevityhub.com, the installed app shows up on their home screen as Acme's branded app, not as a generic Elevity Hub icon.

# 25. Billing and Subscription
## 25.1 Plan structure
Plans are defined by a small set of attributes stored in central configuration (see Section 26).

| **Plan** | **User cap** | **Price** | **Billing path** |
| --- | --- | --- | --- |
| **Starter** | Up to 50 | Rs 4,999 / month | Self-serve via Razorpay |
| **Growth** | Up to 100 | Rs 9,999 / month | Self-serve via Razorpay |
| **Enterprise** | Custom | Custom | Manual invoice, agreed offline |

## 25.2 Where billing happens
All billing, renewal, invoice access and plan management lives inside the tenant's own subdomain admin panel under the Billing section. There is no separate billing portal on elevityhub.com. The Tenant Admin sees subscription status, next renewal date, payment history, downloadable invoices, payment method update and plan upgrade or downgrade controls.

## 25.3 Self-serve billing flow
As described in Section 9, the buyer becomes a Tenant Admin at the moment of payment success. The subdomain is reserved for fifteen minutes during checkout and fully provisioned only after payment. Subsequent months are billed automatically through Razorpay's recurring instruction or subscription mechanism.

## 25.4 Plan changes
Upgrade from Starter to Growth at any time, immediate and prorated for remaining days. Downgrades are allowed only at the next billing date and only if the tenant's current user count fits the lower plan. Movement to Enterprise is a manual process initiated through the contact form.

## 25.5 Failed payments

- Tenant Admin receives an immediate email notification on payment failure

- Three retry attempts over seven days

- If all retries fail, tenant is set to read-only on day eight

- Tenant Admin can add a new payment method and trigger immediate billing

- After thirty days of failed payment, tenant is suspended (Section 9.4)

## 25.6 Super Admin billing overrides
The Super Admin can apply per-tenant overrides for legitimate business reasons: pilot accounts, strategic accounts, payment negotiations, comp accounts and goodwill.

- Manual hold: full access with billing paused

- Billing override: custom price (including zero), custom user or storage caps, optional expiry

- Grace period extension: add days before suspension takes effect

- Each override is logged with a reason field

- Tenant Admin sees a subtle banner if a billing override is active; product behaves as if normally subscribed

## 25.7 Manual invoicing for Enterprise
Enterprise tenants pay against invoices issued by Code Buster externally. The platform tracks billing status (Invoiced, Paid, Overdue) at the tenant level but does not collect payment automatically. In-platform Enterprise billing with Razorpay Subscriptions is a Phase 2 item.

## 25.8 GST and invoicing
All Indian invoices issued through the platform carry GST per regulation. The tenant's GST number is included on every invoice. IGST applies for inter-state transactions; CGST and SGST otherwise. All pricing and invoices are in Indian Rupees (INR, displayed with the rupee symbol). No multi-currency support in Phase 1.

# 26. Plan Configuration and Storage Quotas
## 26.1 Centrally configured plan attributes
Plan attributes (user cap, storage limit, price, and other quotas) are stored as central configuration in a plan_config table, not hard-coded in application logic. The Super Admin changes a value in one place and the change applies platform-wide.

### Behaviour

- New tenants signing up after a change get the new attribute values automatically

- Existing tenants get the new values too, because attributes are read live from configuration, not snapshotted at signup

- Per-tenant overrides (Section 25.6) can grandfather specific tenants on different values

- Reducing a quota platform-wide that causes existing tenants to exceed it does not delete any content; their existing content stays, but new uploads are blocked until they free space or upgrade

## 26.2 Storage tracking
Storage usage is tracked at every level.

- Lesson-level: sum of all file sizes uploaded to that lesson

- Module-level: sum across lessons in the module

- Course-level: sum across modules in the course

- Tenant-level: sum across all courses in the tenant

- Updated live on every upload and delete; cached aggregates at module, course and tenant level

## 26.3 What counts toward storage

- Video files uploaded to the video pipeline

- PDFs, audio files, image gallery images, embedded images in text lessons

- Profile photos and tenant logo (negligible but counted)

## 26.4 What does not count

- Quiz text content, text lesson content (negligible)

- YouTube link and external link lessons (no storage used)

- Generated certificate PDFs (system artifacts, not tenant-uploaded)

- Activity logs and database records

## 26.5 Quotas per plan (initial values)
The initial storage quotas are configured as follows. These are central configuration values and can be adjusted platform-wide by the Super Admin without code changes.

| **Plan** | **Initial storage** | **Notes** |
| --- | --- | --- |
| **Starter** | 5 GB | Adequate for one or two short courses with video |
| **Growth** | 15 GB | Adequate for several courses with video, audio and PDFs |
| **Enterprise** | Custom | Negotiated at contract |

## 26.6 File size limits per content type

- Video: 5 GB per file

- PDF: 250 MB per file

- Audio: 500 MB per file

- Image gallery image: 100 MB per image

- Tenant logo: 1 MB

These are stored as central configuration and can be adjusted platform-wide if needed.

## 26.7 Quota enforcement

- At 80% used: soft in-app notification and email warning to Tenant Admin

- At 95% used: stronger warning, in-app and email

- At 100% used: new uploads blocked. Existing content remains accessible. Tenant must upgrade or delete content

- Quiz attempts, learner progress, enrolment and report operations are not blocked by storage quota

## 26.8 Storage drill-down
The Tenant Admin sees a storage widget on the admin dashboard showing percentage used. A drill-down view lists courses sorted by storage consumed, with per-course breakdown into modules and lessons. This lets the admin identify which content is heaviest.

## 26.9 Bandwidth tracking
Bandwidth (data streamed and downloaded by learners) is tracked silently at the platform level for Code Buster's internal cost monitoring. It is not exposed to tenants or capped in Phase 1. Phase 2 may introduce bandwidth quotas once real usage data is collected.

# 27. Mobile App and PWA
## 27.1 Implementation approach
The mobile app is a Capacitor-wrapped Angular application that shares its codebase with the learner web app. A single Angular project produces three deployable surfaces: the responsive web app (served on tenant subdomains), the PWA-installable version of that same web app, and the Android and iOS native shells via Capacitor.

## 27.2 Mobile app scope (Capacitor)
The Capacitor app is learner-only in Phase 1.

- Login (works like the central login: searches across tenants, workspace picker if needed)

- Google Sign-In via Capacitor Google Auth plugin

- Learner home, course detail, lesson player

- All eight lesson content types consumable

- Quiz attempts with the same scoring and feedback as web

- Certificate viewing and download

- Profile editing and active sessions view

- In-app notifications inbox with read tracking

- Switch Organization action (logs out and returns to central login)

## 27.3 What the Capacitor app does not do in Phase 1

- Admin, instructor or manager functions on mobile

- Course building, reporting and tenant settings (remain web-only)

- Offline content download and offline mode

- Mobile push notifications (Phase 2)

- Demo workspace access from the Capacitor app (demo is web-only)

## 27.4 Platform coverage

- Android: native app via Play Store, supporting Android 8 and above

- iOS: native app via App Store, supporting iOS 14 and above

- Single Elevity Hub app published on both stores under Code Buster as developer

- Per-tenant white-label builds are an Enterprise paid add-on, not Phase 1

## 27.5 PWA installability
The learner web app is PWA-installable. Browsers on Android Chrome, desktop Chrome, Edge and Brave show the install prompt automatically once engagement criteria are met. iOS Safari supports manual Add to Home Screen but with the known iOS PWA limitations.

### PWA behaviour

- Per-tenant manifest: each tenant has its own dynamically generated manifest with the tenant's logo, brand colour, app name and start URL

- App shell caching via service worker for fast loads

- Course content is fetched live from the network, not cached, to avoid stale state

- Service worker is disabled when the app runs inside the Capacitor webview, to avoid conflicts

- Smart install prompt: deferred until after meaningful engagement (e.g., after the first lesson view or after a return session)

- Dismissible and non-nagging: if dismissed once, the prompt does not reappear for at least a week

- On iOS, an instructional banner is shown after several engaged sessions explaining Add to Home Screen, or directing to the App Store version

## 27.6 Native enhancements via Capacitor
Layout is responsive and viewport-driven (mobile browser and Capacitor see the same mobile layout). Capacitor adds platform-specific enhancements on top:

- Hardware back button on Android handled natively to navigate within the app

- Swipe-back gesture on iOS supported natively

- Status bar colour reflects the tenant brand

- Splash screen on app launch

- Native audio background playback for audio lessons

- In-app PDF viewer using Angular component (not native handoff)

- External link lessons open via Capacitor Browser plugin (SFSafariViewController on iOS, Custom Tabs on Android)

## 27.7 Cross-device experience
Progress, course state, certificates and notifications sync between web, PWA and Capacitor app within seconds. A learner can start a video on web at lunch and resume on mobile during the commute home without explicit action.

## 27.8 Same API for all surfaces
A single NestJS API serves web, PWA and Capacitor app. There is no separate mobile API. The platform context is captured via a lightweight client header (X-Client-Platform: web | android | ios) for analytics, but data returned is the same.

## 27.9 Deep links and universal links
Deep links from email and notifications open the appropriate URL. Apple Universal Links and Android App Links can route a tap on a link directly into the installed Capacitor app if available; otherwise the link opens in the browser. Phase 1 supports basic deep linking; full universal link setup is a Phase 1.5 polish item.

# 28. Content Storage and Video Infrastructure
This section describes the content storage and delivery model at a product level. The vendor-specific architecture is detailed separately in the technical architecture document.

## 28.1 Video

- Videos are uploaded by instructors and processed by a managed video pipeline that handles transcoding, adaptive bitrate streaming and CDN delivery

- Resumable uploads from the browser direct to the video pipeline using TUS or similar protocol, avoiding the API server for large uploads

- Only the video identifier is stored in the database; no URLs are persisted

- Direct URL access is disabled at the video pipeline; access is token-gated

- Short-lived signed tokens are issued by the API on demand when a learner requests a video lesson; tokens are scoped to that video, learner and session

- Playback uses the video pipeline's own player embedded inside the Angular app, working consistently on web, PWA and Capacitor

## 28.2 PDF, audio and image storage

- PDF files, audio files, gallery images and text-lesson embedded images are stored in the platform's object storage with CDN delivery

- Files are accessed via short-lived signed URLs generated on demand

- All file paths are tenant-scoped using the pattern tenants/{tenantId}/{type}/{uuid}{ext}

- Tenant deletion cleans up its entire content prefix

## 28.3 Upload flow

- Video: resumable direct upload from browser to the video pipeline, then API records the video identifier against the lesson

- PDF, audio, image: multipart upload through NestJS API, which streams to object storage and records the file metadata against the lesson

- Size validation happens both client-side (early feedback) and server-side (authoritative enforcement)

- Failed uploads do not leave orphan storage; partial files are cleaned up

## 28.4 Storage namespacing and isolation

- Every file belongs to exactly one tenant and one lesson

- Storage path includes the tenant ID, content type and a UUID

- No cross-tenant file access is possible because signed URLs encode tenant context

## 28.5 Tenant offboarding and data export

- A Tenant Admin can request export of their tenant's full data (course content, user list, enrolments, certificates) at any time

- Export is generated as an archive and made available for download

- Hard deletion of a tenant removes all associated storage objects

## 28.6 Monitoring

- Per-tenant storage usage reconciles periodically against actual usage reported by the storage backend, to catch drift

- Bandwidth and CDN cache hit rate monitored at the platform level for cost management

# 29. Session Management and Security
## 29.1 Session model
Each successful login creates an authenticated session represented by an access token (short-lived) and a refresh token (longer-lived). Sessions are tracked server-side as records so they can be inspected and revoked.

## 29.2 Concurrent session cap
Phase 1 enforces a hard cap of three concurrent active sessions per user. The cap is at the user-record level inside a single tenant. This prevents credential-sharing abuse (where one paid user account is shared across many people to evade the plan user cap) while allowing legitimate multi-device use (laptop, phone, occasional second device).

### Eviction behaviour

- On a new login when three sessions are already active, the oldest session is automatically invalidated before the new one is created

- The evicted session's refresh token becomes invalid immediately

- The evicted device, when it next tries to act on its access token (after expiry), is rejected and forced to log in again

- The affected user receives an in-app notification on their new device explaining what happened, including a device hint for the evicted session

## 29.3 Session record fields

- Session ID

- User ID and tenant ID

- Created at timestamp

- Last active at timestamp

- Device hint (web, Android, iOS, derived from user agent or Capacitor platform)

- IP address at creation

- Browser or device label for display (e.g., Chrome on Windows, Safari on iPhone, Elevity Hub Android app)

## 29.4 Active Sessions view
Users can see their active sessions from their profile. The view shows each session's device label, IP, creation time and last active time. A user can revoke any session explicitly. Revocation invalidates the refresh token immediately.

## 29.5 Session expiry

- Access token short-lived (typically one hour)

- Refresh token longer-lived (typically ninety days with sliding window)

- Refresh token rotates on use to limit replay risk

- A session inactive for the refresh window is auto-expired

## 29.6 Suspicious login signalling
Phase 1 includes a light-weight suspicious login detection: a login from a country outside the tenant's billing country triggers an in-app notification to the user ("New login from Singapore at 3:42 AM"). The notification includes guidance to change password immediately if it was not them. Heavier geographic restrictions are a Phase 2 feature.

## 29.7 Tenant Admin and Super Admin session visibility

- Tenant Admin sees per-user active session counts in user management, can flag users whose accounts appear to be shared

- Super Admin sees aggregate session counts per tenant, can detect tenants whose session-to-user ratios suggest abuse

## 29.8 Account lockout

- Multiple failed login attempts trigger progressive delays and eventually a temporary account lock

- Locked users receive an in-app notification; if locked while signed out, an email is sent

- Tenant Admin can manually unlock a user

## 29.9 Security baseline

- All traffic over HTTPS

- Passwords stored with bcrypt or equivalent

- Per-tenant data isolation enforced at the query layer

- Signed URLs and tokens for protected content with short expiry

- Rate limiting on authentication, password reset, signup and similar sensitive endpoints

- Brute-force protection on login

- Encrypted database backups daily

# 30. Search and Discovery
Search in Phase 1 is scoped and pragmatic. The platform does not need full-text indexing across course content; it needs fast lookup of the entities people interact with.

## 30.1 What is searchable

| **Surface** | **Searchable entities** | **Fields indexed** |
| --- | --- | --- |
| **Admin panel** | Users, Courses, Cohorts, Departments | Name, email, designation, course title |
| **Learner web and mobile** | Enrolled courses | Course title, description |
| **Instructor** | Own courses, enrolments | Course title, learner name |
| **Manager** | Team members, their enrolments | Learner name, course title |

## 30.2 Search behaviour

- Live search as the user types with debounced queries

- Tolerant of typos through prefix matching and basic fuzziness

- Results scoped automatically by role (a Manager searching users sees only their team)

- Recent searches remembered per user for quick re-access

## 30.3 Course catalog
Phase 1 does not include a learner-facing course catalog with self-enrolment. Learners see only what they have been enrolled in. The catalog screen exists in the admin panel for managing courses. A self-enrol catalog is a Phase 1.5 item once the corporate use case is stable.

# 31. Activity Logs and Audit
Activity logs capture who did what, when, on which tenant, at the granularity needed for tenant admin transparency and dispute resolution.

## 31.1 Events logged
### User and access events

- User invited, created, activated, deactivated, deleted (with who, when, and to whom)

- Role assigned, changed, removed

- Login success and failure with IP and device

- Password changes and resets

- Active session creation and eviction

### Org structure events

- Department created, edited, deleted (with affected users)

- Cohort created, edited, deleted, archived

- User added to or removed from a department or cohort

- Manager-reportee link set or removed

### Course content events

- Course created, edited, published, archived, deleted

- Module added, edited, reordered, deleted

- Lesson added, edited, reordered, deleted

- Quiz question added, edited, deleted

- Course settings changed (drip rule, completion rule, certificate rule, validity)

- Course owner or collaborator changed

### Enrolment events

- Enrolment created (course, learner, source, by whom)

- Due date set or changed

- Enrolment cancelled, unenrolled or re-enrolled

### Learner activity events

- Lesson started, completed

- Quiz attempt started, submitted with score

- Course completed

- Certificate issued, downloaded, re-issued

### Tenant configuration events

- Branding changes (logo, colour, name)

- Authentication methods toggled (password, Google)

- Notification settings changed

- Tenant settings changed

### Billing events

- Plan upgraded or downgraded

- Payment success or failure

- Trial sandbox started or ended

- Invoice generated

- Super Admin override applied

## 31.2 What is stored per log entry

- Timestamp in UTC (UI displays IST)

- Actor (user who performed the action, or system for automated actions)

- Action type

- Target entity with ID and human-readable label

- Before and after values for changes where meaningful

- IP address and user agent for security-sensitive actions

- Tenant ID

## 31.3 Log access

- Tenant Admin sees tenant-scoped logs with filtering by user, event type and date range

- Super Admin sees platform-wide logs

- Managers, instructors and learners do not have direct log access

## 31.4 Log immutability
Activity logs are append-only. No role, including Super Admin, can edit or delete log entries. This is the foundation of the audit trail and is critical for dispute resolution and compliance scenarios.

## 31.5 Log retention

- Minimum twenty-four months active retention

- Hot-queryable for the recent twelve months

- Older logs may move to cold storage but remain accessible

- Logs are not automatically deleted within the active tenant lifetime

# 32. Non-Functional Requirements
## 32.1 Performance

- Initial page load on the learner web app under 2 seconds on a typical 4G connection

- Lesson content loads under 1 second after navigation

- Video playback starts under 3 seconds from clicking Play

- Search results return under 500 ms for typical tenant sizes

- Report generation under 5 seconds for tenants under 500 users

## 32.2 Availability

- Target uptime: 99.5% in Phase 1, measured monthly

- Planned maintenance announced in advance and scheduled outside Indian business hours

- Single primary region with daily encrypted backups

## 32.3 Time zone and locale

- All timestamps stored in UTC

- All UI display in Indian Standard Time (Asia/Kolkata)

- All pricing and invoicing in Indian Rupees with the rupee symbol

- Phase 1 ships in English only; Indian English conventions

- Per-tenant and per-user time zone selection are Phase 2 items

## 32.4 Data protection

- Compliance with the Digital Personal Data Protection Act 2023 as applicable to Indian customers

- User can request export of personal data through Tenant Admin

- User can request account deletion through Tenant Admin

- Tenant Admin can request full tenant data export

- Daily encrypted backups of the database

## 32.5 Browser support

- Chrome, Edge, Safari and Firefox on the latest two stable versions

- Mobile browser support on iOS Safari and Android Chrome (latest two versions)

- No support for Internet Explorer

## 32.6 Scalability targets for Phase 1

- Up to 200 tenants on the platform

- Up to 500 users per tenant

- Up to 100 concurrent video streams across the platform

- Up to 50 concurrent quiz attempts across the platform

Beyond these numbers, the platform should still function correctly but may require infrastructure expansion.

## 32.7 Accessibility

- Interactive elements keyboard accessible

- Sensible colour contrast against backgrounds

- Form labels associated with inputs

- Screen reader compatibility on critical learner flows (lesson player, quiz attempt)

Full WCAG 2.1 AA compliance is a Phase 2 goal.

## 32.8 Email deliverability

- Domain authentication on Resend (SPF, DKIM, DMARC) configured before go-live

- Bounce and complaint webhook handling implemented from day one even for the small email volume

- Hard bounces mark user emails as undeliverable; tenant admin alerted

## 32.9 Security baseline
See Section 29.9 for the security baseline.

# 33. Out of Scope for Phase 1
This section catalogues features and capabilities that are deliberately not in Phase 1. Listing them explicitly prevents scope creep.

## 33.1 Authentication and identity

- Phone-based identity and SMS-based onboarding or password reset

- Single sign-on via SAML or OIDC

- Microsoft sign-in (Office 365)

- HRMS integration for user sync

- Directory sync via SCIM

- Multi-factor authentication

## 33.2 Course building and content

- SCORM or xAPI content import

- Assignment submissions with file upload and manual grading

- Live virtual classroom sessions

- Discussion forums or learner-to-learner chat

- Course versioning with snapshots

- AI-assisted course generation

- Captions, transcripts and translations on video

- Content downloads (videos, PDFs, audio, image galleries)

- Short text and other free-form quiz question types

- Random selection of N questions from a larger pool

## 33.3 Advanced learning paths

- Multi-course learning paths and tracks

- Prerequisites between courses

- Branching scenarios and adaptive learning

- Gamification (badges, leaderboards, points)

## 33.4 Org structure

- Sub-departments or teams within departments

- Job role-based enrolment rules

- Multiple managers per learner

- Matrix reporting structures

## 33.5 Reporting and analytics

- Custom report builder

- Scheduled report emails

- Data warehouse export or BI tool integration

- Skill matrix and competency tracking

## 33.6 Notifications

- Mobile push notifications

- SMS notifications

- WhatsApp notifications

- Quiet hours and per-user notification scheduling

- Custom email templates

## 33.7 Branding and white-label

- Custom domain per tenant

- Removal of Elevity Hub branding from learner footer

- Custom certificate templates beyond logo, colour and signatory

- Per-tenant white-labelled mobile apps

- Tenant-owned email sending domain

## 33.8 Mobile

- Admin, manager and instructor functions on mobile

- Offline content download and sync

- Push notifications

- Demo workspace access inside the Capacitor app

## 33.9 Catalog and commerce

- Learner-facing course catalog with browse and self-enrol

- Selling courses to individual end customers

- Coupon codes and promotional pricing

- Affiliate or referral programmes

## 33.10 API and integration

- Public REST API for third-party integration

- Webhooks for event subscription

- Zapier or Make integrations

- LTI 1.3 support

## 33.11 Drip and scheduling

- Business-day-only unlocks

- Time-of-day precision on unlocks

- Per-learner schedule overrides

- Branching schedules based on quiz performance

# 34. Standalone Clone Considerations
Elevity Hub is being built so that the core learning engine can also serve as the foundation for a future standalone product: a platform where individual creators or training businesses sell paid courses to end customers. This section captures what Phase 1 must do, and must not do, to keep that future path open.

## 34.1 What must be reused without modification

- Course, module and lesson model

- All eight lesson content types

- Quiz engine with question authoring, attempt lifecycle and scoring

- Enrolment data model

- Drip and unlock rules

- Completion logic

- Certificate engine

- Lesson player on web, PWA and mobile

- Video pipeline and player

- Notifications framework (channels expandable later)

## 34.2 What will be replaced or removed in the clone

- Departments - no organisational hierarchy in a creator product

- Cohorts - replaced with optional batch concepts for paid cohort-based courses

- Manager role and dashboard - not applicable

- Compliance and due dates - replaced with optional course deadlines for paid cohorts

- Bulk department enrolment - replaced with checkout-driven enrolment

- Manual invoicing - replaced fully by self-serve commerce

## 34.3 What will be added in the clone

- Public course catalog with browse, filter and search

- Public course landing pages with sales-style content

- Checkout flow for individual learners

- Coupon codes and promotional pricing

- Affiliate and referral tracking

- Creator earnings dashboard and payout management

- Course reviews and ratings

## 34.4 Architectural implications for Phase 1

- Course, module, lesson and quiz models must not have hard-coded references to corporate concepts (no required department field on course, no manager required on user)

- Enrolment must accept any source type, with corporate sources being one variant among many

- Branding must be tenant-scoped from day one, even if minimal

- The lesson player must be a self-contained component embeddable in different shell apps

- Certificate templates must accept a tenant context without baking in corporate-specific text

## 34.5 Decisions deferred
Several decisions about the standalone product are deferred to when that product is started:

- Whether the clone uses multi-tenant subdomains per creator or a single-tenant storefront

- Whether the clone shares Elevity Hub domain paths or uses a separate brand

- Whether the clone shares the database with the corporate product or runs separately

- Pricing model for the clone (subscription for creators, revenue share, or both)

The constraint on Phase 1 is only that none of these future decisions should be foreclosed by Phase 1 choices.

# 35. Phase 2 Candidates
Phase 2 scope will be defined once Phase 1 is in market with the first ten paying tenants. The list below represents the strong candidates based on customer signal and competitive context at PRD sign-off.

## 35.1 High-priority Phase 2 items

- Phone-based identity with SMS-based onboarding and password reset

- SSO via SAML

- Microsoft sign-in (Office 365)

- HRMS integration starting with one Indian vendor (likely Greytip or Keka)

- Assignment submissions with file upload and manual grading

- Mobile push notifications

- Custom certificate templates per course

- Job role-based enrolment rules

- Public course catalog and self-enrolment

- Course versioning with snapshots

- Scheduled and emailed reports

## 35.2 Mid-priority Phase 2 items

- Short text and other free-form quiz question types

- Random selection of questions from a larger pool

- Per-cohort schedule overlays on a single course

- Per-learner due date overrides

- Quiet hours and per-user notification scheduling

- Custom email templates per tenant

- Multi-language support starting with Hindi

- Per-tenant time zone selection

- Bandwidth quotas and metering

- Multi-factor authentication for Tenant Admin and Super Admin

## 35.3 Beyond Phase 2

- AI-powered course generation from raw materials

- Skill matrix and competency tracking

- Adaptive learning paths based on quiz performance

- Public API and webhooks

- LTI 1.3 integration

- Standalone paid-course product launch

- Per-tenant white-labelled mobile app builds (Enterprise add-on)

- Custom domains per tenant

# 36. Glossary

| **Term** | **Definition** |
| --- | --- |
| **Tenant** | A corporate customer workspace on Elevity Hub, isolated from other tenants and addressed by a subdomain |
| **Tenant Admin** | The role with full control of a tenant workspace, including course authoring |
| **Super Admin** | The Code Buster platform owner role, sitting outside any tenant |
| **Workspace picker** | Post-authentication UI shown when a credential matches user records in more than one tenant |
| **Central login** | elevityhub.com/login - the cross-tenant login surface |
| **Tenant subdomain login** | acme.elevityhub.com/login - the per-tenant login surface |
| **Cohort** | A manually assembled, named group of users used for targeted enrolment |
| **Department** | A tenant-defined organisational unit, flat in Phase 1 |
| **Course** | The top-level learning unit; what a learner is enrolled in |
| **Module** | A logical grouping of lessons inside a course |
| **Lesson** | A single unit of content; one of eight supported types |
| **Drip rule** | Course-level setting (one of five) that controls how lessons unlock |
| **Enrolment** | The link between a user and a course, carrying progress and due date |
| **Quiz** | An assessment lesson with one or more questions and a pass mark |
| **Validity period** | Optional course-level expiry after which a certificate becomes invalid |
| **Demo workspace** | demo.elevityhub.com - the public learner demo, no signup required |
| **Self-try sandbox** | A 24-hour admin sandbox with a disposable readable subdomain |
| **PWA** | Progressive Web App - an installable web app surface with per-tenant manifest |
| **Activity log** | Append-only record of administrative, content and learner events |
| **Session** | An authenticated user session, capped at three concurrent per user |
| **Plan config** | Central configuration of plan attributes (user cap, storage, price) changeable platform-wide |

**End of Document**

*Elevity Hub - Product Requirements Document, Version 2.0*

*Code Buster, Ahmedabad - June 2026*

Elevity Hub  -  PRD v2.0  -  Page   -  Confidential - Code Buster
