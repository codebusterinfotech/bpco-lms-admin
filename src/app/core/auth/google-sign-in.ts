// SW22 Google sign-in in the admin app.
//
// The build setting `environment.googleSignIn`. It is false in the builds of this client copy
// (`environment.single.ts`, `.staging.ts`, `.prod.ts`): the sign-in page then has no
// "Continue with Google" button and its texts do not speak of Google. People of the admin app
// sign in with their password; learners come from the client's app.
// true = the normal product, and that is what the test suites run (`environment.ts`).
import { environment } from '../../../environments/environment';

/** Whether the sign-in page offers Google. `configured` is passed in by tests. */
export function googleSignIn(configured: boolean = environment.googleSignIn): boolean {
  return configured === true;
}
