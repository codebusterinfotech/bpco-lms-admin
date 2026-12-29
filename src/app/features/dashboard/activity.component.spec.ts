// SW59: the Activity page: every class it uses has a style, the filters show the right rows, a failed load can be repeated.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardApiService } from '../../core/api/dashboard.api.service';
import { ActivityComponent } from './activity.component';

const event = (type: string, n: number) => ({ id: `${type}${n}`, type, actor_display_name: `Person ${n}`, subject_title: 'Course', reference_id: null, occurred_at: new Date().toISOString() });

describe('Activity page (SW59)', () => {
  const getSummary = vi.fn();
  const open = async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: DashboardApiService, useValue: { getSummary } }] });
    const f = TestBed.createComponent(ActivityComponent);
    const settle = async () => { await f.whenStable(); f.detectChanges(); };
    f.detectChanges();
    await settle();
    const el = f.nativeElement as HTMLElement;
    const press = async (name: RegExp) => { [...el.querySelectorAll('button')].find((b) => name.test(b.textContent!.trim()))!.click(); await settle(); };
    return { el, press };
  };
  beforeEach(() => getSummary.mockReset());

  it('ACT-F01 SW59: a filter shows only its rows, with the right count, and is marked as chosen', async () => {
    getSummary.mockResolvedValue({ activity_feed: [event('enrolment_created', 1), event('enrolment_created', 2), event('quiz_failed', 3)] });
    const { el, press } = await open();
    const rows = () => el.querySelectorAll('.feed-row').length;
    expect(rows()).toBe(3);
    await press(/^Enrolments\s+2$/);
    expect(rows()).toBe(2);
    expect(el.querySelector('[aria-pressed="true"]')!.textContent).toContain('Enrolments');
    await press(/^Quiz passed\s+0$/);
    expect(el.textContent).toContain('No events for this filter.');
    await press(/^All\s+3$/);
    expect(rows()).toBe(3);
  });

  it('ACT-F02 SW59: "Try again" after a failed load asks again', async () => {
    getSummary.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ activity_feed: [event('course_completed', 1)] });
    const { el, press } = await open();
    expect(el.textContent).toContain("Couldn't load activity");
    await press(/^Try again$/);
    expect(el.textContent).toContain('Person 1 completed Course');
  });

  it('ACT-F03 SW59: every class on the page has a style in one of its style sheets', async () => {
    getSummary.mockResolvedValue({ activity_feed: [event('enrolment_created', 1), event('quiz_passed', 2)] });
    const { el } = await open();
    const styles = [...document.head.querySelectorAll('style')].map((s) => s.textContent).join(' ');
    const used = new Set([...el.querySelectorAll('[class]')].flatMap((e) => [...e.classList]));
    expect(used.size).toBeGreaterThan(8);
    expect([...used].filter((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(styles))).toEqual([]);
  });
});
