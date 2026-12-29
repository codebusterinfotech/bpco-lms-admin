// src/environments/environment.single.ts: local dev as the one workspace (SW1, `npm run dev`).
// Open http://localhost:4200/admin/login; the API needs SINGLE_WORKSPACE=bpco in its .env.
export const environment = {
  production: false,
  /** Main domain the workspaces live under (DEC-32): <name>.localtest.me, app.localtest.me. */
  appDomain: 'localtest.me',
  /**
   * SW1 single-workspace mode (client copy): the one workspace's name, the same as the API's
   * SINGLE_WORKSPACE. Then every address is that workspace and there is no central sign-in,
   * picker or "Switch workspace". null = the normal product (workspace from the address).
   */
  singleWorkspace: 'bpco' as string | null,
  /**
   * SW4 client branding: the client's name for the screens (next to the logo, in the browser tab, as
   * the phone app name). Its image files come from `brand/bpco/` (see angular.json).
   * null = ElevityHub, the normal product.
   */
  brandName: 'BPCO' as string | null,
  /**
   * SW22 Google sign-in: false = the sign-in page has no "Continue with Google" button and its texts
   * do not speak of Google (this client copy: people sign in with a password here, learners come
   * from the client's app). true = the normal product, with the button.
   */
  googleSignIn: false as boolean,
  /**
   * SW48 designations by place: true = the menu item and the person's tab "Designations" (this client
   * copy: one person can hold designations in several mandals). false = the normal product.
   */
  placeDesignations: true as boolean,
  /**
   * SW53 the name of a person's number (the field Employee ID): 'Karyakar number' in this client copy,
   * where SSO finds people by it. null = "Employee ID", the normal product.
   */
  personNumberLabel: 'Karyakar number' as string | null,
  /**
   * SW56 certificates: false = no screen, number, notice or help text of the admin app names certificates
   * (this client copy: certificates are off for the workspace). true = the normal product.
   * Read through core/tenant/certificates.ts.
   */
  certificates: false as boolean,
  apiBaseUrl: '/api/v1',
  enableMockApi: false, // Module 1: backend auth endpoints live — use the real API
};
