// src/app/features/my-team/manager-enrol-wizard.component.ts
import { PluralPipe } from '../../shared/pipes/plural.pipe';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import {
  MyTeamApiService, EnrolCourse, DirectReport, EnrolPreview, EnrolResult, EnrolOutcome,
} from '../../core/api/my-team.api.service';
import { CategoriesApiService } from '../../core/api/categories.api.service';
import { apiError } from '../../core/api/api-error';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Opt { label: string; value: string; }
type DueMode = 'course_default' | 'absolute' | 'relative' | 'none';

/** OP194 (user 2026-12-05): a course with a Default due date starts on it; otherwise "No due date". */
export function startDueMode(courseDefaultDays: number | null | undefined): DueMode {
  return courseDefaultDays != null ? 'course_default' : 'none';
}

/** Manager enrol wizard (M5 mockups 18–21). 4 steps: course → reports → review → done. */
@Component({
  selector: 'app-manager-enrol-wizard',
  imports: [KeyActivateDirective, PluralPipe, FormsModule, Select, SelectAutoFilterDirective],
  templateUrl: './manager-enrol-wizard.component.html',
  styleUrl: './manager-enrol-wizard.component.scss',
})
export class ManagerEnrolWizardComponent implements OnInit {
  private api = inject(MyTeamApiService);
  private catApi = inject(CategoriesApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly step = signal(1);

  // step 1 — course
  readonly courses = signal<EnrolCourse[]>([]);
  readonly coursesLoading = signal(true);
  readonly search = signal('');
  readonly category = signal<string>('all');
  readonly categoryOptions = signal<Opt[]>([{ label: 'All categories', value: 'all' }]);
  readonly selectedCourse = signal<EnrolCourse | null>(null);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  // step 2 — reports
  readonly reports = signal<DirectReport[]>([]);
  readonly reportsLoading = signal(false);
  readonly reportSearch = signal('');
  readonly hideEnrolled = signal(true);
  readonly selectedReports = signal<Set<string>>(new Set());
  private preselect: string[] = [];
  private reportSearchTimer: ReturnType<typeof setTimeout> | null = null;

  // due date (chosen in step 2)
  readonly dueMode = signal<DueMode>('none');
  readonly absoluteDate = signal<string>('');
  readonly relativeDays = signal<number | null>(null);

  // step 3 — review
  readonly preview = signal<EnrolPreview | null>(null);
  readonly previewLoading = signal(false);
  readonly notifyInApp = signal(true);

  // step 4 — done
  readonly result = signal<EnrolResult | null>(null);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  private idempotencyKey = '';


  async ngOnInit(): Promise<void> {
    const members = this.route.snapshot.queryParamMap.get('members');
    if (members) this.preselect = members.split(',').filter(Boolean);
    await this.loadCourses();
    try {
      const cats = await this.catApi.list();
      const items = (cats as { items?: { id: string; name: string }[] }).items ?? (cats as unknown as { id: string; name: string }[]);
      const arr = Array.isArray(items) ? items : [];
      this.categoryOptions.set([{ label: 'All categories', value: 'all' }, ...arr.map((c) => ({ label: c.name, value: c.id }))]);
    } catch { /* */ }
  }

  // ---- step 1 ----
  private async loadCourses(): Promise<void> {
    this.coursesLoading.set(true);
    try {
      const q: Record<string, unknown> = {};
      if (this.search()) q['search'] = this.search();
      if (this.category() !== 'all') q['category_id'] = this.category();
      this.courses.set(await this.api.enrolCoursesAll(q)); // OP162: not only the first 100
    } catch { this.courses.set([]); } finally { this.coursesLoading.set(false); }
  }
  onCourseSearch(v: string): void {
    this.search.set(v);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadCourses(), 300);
  }
  setCategory(v: string): void { this.category.set(v); void this.loadCourses(); }
  pickCourse(c: EnrolCourse): void {
    this.selectedCourse.set(this.selectedCourse()?.course_id === c.course_id ? null : c);
    // OP194 (user 2026-12-05): a course with a Default due date starts on it.
    this.dueMode.set(startDueMode(this.courseDefaultDays()));
  }
  /** OP194: the picked course's Default due date in days, or null. */
  readonly courseDefaultDays = computed(() => this.selectedCourse()?.default_due_date_offset_days ?? null);
  courseDefaultLabel(): string {
    const n = this.courseDefaultDays();
    return `Course default (${n} day${n === 1 ? '' : 's'})`;
  }
  isCoursePicked(c: EnrolCourse): boolean { return this.selectedCourse()?.course_id === c.course_id; }

  // ---- step 2 ----
  private async loadReports(): Promise<void> {
    this.reportsLoading.set(true);
    try {
      const q: Record<string, unknown> = { course_id: this.selectedCourse()?.course_id };
      if (this.reportSearch()) q['search'] = this.reportSearch();
      if (this.hideEnrolled()) q['hide_enrolled'] = true;
      const data = await this.api.directReportsAll(q); // OP162: not only the first 100
      this.reports.set(data);
      if (this.preselect.length) {
        this.selectedReports.set(new Set(this.preselect.filter((id) => data.some((r) => r.user_id === id && !r.enrolment_status))));
        this.preselect = [];
      }
    } catch { this.reports.set([]); } finally { this.reportsLoading.set(false); }
  }
  onReportSearch(v: string): void {
    this.reportSearch.set(v);
    if (this.reportSearchTimer) clearTimeout(this.reportSearchTimer);
    this.reportSearchTimer = setTimeout(() => void this.loadReports(), 300);
  }
  toggleHideEnrolled(): void { this.hideEnrolled.update((v) => !v); void this.loadReports(); }
  isEnrolled(r: DirectReport): boolean { return !!r.enrolment_status; }
  toggleReport(r: DirectReport): void {
    if (this.isEnrolled(r)) return; // can't select already-enrolled members
    this.selectedReports.update((s) => { const n = new Set(s); n.has(r.user_id) ? n.delete(r.user_id) : n.add(r.user_id); return n; });
  }
  isReportPicked(id: string): boolean { return this.selectedReports().has(id); }
  private selectableReports(): DirectReport[] { return this.reports().filter((r) => !this.isEnrolled(r)); }
  allReportsPicked(): boolean { const s = this.selectableReports(); return s.length > 0 && s.every((r) => this.selectedReports().has(r.user_id)); }
  toggleAllReports(): void {
    const all = this.allReportsPicked();
    this.selectedReports.set(all ? new Set() : new Set(this.selectableReports().map((r) => r.user_id)));
  }

  // ---- due date quick chips (step 2) ----
  dueChipActive(chip: 'default' | 'none' | '7' | '14' | '30' | 'custom'): boolean {
    if (chip === 'default') return this.dueMode() === 'course_default';
    if (chip === 'none') return this.dueMode() === 'none';
    if (chip === 'custom') return this.dueMode() === 'absolute';
    return this.dueMode() === 'relative' && this.relativeDays() === Number(chip);
  }
  setDueNone(): void { this.dueMode.set('none'); }
  setDueDefault(): void { this.dueMode.set('course_default'); }
  setDueRelative(days: number): void { this.dueMode.set('relative'); this.relativeDays.set(days); }
  setDueCustom(v: string): void { this.absoluteDate.set(v); this.dueMode.set('absolute'); }

  // ---- validity (methods, not computed — they read plain state) ----
  dueValid(): boolean {
    if (this.dueMode() === 'absolute') return !!this.absoluteDate();
    if (this.dueMode() === 'relative') return this.relativeDays() != null && this.relativeDays()! > 0;
    return true;
  }
  nextEnabled(): boolean {
    if (this.step() === 1) return !!this.selectedCourse();
    if (this.step() === 2) return this.selectedReports().size > 0 && this.dueValid();
    if (this.step() === 3) return !this.submitting();
    return false;
  }

  // ---- navigation ----
  private body(): Record<string, unknown> {
    const b: Record<string, unknown> = {
      course_id: this.selectedCourse()?.course_id,
      user_ids: [...this.selectedReports()],
    };
    if (this.dueMode() === 'absolute') { b['due_date_mode'] = 'absolute'; b['due_date_value'] = this.absoluteDate(); }
    else if (this.dueMode() === 'relative') { b['due_date_mode'] = 'relative'; b['due_date_value'] = this.relativeDays(); }
    else if (this.dueMode() === 'none') { b['due_date_mode'] = 'none'; }
    else b['due_date_mode'] = 'course_default';
    b['notify_in_app'] = this.notifyInApp();
    return b;
  }

  async next(): Promise<void> {
    if (!this.nextEnabled()) return;
    if (this.step() === 1) { this.step.set(2); if (!this.reports().length) void this.loadReports(); return; }
    if (this.step() === 2) { this.step.set(3); void this.loadPreview(); return; }
    if (this.step() === 3) { await this.submit(); return; }
  }
  back(): void { if (this.step() > 1) this.step.set(this.step() - 1); }

  private async loadPreview(): Promise<void> {
    this.previewLoading.set(true);
    try { this.preview.set(await this.api.enrolTeamDryRun(this.body())); }
    catch { this.preview.set(null); } finally { this.previewLoading.set(false); }
  }

  private async submit(): Promise<void> {
    this.submitting.set(true);
    this.submitError.set(null);
    if (!this.idempotencyKey) this.idempotencyKey = `enrol-${this.selectedCourse()?.course_id}-${[...this.selectedReports()].sort().join('')}`;
    try {
      this.result.set(await this.api.enrolTeam(this.body(), this.idempotencyKey));
      this.step.set(4);
    } catch (e) {
      this.submitError.set(apiError(e).message ?? 'Enrolment failed.');
    } finally { this.submitting.set(false); }
  }

  // ---- step 4 result helpers ----
  resultTitle(): string {
    const s = this.result()?.summary; if (!s) return 'Enrolment complete';
    const skipped = s.skipped_duplicate + (s.skipped_ended ?? 0) + s.skipped_deactivated_user;
    if (skipped === 0) return `${s.created} ${s.created === 1 ? 'member' : 'members'} enrolled`;
    return `${s.created} of ${s.intent_count} members enrolled, ${skipped} skipped`;
  }
  skippedCount(): number { const s = this.result()?.summary; return s ? s.skipped_duplicate + (s.skipped_ended ?? 0) + s.skipped_deactivated_user : 0; }
  outcomes(): EnrolOutcome[] { return this.result()?.outcomes ?? []; }
  outcomeIcon(o: EnrolOutcome): 'success' | 'skipped' { return o.outcome === 'created' || o.outcome === 'updated_due_date' ? 'success' : 'skipped'; }
  outcomeReason(o: EnrolOutcome): string {
    switch (o.outcome) {
      case 'created': return o.due_date ? `Enrolled, due ${this.fmtDate(o.due_date)}` : 'Enrolled';
      case 'updated_due_date': return `Already enrolled — due date updated${o.due_date ? ' to ' + this.fmtDate(o.due_date) : ''}`;
      case 'skipped_duplicate': return 'Skipped: already enrolled in this course';
      case 'skipped_ended': return 'Skipped: finished or ended this course before';
      case 'skipped_inactive': return 'Skipped: account is inactive';
      default: return '';
    }
  }
  outcomeMeta(o: EnrolOutcome): string {
    if (o.outcome === 'skipped_duplicate' || o.outcome === 'skipped_ended' || o.outcome === 'skipped_inactive') return 'no change';
    return o.enrolment_id ? 'enr_' + o.enrolment_id.slice(0, 6) : '';
  }
  fmtDate(iso: string | null): string { if (!iso) return ''; const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  trackProgress(): void {
    void this.router.navigate(['/reports/learner-progress'], { queryParams: { course_id: this.selectedCourse()?.course_id } });
  }

  close(): void { void this.router.navigate(['/my-team']); }
  enrolAnother(): void {
    this.step.set(1); this.selectedCourse.set(null); this.selectedReports.set(new Set()); this.reports.set([]);
    this.dueMode.set('none'); this.absoluteDate.set(''); this.relativeDays.set(null); this.hideEnrolled.set(true);
    this.notifyInApp.set(true);
    this.preview.set(null); this.result.set(null); this.idempotencyKey = '';
  }

  // ---- display helpers ----
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  courseAbbr(t: string): string { return t.split(' ').filter((w) => /[A-Za-z]/.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  catChipClass(name: string | null): string {
    const n = (name ?? '').toLowerCase();
    if (n.includes('compl')) return 'cat-chip--compliance';
    if (n.includes('well')) return 'cat-chip--wellness';
    if (n.includes('soft') || n.includes('skill')) return 'cat-chip--soft-skills';
    return '';
  }
  durationLabel(h: number | null): string { if (h == null) return '—'; const hh = Math.floor(h); const mm = Math.round((h - hh) * 60); return hh ? `${hh}h ${mm ? mm + 'm' : ''}`.trim() : `${mm}m`; }
  selectedCount(): number { return this.selectedReports().size; }
  selectedReportList(): DirectReport[] { return this.reports().filter((r) => this.selectedReports().has(r.user_id)); }
  /** Members that will actually be created (excludes pre-flight conflicts). */
  enrolCount(): number { const p = this.preview(); return p ? p.preview.created : this.selectedCount(); }
  conflictCount(): number { const p = this.preview(); return p ? p.preview.skipped_duplicate + (p.preview.skipped_ended ?? 0) + p.preview.skipped_deactivated_user + p.preview.updated_due_date : 0; }
  editSelection(): void { this.step.set(2); }
  dueSummary(): string {
    if (this.dueMode() === 'absolute') return this.absoluteDate() ? `By ${this.absoluteDate()}` : 'Specific date';
    if (this.dueMode() === 'relative') return `${this.relativeDays()} days from enrolment`;
    if (this.dueMode() === 'none') return 'No due date';
    const n = this.courseDefaultDays();
    return `${n} day${n === 1 ? '' : 's'} from enrolment`;
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.close();
  }
}
