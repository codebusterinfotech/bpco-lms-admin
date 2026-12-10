// OP174, OP173 (DEC-218 Q6, Q7): the builder's unlock field works in calendar days of the
// workspace time zone, names that zone, and its days help says how the count works.
import { TestBed } from '@angular/core/testing';
import { UnlockFieldComponent, UnlockPatch } from './unlock-field.component';
import { dayInZone } from '../../../shared/format/time-zones';

describe('UnlockFieldComponent (OP174, OP173)', () => {
  const make = (inputs: Record<string, unknown>) => {
    const f = TestBed.createComponent(UnlockFieldComponent);
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    return f;
  };
  const text = (f: ReturnType<typeof make>) => (f.nativeElement as HTMLElement).textContent ?? '';

  it('UF-01 the fixed date line names the workspace time zone', async () => {
    const f = make({ dateMode: 'absolute', unlockDate: '2099-11-29', timeZone: 'America/New_York' });
    await f.whenStable(); // ngModel writes the input value a tick later
    f.detectChanges();
    expect(text(f)).toContain('Opens at 12:00 AM, America/New_York time (workspace time zone)');
    expect((f.nativeElement.querySelector('[data-testid="unlock-date"]') as HTMLInputElement).value).toBe('2099-11-29');
  });

  it('UF-02 a picked day is saved as that calendar day, whatever the browser zone', () => {
    const f = make({ dateMode: 'absolute', unlockDate: null, timeZone: 'Asia/Kolkata' });
    const saved: UnlockPatch[] = [];
    f.componentInstance.save.subscribe((p) => saved.push(p));
    f.componentInstance.dateValue.set('2099-11-29');
    f.componentInstance.saveDate();
    expect(saved).toEqual([{ unlock_date: '2099-11-29' }]);
  });

  it('UF-03 "This date has passed" is judged in the workspace time zone, not the browser', () => {
    // Pick the zone where it is already the next day compared with the zone furthest behind.
    const now = new Date();
    const ahead = 'Pacific/Kiritimati'; // UTC+14
    const behind = 'Pacific/Pago_Pago'; // UTC-11
    const aheadDay = dayInZone(now, ahead);
    if (aheadDay === dayInZone(now, behind)) return; // the two zones share the day for one hour: nothing to tell apart
    expect(make({ dateMode: 'absolute', unlockDate: aheadDay, timeZone: ahead }).componentInstance.isPast()).toBe(true);
    expect(make({ dateMode: 'absolute', unlockDate: aheadDay, timeZone: behind }).componentInstance.isPast()).toBe(false);
  });

  it('UF-04 the days help says calendar days from the enrolment day, at 12:00 AM in the workspace time zone', () => {
    const f = make({ dateMode: 'relative_enrolment', offsetDays: 7, timeZone: 'Asia/Kolkata' });
    expect(f.componentInstance.helpText()).toBe(
      'Counted in calendar days from the day each learner was enrolled. For example, 7 means it opens at 12:00 AM on the 7th day after that day, in the workspace time zone (set in Settings › General). 0 or empty means it opens straight away.',
    );
  });

  it('UF-05 OP219 on an archived course both inputs show their value but are off', async () => {
    for (const dateMode of ['absolute', 'relative']) {
      const f = make({ dateMode, unlockDate: '2099-11-29', offsetDays: 7, readOnly: true });
      await f.whenStable();
      f.detectChanges();
      const input = f.nativeElement.querySelector(dateMode === 'absolute' ? '[data-testid="unlock-date"]' : '[data-testid="unlock-days"]') as HTMLInputElement;
      expect(input.disabled).toBe(true);
      expect(input.value).toBe(dateMode === 'absolute' ? '2099-11-29' : '7');
    }
    const editable = make({ dateMode: 'relative', offsetDays: 7 });
    await editable.whenStable();
    editable.detectChanges();
    expect((editable.nativeElement.querySelector('[data-testid="unlock-days"]') as HTMLInputElement).disabled).toBe(false);
  });
});
