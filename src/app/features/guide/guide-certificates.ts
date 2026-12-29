// src/app/features/guide/guide-certificates.ts
// SW56: the guide of a workspace without certificates (build setting `environment.certificates` off).
// The guide itself is written once, for the normal product; here the certificate topic, recipe, fixes,
// glossary word and menu card are left out, and the few sentences that name certificates are shortened.
// guide-certificates.spec.ts fails when a new text names certificates and is not handled here.
import { certificatesShown } from '../../core/tenant/certificates';

/** Ids and keys of the parts that are only about certificates. */
const PARTS = new Set(['certificates', 'signatory', 'certificate-waiting', 'cert-name-wrong', '/settings/certificates']);

/** Words in other texts: [as written, without certificates]. */
export const GUIDE_OFF_PHRASES: readonly (readonly [string, string])[] = [
  ['validity, what learners see after access ends, and the certificate. See ((drip)) and ((certificates)).', 'validity, and what learners see after access ends. See ((drip)).'],
  ["change the owner or collaborators, set the certificate's custom title, subtitle or signatory, or delete the course", 'change the owner or collaborators, or delete the course'],
  ['progress, completion, overdue learners and certificates, with downloads', 'progress, completion and overdue learners, with downloads'],
  ['Your notices, such as a certificate waiting for you.', 'Your notices.'],
  ['**Delivery & certificate:**', '**Delivery:**'],
  [' Certificates already issued are never affected.', ''],
];

const isPart = (v: unknown): boolean => {
  if (typeof v === 'string') return PARTS.has(v);
  const o = v as { id?: string; key?: string; route?: string } | null;
  return !!o && typeof o === 'object' && [o.id, o.key, o.route].some((x) => !!x && PARTS.has(x));
};

function strip(v: unknown): unknown {
  if (typeof v === 'string') return GUIDE_OFF_PHRASES.reduce((t, [from, to]) => t.replace(from, to), v);
  if (Array.isArray(v)) return v.filter((x) => !isPart(x)).map(strip);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => !PARTS.has(k)).map(([k, x]) => [k, strip(x)]));
  return v;
}

/** Guide data as this workspace shows it. */
export function forCertificates<T>(data: T, shown: boolean = certificatesShown()): T {
  return shown ? data : (strip(data) as T);
}
