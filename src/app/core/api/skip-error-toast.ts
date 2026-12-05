// src/app/core/api/skip-error-toast.ts
import { HttpContextToken } from '@angular/common/http';

/** Set on a request whose screen shows its own error message, so no second (global) toast appears. */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
