// src/app/core/api/skip-error-toast.ts
import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Set on a request whose screen shows its own error message, so no second (global) toast appears. */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

/** OP213: `ownMessage` = the caller shows its own error line, so the request skips the global toast. */
export interface OwnMessage {
  ownMessage?: boolean;
}

/** The request context for a call that may show its own message (OP213; same idea as LF30). */
export function ownMessageContext(opts: OwnMessage = {}): HttpContext {
  return new HttpContext().set(SKIP_ERROR_TOAST, !!opts.ownMessage);
}
