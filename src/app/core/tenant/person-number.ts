// SW53 the name of a person's number on the admin screens.
//
// The build setting `environment.personNumberLabel`. The builds of this client copy call it
// "Karyakar number"; the value is the same field (`employeeId`), and SSO finds a person by it.
// null = "Employee ID", the normal product, and that is what the test suites run (`environment.ts`).
import { environment } from '../../../environments/environment';

/** The label of the field, e.g. "Employee ID". */
export function personNumberLabel(): string {
  return environment.personNumberLabel ?? 'Employee ID';
}

/** The same name inside a sentence, e.g. "employee ID". */
export function personNumberText(): string {
  const label = personNumberLabel();
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/** Help under the field, only where the client's app signs people in with this number. */
export function personNumberHelp(): string | null {
  return environment.personNumberLabel ? "The person signs in from the client's app with this number. Without it they cannot sign in there." : null;
}
