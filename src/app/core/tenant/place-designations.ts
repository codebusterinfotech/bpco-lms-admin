// SW48 designations by place in the admin app.
//
// The build setting `environment.placeDesignations`. It is true in the builds of this client copy
// (`environment.single.ts`, `.staging.ts`, `.prod.ts`): the menu item "Designations" and the tab of
// the same name on a person's page. The company's places and designations are in its database only.
// false = the normal product, and that is what the test suites run (`environment.ts`).
import { environment } from '../../../environments/environment';

/** Whether the screens for designations by place are shown. `configured` is passed in by tests. */
export function placeDesignations(configured: boolean = environment.placeDesignations): boolean {
  return configured === true;
}
