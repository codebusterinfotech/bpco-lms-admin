import { CanDeactivateFn } from '@angular/router';

/** A component that can veto in-app navigation while it has unsaved/in-flight work. */
export interface HasPendingChanges {
  /** Return true to allow leaving, or false / a confirm() result to block. */
  canDeactivate(): boolean | Promise<boolean>;
}

/**
 * Blocks route navigation while the active component reports pending changes
 * (e.g. a media upload still in flight in the course builder). The component
 * decides what to prompt; this guard just defers to it.
 */
export const pendingChangesGuard: CanDeactivateFn<HasPendingChanges> = (component) =>
  component?.canDeactivate ? component.canDeactivate() : true;
