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
  users: Record<'admin' | 'plain' | 'twofa' | 'otherAdmin' | 'newbie', { email: string; password: string }>;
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
