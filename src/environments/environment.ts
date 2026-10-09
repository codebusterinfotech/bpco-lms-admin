// src/environments/environment.ts — local dev (default)
export const environment = {
  production: false,
  /** Main domain the workspaces live under (DEC-32): <name>.localtest.me, app.localtest.me. */
  appDomain: 'localtest.me',
  apiBaseUrl: '/api/v1',
  enableMockApi: false, // Module 1: backend auth endpoints live — use the real API
};
