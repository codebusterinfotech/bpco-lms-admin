// e2e-real/fixtures.ts
//
// Test data written by elevity-hub-api `npm run e2e:seed`, plus helpers that
// talk to the real API through the admin dev-server proxy.
import { APIRequestContext, request } from '@playwright/test';
import { createHash, createHmac, randomUUID } from 'crypto';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { generate } from 'otplib';

export interface E2eFixtures {
  tenant: string;
  other: string;
  users: Record<'admin' | 'plain' | 'twofa' | 'otherAdmin' | 'newbie' | 'multiAdmin', { email: string; password: string }>;
  invites: { existing: string; fresh: string };
}

export const fx: E2eFixtures = JSON.parse(
  readFileSync(resolve(process.env['E2E_FIXTURES'] ?? './e2e-fixtures.json'), 'utf-8'),
);

const PORT = Number(process.env['E2E_PORT'] ?? 4200);

/** Admin app URL on a workspace, e.g. http://e2eco.localtest.me:4200/admin/login */
export const adminUrl = (path = '', tenant = fx.tenant) => `http://${tenant}.localtest.me:${PORT}/admin${path}`;

/** A fresh API client (own cookie jar) on a workspace origin. */
export async function apiClient(tenant = fx.tenant): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `http://${tenant}.localtest.me:${PORT}`,
    extraHTTPHeaders: { 'X-Client-Platform': 'web' },
  });
}

/** API client already signed in (password only; the user must not have 2FA yet). */
export async function signedInClient(email: string, password: string, tenant = fx.tenant): Promise<APIRequestContext> {
  const api = await apiClient(tenant);
  const res = await api.post('/api/v1/auth/login', { data: { email, password } });
  if (!res.ok()) throw new Error(`login failed: ${res.status()} ${await res.text()}`);
  return api;
}

/** Turns 2FA on for a user through the real API. Returns the seed and backup codes. */
export async function enrolTwoFactor(
  email: string,
  password: string,
  tenant = fx.tenant,
): Promise<{ secret: string; recoveryCodes: string[] }> {
  const api = await signedInClient(email, password, tenant);
  const setup = await (await api.post('/api/v1/auth/2fa/setup', { data: { password } })).json(); // SEC54: needs the password
  const enable = await api.post('/api/v1/auth/2fa/enable', { data: { code: await generate({ secret: setup.secret }) } });
  if (!enable.ok()) throw new Error(`enable failed: ${enable.status()} ${await enable.text()}`);
  const { recoveryCodes } = await enable.json();
  await api.dispose();
  return { secret: setup.secret, recoveryCodes };
}

/**
 * LF82: a course needs a category. Id of the seeded "Test category" (e2e-seed), else any category,
 * else one made now (admins only; instructors can list but not create).
 */
export async function testCategoryId(api: APIRequestContext): Promise<string> {
  const list = await api.get('/api/v1/admin/categories');
  if (!list.ok()) throw new Error(`categories failed: ${list.status()} ${await list.text()}`);
  const items = (await list.json()).items as Array<{ id: string; name: string }>;
  const found = items.find((c) => c.name === 'Test category') ?? items[0];
  if (found) return found.id;
  const made = await api.post('/api/v1/admin/categories', { data: { name: 'Test category' } });
  if (!made.ok()) throw new Error(`category create failed: ${made.status()} ${await made.text()}`);
  return (await made.json()).id;
}

/** Id of a member in the workspace, looked up through the admin API. */
export async function memberId(adminApi: APIRequestContext, email: string): Promise<string> {
  const res = await (await adminApi.get(`/api/v1/users?q=${encodeURIComponent(email)}&pageSize=50`)).json();
  const items = res.items as Array<{ id: string; email: string }>;
  const found = items.find((u) => u.email === email);
  if (!found) throw new Error(`member ${email} not found`);
  return found.id;
}

/**
 * A throwaway admin who is also a manager, made through the real API for this run. My Team,
 * Team Roster and Enrol team need the manager role (OP221), and the seeded admin has none;
 * specs never give seeded users new roles (CI order).
 */
export async function makeAdminManager(label: string): Promise<{ email: string; password: string }> {
  const user = { email: `${label}.${Date.now()}@e2eco.test`, password: 'Manager@12345' };
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const res = await api.post('/api/v1/users', {
    data: { email: user.email, name: `${label} Admin Manager`, roles: ['tenant_admin', 'manager'], password: user.password, mustChangePassword: false },
  });
  if (!res.ok()) throw new Error(`user create failed: ${res.status()} ${await res.text()}`);
  await api.dispose();
  return user;
}

/**
 * Test-only key for the signed internal API ("keyId:secret"). The test API is
 * started with the same value in INTERNAL_KEYS_FROM_MARKETING (CI: workflow env).
 */
const INTERNAL_KEY = process.env['E2E_INTERNAL_KEY'] ?? 'mk-e2e-ui:e2e-ui-internal-secret-0123456789abcdef';

/**
 * A signed POST to /api/v1/internal/*, the way the marketing API makes it
 * (BP-2.1; same scheme as elevity-hub-api src/common/internal-signing.ts).
 */
async function postInternal(path: string, body: object): Promise<void> {
  const [keyId, secret] = [INTERNAL_KEY.slice(0, INTERNAL_KEY.indexOf(':')), INTERNAL_KEY.slice(INTERNAL_KEY.indexOf(':') + 1)];
  const raw = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const requestId = randomUUID();
  const canonical = ['POST', path, timestamp, requestId, createHash('sha256').update(raw).digest('hex')].join('\n');
  const api = await request.newContext({ baseURL: `http://localhost:${PORT}` });
  const res = await api.post(path, {
    data: raw,
    headers: {
      'Content-Type': 'application/json',
      'x-elevity-key-id': keyId,
      'x-elevity-timestamp': timestamp,
      'x-elevity-request-id': requestId,
      'x-elevity-signature': createHmac('sha256', secret).update(canonical).digest('hex'),
    },
  });
  if (!res.ok()) throw new Error(`${path} failed: ${res.status()} ${await res.text()}`);
  await api.dispose();
}

/** Workspace id, read from /me as that workspace's admin (works even while paused). */
export async function workspaceId(tenant: string, adminEmail: string, adminPassword: string): Promise<string> {
  const api = await signedInClient(adminEmail, adminPassword, tenant);
  const me = await (await api.get('/api/v1/me')).json();
  await api.dispose();
  return (me.tenant?.id ?? me.tenantId) as string;
}

/** Pause / suspend / reactivate a workspace through the signed internal API (BP-1.7, BP-2.2). */
export async function setWorkspaceStatus(id: string, body: { status: string; reason?: string; endsAt?: string }): Promise<void> {
  await postInternal(`/api/v1/internal/workspaces/${id}/status`, body);
}

/** Set a workspace's limits / flags through the signed internal API (BP-1.8, BP-2.2). null = no limit. */
export async function setWorkspaceLimits(
  id: string,
  body: { maxUsers?: number | null; storageGb?: number | null; features?: Record<string, boolean> },
): Promise<void> {
  await postInternal(`/api/v1/internal/workspaces/${id}/limits`, body);
}

/**
 * A small valid PDF with `pages` blank pages, built in code (offsets computed, so pdf.js
 * needs no repair). Specs use this instead of a file on disk, so they run the same on
 * any machine, CI included (LF62).
 */
export function makePdf(pages = 1): Buffer {
  const objs: string[] = [];
  const kids = Array.from({ length: pages }, (_, i) => `${3 + i} 0 R`).join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`);
  for (let i = 0; i < pages; i++) objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>');
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
