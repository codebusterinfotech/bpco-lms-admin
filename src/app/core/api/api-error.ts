// src/app/core/api/api-error.ts
import { HttpErrorResponse } from '@angular/common/http';

/** Backend structured error envelope: { statusCode, code, message, details?, requestId } */
export interface ApiErrorBody {
  statusCode?: number;
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
  requestId?: string;
}

/** Normalise any thrown value (HttpErrorResponse, app error, unknown) to a code + message. */
export function apiError(err: unknown): ApiErrorBody {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') return unwrap(body as Record<string, unknown>, err.status);
    return {
      statusCode: err.status,
      code: 'INTERNAL_ERROR',
      message: typeof body === 'string' && body ? body : err.message,
    };
  }
  if (err && typeof err === 'object' && 'code' in err) {
    return unwrap(err as Record<string, unknown>);
  }
  return { code: 'INTERNAL_ERROR', message: 'Something went wrong.' };
}

/**
 * Backend error envelopes nest the real error under `code` or `error`
 * (e.g. `{ message: 'An unexpected error occurred.', code: { code, message } }`).
 * Surface the specific code + message rather than the generic top-level fallback.
 */
function unwrap(body: Record<string, unknown>, status?: number): ApiErrorBody {
  const nested = (body['code'] ?? body['error']) as
    | { code?: string; message?: string }
    | string
    | undefined;
  if (nested && typeof nested === 'object') {
    return {
      statusCode: (body['statusCode'] as number) ?? status,
      code: nested.code ?? 'INTERNAL_ERROR',
      message: nested.message ?? (body['message'] as string),
      details: body['details'] as Record<string, unknown> | undefined,
      requestId: body['requestId'] as string | undefined,
    };
  }
  return body as ApiErrorBody;
}
