// e2e-real/fixtures.ts
//
// Test data written by elevity-hub-api `npm run e2e:seed`, plus helpers that
// talk to the real API through the admin dev-server proxy.
import { APIRequestContext, request } from '@playwright/test';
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
  const setup = await (await api.post('/api/v1/auth/2fa/setup')).json();
  const enable = await api.post('/api/v1/auth/2fa/enable', { data: { code: await generate({ secret: setup.secret }) } });
  if (!enable.ok()) throw new Error(`enable failed: ${enable.status()} ${await enable.text()}`);
  const { recoveryCodes } = await enable.json();
  await api.dispose();
  return { secret: setup.secret, recoveryCodes };
}

/** Id of a member in the workspace, looked up through the admin API. */
export async function memberId(adminApi: APIRequestContext, email: string): Promise<string> {
  const res = await (await adminApi.get(`/api/v1/users?q=${encodeURIComponent(email)}&pageSize=50`)).json();
  const items = res.items as Array<{ id: string; email: string }>;
  const found = items.find((u) => u.email === email);
  if (!found) throw new Error(`member ${email} not found`);
  return found.id;
}

/** Test-only super admin token: the test API is started with the same value (CI: workflow env). */
const SUPERADMIN_TOKEN = process.env['E2E_SUPERADMIN_TOKEN'] ?? 'e2e-superadmin-token';

/** Workspace id, read from /me as that workspace's admin (works even while paused). */
export async function workspaceId(tenant: string, adminEmail: string, adminPassword: string): Promise<string> {
  const api = await signedInClient(adminEmail, adminPassword, tenant);
  const me = await (await api.get('/api/v1/me')).json();
  await api.dispose();
  return (me.tenant?.id ?? me.tenantId) as string;
}

/** Pause / suspend / reactivate a workspace through the super admin endpoint (BP-1.7). */
export async function setWorkspaceStatus(id: string, body: { status: string; reason?: string; endsAt?: string }): Promise<void> {
  const api = await request.newContext({ baseURL: `http://localhost:${PORT}` });
  const res = await api.post(`/api/v1/superadmin/tenants/${id}/status`, {
    data: body,
    headers: { 'X-Superadmin-Token': SUPERADMIN_TOKEN },
  });
  if (!res.ok()) throw new Error(`status change failed: ${res.status()} ${await res.text()}`);
  await api.dispose();
}

/** Set a workspace's limits / flags through the super admin endpoint (BP-1.8). null = no limit. */
export async function setWorkspaceLimits(
  id: string,
  body: { maxUsers?: number | null; storageGb?: number | null; features?: Record<string, boolean> },
): Promise<void> {
  const api = await request.newContext({ baseURL: `http://localhost:${PORT}` });
  const res = await api.post(`/api/v1/superadmin/tenants/${id}/limits`, {
    data: body,
    headers: { 'X-Superadmin-Token': SUPERADMIN_TOKEN },
  });
  if (!res.ok()) throw new Error(`limits change failed: ${res.status()} ${await res.text()}`);
  await api.dispose();
}
