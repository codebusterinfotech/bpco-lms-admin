// src/app/features/guide/content/certificates.ts
// OP97 topic h "Certificates". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Checked in code: certificates-settings (template fields and limits, signatories, banners), signatory
// modal (PNG, 800 x 400 px, live size limit), API certificate-layout.ts (one design), certificate-issuer
// (issued on course completion when issues_certificate; course override signatory, else default; waiting
// without one; re-issue keeps ID and issue date; revoke permanent, PDF deleted, no learner notice),
// certificate-requests (admin email, learner "being prepared"), certificate-retry (daily),
// certificate-id.service.ts (CERT-PREFIX-YEAR-8 chars), course settings Certificate section.
// OP155 (user 1a, 2a): the unused "On quiz pass" trigger and certificate quiz were removed; Preview and
// Download in the issuance report are for admins only.
import { GuideTopicContent } from '../guide.types';

export const CERTIFICATES: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Add a signatory', text: '`Settings › Certificates`: click [[Add signatory]], add the name, designation and (optional) signature, and tick **Set as default signatory**.', section: 'signatories', linkText: 'Signatories' },
        { title: 'Set the template', text: 'Set the certificate title and brand colour in **Template**, then [[Save template]].', section: 'certificate', linkText: 'The certificate' },
        { title: 'Turn it on per course', text: 'In each course, **Settings** tab › Certificate: keep **Issue a certificate on course completion** on.', section: 'course', linkText: 'Per-course settings' },
      ],
    },
  ],
  sections: [
    {
      id: 'certificate',
      title: 'The certificate',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'Every certificate in your workspace uses one design: your logo (from `Settings › General`), the title, the learner\'s name, the course, the date, the {{signatory}} and a QR code to verify it.',
            '**Template** (`Settings › Certificates`): **Certificate title** (up to 120 characters), **Subtitle** and **Secondary line** (optional, up to 200), and **Brand colour**. **Live preview** shows the last saved template with sample data.',
            '**Certificate ID:** for example CERT-ACME-2026-7KQ2M9XP. Anyone can check it on the public verify page, or by scanning the QR code.',
          ],
        },
        { kind: 'cards', items: [{ icon: 'award', name: 'Certificates', route: '/settings/certificates', roles: ['admin'], text: 'The template, the default signatory and the list of signatories.' }] },
      ],
    },
    {
      id: 'signatories',
      title: 'Signatories',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'The **default signatory** signs every certificate unless a course chooses another.',
            '[[Add signatory]]: full name and designation (printed exactly as entered) and an optional signature image: PNG only, at most 800 × 400 pixels, within the size limit shown.',
            'A signatory\'s ⋮ menu: [[Edit]], [[Make default]], [[Archive]]. Archived signatories stop signing new certificates; certificates already issued keep their signature. To archive the default, make someone else the default first.',
          ],
        },
      ],
    },
    {
      id: 'issued',
      title: 'When a certificate is issued',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'When a learner completes all the required lessons of a course that gives a certificate.',
            '**No default signatory?** The certificate waits. Admins get an email, learners see "Your certificate is being prepared", and a banner on `Settings › Certificates` says how many are waiting. Set a default signatory and they are issued at once.',
            'If one fails for another reason, it is tried again every day.',
            'Learners are told when it is ready and find it under their certificates.',
            'If the course has a **Validity period**, the certificate shows its expiry date.',
            'Turned certificates on after some learners already completed? You are asked first, then each of them gets a certificate, expiring on the same day as their completion.',
          ],
        },
      ],
    },
    {
      id: 'course',
      title: 'Per-course settings',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            '**Settings** tab › Certificate › **Issue a certificate on course completion** (on for new courses).',
            '**Advanced settings for this course:** a different title, subtitle or signatory for this course only. Leave a field blank to use the workspace default.',
          ],
        },
      ],
    },
    {
      id: 'reissue',
      title: 'Re-issue and revoke',
      roles: ['admin'],
      blocks: [
        { kind: 'p', text: '`Reports Hub` › **Certificate Issuance** lists every certificate with filters. Its ⋮ menu has [[Preview]], [[Download]] and [[Verify]] (managers and instructors who open this report see only [[Verify]]), and:' },
        {
          kind: 'list',
          items: [
            '[[Re-issue]]: keeps the same ID, issue date and expiry date, and refreshes the learner\'s name, course title, signatory and template on a new PDF. Give a reason (kept in the Audit log); you can choose to notify the learner. Use it after fixing a name or changing the template: template changes reach only certificates issued or re-issued after the change.',
          ],
        },
        { kind: 'callout', tone: 'warn', title: 'Revoke is permanent', text: '[[Revoke]] deletes the PDF, the verify page shows it as revoked, and the learner sees a Revoked badge. Give a reason. The learner is not notified.' },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: ['admin'],
      blocks: [{ kind: 'fixes', ids: ['certificate-waiting', 'cert-name-wrong'] }],
    },
  ],
};
