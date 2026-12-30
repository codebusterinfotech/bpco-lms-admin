// Course settings: the Audience section (SW24): ticks for the designations and the genders a course
// is for. The API services and the sign-in state are mocked.
import { TestBed } from '@angular/core/testing';
import { ConfirmationService } from 'primeng/api';
import { CategoriesApiService } from '../../../core/api/categories.api.service';
import { CertificatesApiService } from '../../../core/api/certificates.api.service';
import { AudienceHistoryItem, CourseDetail, UpdateCoursePayload } from '../../../core/api/course.types';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { DesignationDto, DesignationsApiService } from '../../../core/api/designations.api.service';
import { UsersApiService } from '../../../core/api/users.api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';
import { CourseSettingsComponent } from './course-settings.component';

const LIST: DesignationDto[] = [
  { id: 14, name: 'Pujya Sant', g_shortcode: 'પી.એસ.', dg_name: 'પૂજ્ય સંત', hierarchy: 1.2 },
  { id: 2, name: 'Department Admin', g_shortcode: null, dg_name: 'Aheval Admin', hierarchy: 2.2 },
  { id: 32, name: 'Country Coordinator', g_shortcode: 'CC', dg_name: 'Country Coordinator', hierarchy: 2.3 },
];

function course(over: Partial<CourseDetail> = {}): CourseDetail {
  return {
    id: 'c1',
    title: 'Safety',
    slug: 'safety',
    status: 'draft',
    category: { id: 'cat1', name: 'General' },
    owner: { id: 'owner1', name: 'Olivia Owner', email: 'owner@x.test', avatar_url: null },
    estimated_duration_minutes: null,
    default_due_date_offset_days: null,
    validity_period_days: null,
    re_enrolment_policy: 'none',
    closed_access: 'completed_only',
    drip_mode: 'free',
    issues_certificate: false,
    audience_designation_ids: [],
    audience_genders: [],
    ...over,
  } as unknown as CourseDetail;
}

describe('CourseSettingsComponent: Audience (SW24)', () => {
  async function open(opts: { course?: CourseDetail; userId?: string; admin?: boolean; listFails?: boolean; history?: AudienceHistoryItem[]; historyFails?: boolean } = {}) {
    let held = opts.course ?? course();
    // The mocked API keeps the course as the real one does: a sent list takes the place of the old one.
    const update = vi.fn(async (_id: string, patch: UpdateCoursePayload) => {
      held = { ...held, ...patch } as CourseDetail;
      return held;
    });
    const list = opts.listFails ? vi.fn().mockRejectedValue(new Error('down')) : vi.fn().mockResolvedValue({ items: LIST });
    const audienceHistory = opts.historyFails ? vi.fn().mockRejectedValue(new Error('down')) : vi.fn(async () => ({ items: [...(opts.history ?? [])] }));
    TestBed.configureTestingModule({
      imports: [CourseSettingsComponent],
      providers: [
        ConfirmationService,
        { provide: CoursesApiService, useValue: { update, audienceHistory, get: vi.fn() } },
        { provide: DesignationsApiService, useValue: { list } },
        { provide: CategoriesApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [{ id: 'cat1', name: 'General' }] }) } },
        { provide: UsersApiService, useValue: { listAuthors: vi.fn().mockResolvedValue([]) } },
        {
          provide: CertificatesApiService,
          useValue: { getTemplate: vi.fn().mockResolvedValue(null), listSignatories: vi.fn().mockResolvedValue({ signatories: [] }) },
        },
        { provide: AuthService, useValue: { isAdminRole: opts.admin ?? false, currentUser: () => ({ id: opts.userId ?? 'owner1' }) } },
      ],
    });
    const fixture = TestBed.createComponent(CourseSettingsComponent);
    fixture.componentRef.setInput('course', held);
    // A save is queued behind the one before it, so the page is settled only when the queue has run
    // to its end: wait one turn of the timer queue, which lets every waiting promise finish first.
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise<void>((done) => setTimeout(done));
      fixture.detectChanges();
    };
    await settle();
    const el: HTMLElement = fixture.nativeElement;
    const box = (testId: string) => el.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`)!;
    const tick = async (testId: string, on: boolean) => {
      const input = box(testId);
      input.checked = on;
      input.dispatchEvent(new Event('change'));
      await settle();
    };
    return {
      fixture, el, audienceHistory, update, settle, box, tick,
      section: () => el.querySelector<HTMLElement>('#set-audience')!,
      designationBoxes: () => [...el.querySelectorAll<HTMLInputElement>('[data-testid^="audience-designation-"]')].filter((b) => b.type === 'checkbox'),
      text: (testId: string) => el.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
    };
  }

  it('CAU-F01 SW24: the Audience section lists the designations in the order of the list, with both names, and says what the ticks do', async () => {
    const page = await open();
    expect(page.section().querySelector('.section-title')?.textContent?.trim()).toBe('Audience');
    const labels = [...page.section().querySelectorAll('[data-testid="audience-designations"] .tick')].map((l) => l.textContent?.replace(/\s+/g, ' ').trim());
    // The second name is shown only when it differs from the first.
    expect(labels).toEqual(['Pujya Sant પૂજ્ય સંત', 'Department Admin Aheval Admin', 'Country Coordinator']);
    expect(page.designationBoxes().map((b) => b.checked)).toEqual([false, false, false]);
    expect(page.text('audience-designations-summary')).toBe('None ticked');
    expect(page.text('audience-genders-summary')).toBe('None ticked');
    expect(page.text('audience-note')).toBe(
      'Everybody with a ticked designation and a ticked gender gets this course, also people who get the designation later. You can still give it to other people on the Enrolments tab.',
    );
    // The jump-to rail has the section.
    expect([...page.el.querySelectorAll('.rail-item')].map((b) => b.textContent?.trim())).toContain('Audience');
  });

  it('CAU-F02 SW24: the ticks saved with the course are shown', async () => {
    const page = await open({ course: course({ audience_designation_ids: [2], audience_genders: ['female'] }) });
    expect(page.box('audience-designation-14').checked).toBe(false);
    expect(page.box('audience-designation-2').checked).toBe(true);
    expect(page.box('audience-gender-male').checked).toBe(false);
    expect(page.box('audience-gender-female').checked).toBe(true);
    expect(page.text('audience-designations-summary')).toBe('1 of 3 ticked');
    expect(page.text('audience-genders-summary')).toBe('Female only');
  });

  it('CAU-F03 SW24: a tick on a designation saves the whole list at once; taking the tick off saves the list without it', async () => {
    const page = await open({ course: course({ audience_designation_ids: [2] }) });
    await page.tick('audience-designation-14', true);
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_designation_ids: [2, 14] });
    expect(page.text('audience-designations-summary')).toBe('2 of 3 ticked');
    await page.tick('audience-designation-2', false);
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_designation_ids: [14] });
    expect(page.box('audience-designation-14').checked).toBe(true);
    expect(page.box('audience-designation-2').checked).toBe(false);
    expect(page.update).toHaveBeenCalledTimes(2);
  });

  it('CAU-F04 SW24: a tick on a gender saves the genders; both ticked reads "Everyone"', async () => {
    const page = await open();
    await page.tick('audience-gender-female', true);
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_genders: ['female'] });
    expect(page.text('audience-genders-summary')).toBe('Female only');
    await page.tick('audience-gender-male', true);
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_genders: ['male', 'female'] });
    expect(page.text('audience-genders-summary')).toBe('Everyone');
    await page.tick('audience-gender-female', false);
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_genders: ['male'] });
    expect(page.text('audience-genders-summary')).toBe('Male only');
  });

  it('CAU-F05 SW24: "Clear all ticks" leaves no designation ticked', async () => {
    const page = await open({ course: course({ audience_designation_ids: [2, 14] }) });
    const clear = page.el.querySelector<HTMLButtonElement>('[data-testid="audience-designations-clear"]')!;
    expect(clear.textContent?.trim()).toBe('Clear all ticks');
    clear.click();
    await page.settle();
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_designation_ids: [] });
    expect(page.designationBoxes().some((b) => b.checked)).toBe(false);
    expect(page.el.querySelector('[data-testid="audience-designations-clear"]')).toBeNull(); // nothing to clear
  });

  it('CAU-F06 SW24: a collaborator sees the ticks but cannot change them', async () => {
    const page = await open({ course: course({ audience_designation_ids: [2], audience_genders: ['male'] }), userId: 'someone-else' });
    expect(page.designationBoxes().every((b) => b.disabled)).toBe(true);
    expect(page.box('audience-gender-male').disabled).toBe(true);
    expect(page.box('audience-designation-2').checked).toBe(true);
    expect(page.el.querySelector('[data-testid="audience-designations-clear"]')).toBeNull();
    page.fixture.componentInstance.onDesignationTick(14, true);
    page.fixture.componentInstance.onGenderTick('female', true);
    await page.settle();
    expect(page.update).not.toHaveBeenCalled();
  });

  it('CAU-F07 SW24: an archived course shows the ticks as not changeable', async () => {
    const page = await open({ course: course({ status: 'archived', audience_designation_ids: [14] }) });
    expect(page.designationBoxes().every((b) => b.disabled)).toBe(true);
    expect(page.box('audience-gender-female').disabled).toBe(true);
  });

  it('CAU-F08 SW24: when the list cannot be loaded the page says so, and the genders still work', async () => {
    const page = await open({ listFails: true });
    expect(page.designationBoxes()).toHaveLength(0);
    expect(page.text('audience-designations-error')).toBe('Could not load the list of designations. Reload the page to try again.');
    await page.tick('audience-gender-male', true);
    expect(page.update).toHaveBeenLastCalledWith('c1', { audience_genders: ['male'] });
  });

  it('CAU-F09 SW24: a save the API refuses shows the message and puts the ticks back to what is saved', async () => {
    const page = await open({ course: course({ audience_designation_ids: [2] }) });
    page.update.mockRejectedValueOnce({ code: 'unknown_designation', message: 'A designation you ticked is no longer in the list. Reload the page and try again.' });
    await page.tick('audience-designation-14', true);
    expect(page.el.querySelector('.settings-error')?.textContent?.trim()).toBe('A designation you ticked is no longer in the list. Reload the page and try again.');
    expect(page.box('audience-designation-14').checked).toBe(false);
    expect(page.box('audience-designation-2').checked).toBe(true);
    expect(page.text('audience-designations-summary')).toBe('1 of 3 ticked');
  });

  it('CAU-F10 SW24: quick ticks are sent one after another, and the last one is what stays', async () => {
    const page = await open();
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    page.update.mockImplementationOnce(async (_id: string, patch: UpdateCoursePayload) => {
      order.push('first starts');
      await gate; // the first save is still on its way
      order.push('first ends');
      return course(patch as Partial<CourseDetail>);
    });
    page.update.mockImplementationOnce(async (_id: string, patch: UpdateCoursePayload) => {
      order.push('second starts');
      return course(patch as Partial<CourseDetail>);
    });
    page.fixture.componentInstance.onDesignationTick(14, true);
    page.fixture.componentInstance.onDesignationTick(2, true);
    await Promise.resolve();
    expect(page.update).toHaveBeenCalledTimes(1); // the second waits for the first
    release();
    await page.settle();
    await page.settle();
    expect(order).toEqual(['first starts', 'first ends', 'second starts']);
    expect(page.update).toHaveBeenNthCalledWith(1, 'c1', { audience_designation_ids: [14] });
    expect(page.update).toHaveBeenNthCalledWith(2, 'c1', { audience_designation_ids: [2, 14] });
    expect(page.box('audience-designation-14').checked).toBe(true);
    expect(page.box('audience-designation-2').checked).toBe(true);
  });

  it('CAU-F13 SW61: after a tick the page says how many people got the course, or lost it', async () => {
    const page = await open({ course: course({ status: 'published' }) });
    expect(page.text('audience-result')).toBe('');
    const answer = (audience_change: { added: number; removed: number }) =>
      page.update.mockImplementationOnce(async (_id: string, patch: UpdateCoursePayload) => course({ status: 'published', ...(patch as Partial<CourseDetail>), audience_change }));
    answer({ added: 4, removed: 0 });
    await page.tick('audience-designation-14', true);
    expect(page.text('audience-result')).toBe('The course was given to 4 people.');
    answer({ added: 0, removed: 1 });
    await page.tick('audience-designation-14', false);
    expect(page.text('audience-result')).toBe('It was taken back from 1 person who had not opened it.');
    answer({ added: 0, removed: 0 });
    await page.tick('audience-designation-2', true);
    expect(page.text('audience-result')).toBe('Saved. Nobody new got the course.');
    page.update.mockRejectedValueOnce({ code: 'x', message: 'No.' });
    await page.tick('audience-designation-14', true);
    expect(page.text('audience-result')).toBe('');
  });

  it('CAU-F14 SW61: a tick on a draft says the course is given when it is published', async () => {
    const page = await open({ course: course({ status: 'draft', audience_genders: ['male', 'female'] }) });
    await page.tick('audience-designation-14', true);
    expect(page.text('audience-result')).toBe('The course is a draft. These people get it when you publish it.');
  });

  const entry = (over: Partial<AudienceHistoryItem>): AudienceHistoryItem => ({
    id: 'h1', at: '2026-12-30T03:36:00Z', by: 'Asha Admin', ticked: null, unticked: null, given: 0, given_to: null, taken_back: 0, taken_back_from: null, ...over,
  });
  const items = (el: HTMLElement) => [...el.querySelectorAll('[data-testid="audience-history-item"]')].map((i) => i.textContent?.replace(/\s+/g, ' ').trim() ?? '');

  it('CAU-F15 SW62: the history shows ticks and unticks with who, when and who got or lost the course, and loads again after a tick', async () => {
    const history = [
      entry({ id: 'h3', by: null, given: 1, given_to: 'P Three' }),
      entry({ id: 'h2', unticked: 'SahSanyojak', taken_back: 2, taken_back_from: 'P One, P Two' }),
      entry({ id: 'h1', ticked: 'Male, SahSanyojak' }),
    ];
    const page = await open({ history });
    const [auto, off, on] = items(page.el);
    expect(auto).toContain('Given by designation');
    expect(auto).toContain('Automatic');
    expect(off).toContain('Tick taken off SahSanyojak');
    expect(off).toContain('Taken back from 2 people');
    expect(off).toContain('Taken back from: P One, P Two');
    expect(off).toContain('Asha Admin');
    expect(on).toContain('Ticked Male SahSanyojak');
    expect(on).toContain('Nobody got or lost the course');
    history.unshift(entry({ id: 'h4', ticked: 'Pujya Sant', given: 1, given_to: 'P Four' }));
    await page.tick('audience-designation-14', true);
    expect(items(page.el)[0]).toContain('Ticked Pujya Sant');
    expect(items(page.el)[0]).toContain('Given to 1 person');
  });

  it('CAU-F16 SW62: the history shows five entries until "Show all", says when it is empty and when it cannot load', async () => {
    const page = await open({ history: Array.from({ length: 7 }, (_, i) => entry({ id: `h${i}`, ticked: `D${i}` })) });
    expect(items(page.el)).toHaveLength(5);
    const more = page.el.querySelector<HTMLButtonElement>('[data-testid="audience-history-more"]')!;
    expect(more.textContent?.trim()).toBe('Show all 7');
    more.click();
    await page.settle();
    expect(items(page.el)).toHaveLength(7);
    TestBed.resetTestingModule();
    expect((await open()).text('audience-history-empty')).toBe('No changes yet.');
    TestBed.resetTestingModule();
    const failed = await open({ historyFails: true });
    expect(failed.text('audience-history-error')).toContain('Could not load the history');
    expect(failed.designationBoxes()).toHaveLength(3);
  });

  it('CAU-F18 SW66: the history is grouped by day, each name is a chip, and a mark says given, taken back or both', async () => {
    const now = new Date();
    const old = new Date(2025, 0, 5, 9, 28);
    const page = await open({
      history: [
        entry({ id: 'h4', at: now.toISOString(), ticked: 'Male, SahSanyojak', given: 2, given_to: 'P One, P Two' }),
        entry({ id: 'h3', at: now.toISOString(), unticked: 'Female', taken_back: 1, taken_back_from: 'P Three' }),
        entry({ id: 'h2', at: old.toISOString(), ticked: 'Ayojak', unticked: 'Pujya Sant', given: 1, taken_back: 1 }),
        entry({ id: 'h1', at: old.toISOString(), ticked: 'Male' }),
      ],
    });
    const all = (sel: string, root: Element = page.el) => [...root.querySelectorAll(sel)].map((e) => e.textContent?.trim() ?? '');
    const days = all('[data-testid="audience-history-day"]');
    expect(days).toHaveLength(2);
    expect(days[0]).toMatch(/^Today, /);
    expect(days[1]).toBe('5 Jan 2025');
    expect(page.text('audience-history-count')).toBe('4 changes');
    const rows = [...page.el.querySelectorAll('[data-testid="audience-history-item"]')];
    expect(rows.map((r) => r.getAttribute('data-kind'))).toEqual(['on', 'off', 'both', 'on']);
    expect(all('.tick-log__chip--on', rows[0])).toEqual(['Male', 'SahSanyojak']);
    expect(all('.tick-log__chip--off', rows[1])).toEqual(['Female']);
    expect(all('.tick-log__effect', rows[2])).toEqual(['Given to 1 person', 'Taken back from 1 person']);
    expect(all('.tick-log__effect', rows[3])).toEqual(['Nobody got or lost the course']);
    expect(all('.tick-log__time', rows[3])[0]).toBe('9:28 am');
  });

  it('CAU-F17 SW64: designations without a gender tick warn that nobody gets the course; a gender tick takes the warning away', async () => {
    const page = await open({ course: course({ status: 'draft', audience_designation_ids: [2] }) });
    expect(page.text('audience-no-gender')).toBe('No gender is ticked, so nobody gets this course by a designation. Tick Male, Female or both.');
    await page.tick('audience-designation-14', true);
    expect(page.text('audience-result')).toBe('');
    await page.tick('audience-gender-female', true);
    expect(page.text('audience-no-gender')).toBeNull();
    expect(page.text('audience-result')).toBe('The course is a draft. These people get it when you publish it.');
    await page.tick('audience-gender-female', false);
    expect(page.text('audience-genders-summary')).toBe('None ticked');
    TestBed.resetTestingModule();
    expect((await open()).text('audience-no-gender')).toBeNull();
  });

  it('CAU-F12 SW57: Audience shows Gender first (Male, Female), then Designations', async () => {
    const page = await open({ admin: true });
    const section = page.el.querySelector('#set-audience')!;
    expect([...section.querySelectorAll('.tick-group__head .field__label')].map((l) => l.textContent?.trim())).toEqual(['Gender', 'Designations']);
    expect([...section.querySelectorAll('[data-testid="audience-genders"] .tick__name')].map((l) => l.textContent?.trim())).toEqual(['Male', 'Female']);
    expect(section.querySelector('.section-sub')?.textContent).toContain('Which gender and which designations');
  });

  it('CAU-F11 SW56: without certificates the page has no Certificate section or link and asks nothing about them; the rest stays', async () => {
    const rail = (el: HTMLElement) => [...el.querySelectorAll('.rail-item')].map((b) => b.textContent?.trim());
    environment.certificates = false;
    try {
      const page = await open({ admin: true, course: course({ issues_certificate: true }) });
      expect(rail(page.el)).toEqual(['General', 'Audience', 'Delivery & drip', 'Completion', 'Danger zone']);
      expect(page.el.querySelector('#set-certificate')).toBeNull();
      expect(page.el.textContent).not.toMatch(/certificate/i);
      expect(TestBed.inject(CertificatesApiService).getTemplate).not.toHaveBeenCalled();
      expect(page.el.querySelector('#set-danger')).not.toBeNull();
    } finally {
      environment.certificates = true;
    }
    TestBed.resetTestingModule();
    const normal = await open({ admin: true });
    expect(rail(normal.el)).toContain('Certificate');
    expect(normal.el.querySelector('#set-certificate')).not.toBeNull();
  });
});
