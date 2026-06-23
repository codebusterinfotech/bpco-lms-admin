# Team Coordination

**Two developers, three repos, three documentation packets. This doc explains the structure.**

---

## Who owns what

| Repo | Owned by | What they do |
|------|----------|--------------|
| `elevity-hub-api` | **Main developer** | NestJS backend: all module APIs, data layer, tenant provisioning, jobs |
| `elevity-hub-admin` | **Main developer** | Angular admin UI: tenant admin, course builder, quiz builder, user management |
| `elevity-hub-learner` | **Part-time developer** | Angular learner UI: home, courses, lesson player, profile |
| `elevity-hub-infra` | **Main developer** | Nginx, deploy scripts |

Main developer manages 3 repos; part-time developer manages 1.

---

## Documentation packets per repo

Each repo gets its own scoped documentation packet:

| Packet | Goes into | Contains |
|--------|-----------|----------|
| **Backend packet** | `elevity-hub-api/docs/` (and `elevity-hub-infra/docs/`) | Backend setup, schema, backend-side patterns. NO frontend content. |
| **Admin UI packet** | `elevity-hub-admin/docs/` | Admin Angular setup, design tokens (navy/electric blue), API contract for admin UI only. NO backend internals, NO learner content. |
| **Learner UI packet** | `elevity-hub-learner/docs/` | Learner Angular setup, design tokens (warm orange/teal), API contract for learner UI only. NO backend internals, NO admin content. |

**Why three packets, not one shared packet:** Each AI agent (Claude Code, Cursor, etc.) loads docs from its own repo. Scoping per-repo prevents the AI from generating code outside its lane — backend AI won't try to build Angular components, learner AI won't try to build admin screens.

**The main developer reads two packets** (backend + admin UI) because he owns two code-bearing repos. Each repo has its own scoped docs.

---

## The contract between developers

**The API is the contract.** Backend defines it; admin UI and learner UI consume it.

Backend publishes an OpenAPI spec (`openapi.json`) generated automatically from NestJS Swagger decorators. Each frontend repo generates its own TypeScript client from that spec.

```
Backend defines endpoint
   ↓
Backend builds + exports openapi.json
   ↓
Admin UI regenerates its api-client/ folder
Learner UI regenerates its api-client/ folder
   ↓
Both UIs use typed methods
```

If the contract changes, regeneration catches it as a TypeScript error in each frontend. Neither can drift silently.

---

## How to communicate

### Daily sync (15 min, Mon–Fri)

- What did you finish yesterday?
- What are you doing today?
- What's blocking you?

Both developers attend. Vivek attends.

### The Vivek broadcast rule

When the API contract changes mid-week, **Vivek is the broadcaster**. Main dev tells Vivek; Vivek tells part-time dev (and vice versa for less common cases). This prevents the part-timer from being surprised by a contract change while heads-down in their AI session.

For trivial additions (new optional field), the dev just regenerates next time they pull. For breaking changes (renamed field, removed endpoint), the affected dev must regenerate immediately and update calling code.

### Asynchronous questions

- **#elevity-backend** — main dev's questions, API design discussion
- **#elevity-admin-ui** — admin UI implementation questions
- **#elevity-learner-ui** — learner UI implementation questions
- **#elevity-general** — anything cross-cutting, design pushback, decisions

---

## What happens when contracts change

### Adding a new endpoint (non-breaking)

1. Main dev codes endpoint in `elevity-hub-api`
2. Main dev runs `npm run openapi:export` → updated `openapi.json`
3. Commits + pushes
4. Tells Vivek in daily sync
5. Affected UI dev(s) regenerate client when they need the endpoint

No urgency. No coordination needed beyond the daily sync mention.

### Adding a new field to a response (non-breaking)

Same as above. The field is optional in TypeScript. UIs ignore it until they need it.

### Renaming a field or endpoint (breaking)

1. Main dev decides on the rename
2. **Pings Vivek BEFORE coding it.** Vivek pings affected UI dev(s).
3. Coordinate a time window — usually next morning.
4. Main dev codes the change, pushes `openapi.json`.
5. Affected UI dev pulls + regenerates client. TypeScript errors point to every place that needs updating.
6. UI dev fixes + commits. Confirms in daily sync.

**Rule:** never break the contract on a Friday afternoon. Always early in the week.

### Adding a new module entirely

Vivek sends three module packets (one for backend, one for admin UI, one for learner UI). Each dev drops their packet into the correct repo's `docs/modules/<n>-<name>/` folder. Specifics in each module's packet.

---

## When the UI devs are ahead of the backend

In the first few days of Phase 0 (and every new module's first day), the backend won't have endpoints ready. UI devs shouldn't sit idle.

**Strategies:**

1. **Build screens against mock data.** Use static JSON fixtures (`assets/fixtures/`) with a temporary `MockApiService`. Replace with the generated client once endpoints exist.

2. **Build the design system first.** Layouts, design tokens, shared components. No API needed.

3. **Build component shells.** Each major component can be built with placeholder content; wire to real data later.

The rule: **frontend should NEVER block on backend.** There's always design or scaffolding work to do.

---

## When the UI devs are behind the backend

Backend is ready, UI isn't. More common in weeks 3–4 (course engine).

**Strategies:**

1. **Main dev demos the API via Swagger UI** (`/api/docs`) to unblock UI devs' understanding.

2. **Vivek prioritizes screens.** Critical-path screens ship first; secondary screens slip a day or two.

3. **Main dev helps on frontend if his backend is ahead of schedule.** Quick frontend wins (auth interceptor, routing skeleton) unblock UI devs without losing context.

---

## Decision authority

| Decision | Who decides |
|----------|-------------|
| API contract shape | Main dev, in line with module spec from Vivek |
| Database schema | Locked in v2 — no devs change it without Vivek approval |
| UI/UX choices not specified in HTML mockups | Vivek |
| Visual polish (animations, exact font weights) | Whoever's building it, in line with design tokens |
| Tech stack changes | Vivek only, after discussion |
| Feature scope changes | Vivek only |

If you disagree with a Vivek decision, push back — but only Vivek can change it.

---

## Cadence over the 6 weeks

| Week | Main dev (backend) | Main dev (admin UI) | Part-time dev (learner UI) |
|------|-------------------|---------------------|---------------------------|
| 1 | Phase 0 + auth API | Phase 0 + admin login screens | Phase 0 + learner login screens |
| 2 | Users/depts/cohorts API + tenant settings | User mgmt + dept screens + tenant settings | Learner home + my courses (mock data) |
| 3 | Course engine API (heavy) | Course builder UI | Course detail + lesson player shells |
| 4 | Course engine continued + quiz engine | Quiz builder UI | All 8 lesson type players |
| 5 | Enrolment + progress + compliance + notifications | Admin enrolment + reports stubs | Player polish + profile + notifications |
| 6 | Integration + bug fixes + deployment | Integration + bug fixes | Integration + bug fixes |

Priorities can shift but the arc is fixed. Slippage → Vivek triages together with both devs.

---

## If you're stuck

Order of escalation:

1. Check `CLAUDE.md` in your repo root
2. Check your repo's `docs/` (your scoped packet)
3. Ask your AI agent to research (Claude Code grep + read docs)
4. Ask Vivek
5. Ask the other developer (only if cross-domain)

The single most expensive mistake is silent struggle. If stuck >2 hours, ask. Even if it feels dumb.

---

*Communication is cheap; debugging tangled coordination is expensive. Over-communicate, especially week 1.*
