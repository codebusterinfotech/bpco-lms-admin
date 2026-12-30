// src/app/features/courses/settings/course-settings.component.ts
import { certificatesShown } from '../../../core/tenant/certificates';
import { Component, EventEmitter, Input, OnInit, Output, WritableSignal, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { HelpDialogComponent } from '../../../shared/components/help-dialog/help-dialog.component';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { CategoriesApiService } from '../../../core/api/categories.api.service';
import { UsersApiService } from '../../../core/api/users.api.service';
import { CertificatesApiService, CertTemplate } from '../../../core/api/certificates.api.service';
import { DesignationDto, DesignationsApiService } from '../../../core/api/designations.api.service';
import { AudienceGender, AudienceHistoryItem, CourseDetail, UpdateCoursePayload } from '../../../core/api/course.types';
import { UserDto } from '../../../core/api/org.types';
import { apiError } from '../../../core/api/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';
import { authoringUsers, canManageCourse } from '../course-permissions';
import { ARCHIVE_CONFIRM, unarchiveConfirm } from '../course-archive';

interface Opt { label: string; value: string; }
type Section = 'general' | 'audience' | 'delivery' | 'completion' | 'certificate' | 'objectives' | 'danger';
/** SW24: the genders a course can be marked for, in the order they are shown and sent. */
const GENDER_ORDER: AudienceGender[] = ['male', 'female'];

/** Course settings tab (Module 3, mockup 05-course-settings). Autosaves per field. */
@Component({
  selector: 'app-course-settings',
  imports: [KeyActivateDirective, SelectAutoFilterDirective, FormsModule, Select, ConfirmDialog, HelpTipComponent, HelpDialogComponent],
  templateUrl: './course-settings.component.html',
  styleUrl: './course-settings.component.scss',
})
export class CourseSettingsComponent implements OnInit {
  @Input({ required: true }) course!: CourseDetail;
  @Output() saved = new EventEmitter<void>();

  private api = inject(CoursesApiService);
  private categoriesApi = inject(CategoriesApiService);
  private usersApi = inject(UsersApiService);
  private certApi = inject(CertificatesApiService);
  private designationsApi = inject(DesignationsApiService);
  private auth = inject(AuthService);
  private confirm = inject(ConfirmationService);
  /** Owner change, certificate overrides and their lists are admin-only (LF3: an instructor edits the rest). */
  get isAdmin(): boolean { return this.auth.isAdminRole; }
  /** OP188: the owner or a workspace admin may change settings; a collaborator only sees them. */
  get canManage(): boolean { return canManageCourse(this.isAdmin, this.auth.currentUser()?.id, this.course.owner?.id); }
  /** OP189: an archived course is read-only until it is unarchived. */
  get isArchived(): boolean { return this.course.status === 'archived'; }
  /** Every field is shown but cannot be changed (a collaborator, or an archived course). */
  get readOnly(): boolean { return !this.canManage || this.isArchived; }
  /** The line at the top of a read-only Settings page (wording agreed 2026-12-05). */
  get readOnlyNote(): string | null {
    if (this.isArchived)
      return this.canManage
        ? 'This course is archived, so nothing in it can be changed. To make changes, unarchive it in Danger zone below.'
        : 'This course is archived, so nothing in it can be changed. The course owner or a workspace admin can unarchive it.';
    return this.canManage ? null : 'Only the course owner or a workspace admin can change these settings.';
  }

  readonly dripModes: { value: string; label: string; sub: string }[] = [
    { value: 'free', label: 'Free', sub: 'All lessons unlocked immediately on enrolment.' },
    { value: 'sequential_lesson', label: 'Sequential — by lesson', sub: 'Each lesson opens when the required lessons before it are completed.' },
    { value: 'sequential_module', label: 'Sequential — by module', sub: 'Lessons within a module are free; modules unlock in order.' },
    { value: 'scheduled', label: 'Scheduled', sub: 'Content unlocks on a date or N days after enrolment.' },
    { value: 'scheduled_and_sequential', label: 'Scheduled + sequential', sub: 'Both rules apply — the later constraint wins.' },
  ];
  readonly granularityOptions: Opt[] = [
    { label: 'Per module', value: 'module' },
    { label: 'Per lesson', value: 'lesson' },
  ];
  readonly dateModeOptions: Opt[] = [
    { label: 'Days after enrolment', value: 'relative_enrolment' },
    { label: 'Fixed date', value: 'absolute' },
  ];
  readonly reEnrolOptions: Opt[] = [
    { label: 'None: the course just shows as Expired', value: 'none' },
    { label: 'Notify only: tell the learner and admins', value: 'notify_only' },
    { label: 'Auto re-enrol: enrol again, starting fresh', value: 'auto_renew' },
  ];
  /** SEC69: what a learner can still open after a cancel or expiry. */
  readonly closedAccessOptions: Opt[] = [
    { label: 'Completed lessons only (recommended)', value: 'completed_only' },
    { label: 'All lessons, read-only', value: 'all' },
    { label: 'No lessons', value: 'none' },
  ];
  readonly categoryOptions = signal<Opt[]>([]);
  /** Active admins and instructors, loaded once for the owner picker. */
  private readonly allUsers = signal<UserDto[]>([]);
  /** OP196: only admins and instructors can own a course; the current owner is not offered. */
  private readonly ownerId = signal<string | null>(null);
  readonly ownerOptions = computed<Opt[]>(() =>
    authoringUsers(this.allUsers(), [this.ownerId()]).map((u) => ({ label: `${u.name} · ${u.email}`, value: u.id })),
  );
  // LF82 (user 2026-11-22): category is mandatory, so there is no "No category" choice.
  readonly categoryFormOptions = computed<Opt[]>(() => this.categoryOptions());

  readonly categoryId = signal<string | null>(null);
  readonly duration = signal<number | null>(null);
  readonly slug = signal('');
  readonly dripMode = signal('free');
  readonly scheduleGranularity = signal<string | null>(null);
  readonly scheduleDateMode = signal<string | null>(null);
  readonly dueDays = signal<number | null>(null);
  readonly validityDays = signal<number | null>(null);
  readonly reEnrol = signal('none');
  readonly closedAccess = signal('completed_only');
  // SW24, SW61 Audience: the people of a ticked designation get the course by themselves (the API does it).
  /** The company's list of designations, in the order of the hierarchy number. */
  readonly designations = signal<DesignationDto[]>([]);
  readonly designationsLoading = signal(true);
  readonly designationsFailed = signal(false);
  /** The ticked designations (the company's ids, ascending). Empty: nobody gets the course by a tick. */
  readonly audienceDesignationIds = signal<number[]>([]);
  private readonly tickedDesignations = computed(() => new Set(this.audienceDesignationIds()));
  /** The ticked genders, Male first. Empty means everyone. */
  readonly audienceGenders = signal<AudienceGender[]>([]);
  readonly genderOptions: { value: AudienceGender; label: string }[] = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
  ];
  readonly designationsSummary = computed(() => {
    const ticked = this.audienceDesignationIds().length;
    if (!ticked) return 'None ticked';
    const all = this.designations().length;
    return all ? `${ticked} of ${all} ticked` : `${ticked} ticked`;
  });
  /** One gender ticked is that gender, both is everyone; SW64: none is nobody. */
  readonly gendersSummary = computed(() => {
    const g = this.audienceGenders();
    if (!g.length) return 'None ticked';
    if (g.length === 2) return 'Everyone';
    return g[0] === 'male' ? 'Male only' : 'Female only';
  });
  /** SW64: a designation is ticked, but without a gender it gives the course to nobody. */
  readonly genderMissing = computed(() => this.audienceDesignationIds().length > 0 && !this.audienceGenders().length);
  readonly audienceNote = 'Everybody with a ticked designation and a ticked gender gets this course, also people who get the designation later. You can still give it to other people on the Enrolments tab.';
  readonly designationsHint = 'A tick gives the course to its people at once. Taking a tick off hides the course from them, also from people who started or finished it. Their progress is kept and comes back when you tick again. No tick: nobody gets it by a designation.';
  readonly gendersHint = 'Tick Male, Female or both: only people of a ticked gender in the ticked designations get the course. No tick: nobody gets it by a designation.';
  /** SW61: what the last tick did, for the line under the note. */
  readonly audienceResult = signal<string | null>(null);
  /** SW62: what was ticked and taken off before, newest first; the first few until "Show all". */
  readonly history = signal<AudienceHistoryItem[] | null>(null);
  readonly historyFailed = signal(false);
  readonly historyAll = signal(false);
  readonly historyShort = 5;
  readonly historyShown = computed(() => (this.historyAll() ? (this.history() ?? []) : (this.history() ?? []).slice(0, this.historyShort)));
  /** SW66: the shown entries under their day, newest first. */
  readonly historyDays = computed(() => {
    const days: { day: string; items: AudienceHistoryItem[] }[] = [];
    for (const h of this.historyShown()) {
      const day = this.historyDay(h.at);
      if (days.at(-1)?.day === day) days.at(-1)!.items.push(h);
      else days.push({ day, items: [h] });
    }
    return days;
  });
  readonly historyHint = 'Who ticked a designation or gender or took the tick off, when, and who got or lost the course by it. Kept for 24 months.';
  /** Audience saves go one after another, so a quick second tick never overtakes the first. */
  private audienceQueue: Promise<void> = Promise.resolve();
  private audienceSeq = 0;

  readonly signatoryOverride = signal(false);
  readonly signatoryName = signal('');
  readonly signatoryTitle = signal('');

  // M6 certificate config
  /** SW56: off in this client copy (build setting). The saved choice of a course is left as it is. */
  protected readonly certificates = certificatesShown();
  readonly issuesCert = signal(true);
  readonly advancedOpen = signal(false);
  readonly ovrTitle = signal('');
  readonly ovrSubtitle = signal('');
  readonly ovrSignatoryId = signal('');
  readonly certTemplate = signal<CertTemplate | null>(null);
  readonly sigOptions = signal<Opt[]>([]);

  reassignTo: string | null = null;
  readonly savingOwner = signal(false);
  readonly savedAt = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly activeSection = signal<Section>('general');

  /** "How drip modes work" help pop-up (LF4). */
  readonly dripHelpOpen = signal(false);
  // LF43: the slug is a short name only; no page or link uses it yet, so no "/c/" address is shown.
  readonly slugHelp = 'A short name for this course, made from the title. You can change it until you publish.';
  readonly granularityHelp = 'Per module: set one unlock day on each module, and all its lessons open together. Per lesson: set it on each lesson.';
  /** LF5 (DEC-106): validity counts from completion. OP193: wording agreed with the user 2026-12-05. */
  readonly validityHelp = 'How long a completion counts. When it runs out, the course shows as Expired for the learner; their progress is kept, and what they can still open is set in After access ends. Whether they do the course again is set in Re-enrolment policy. Empty means a completion never expires. A change applies to completions from now on; learners who already completed keep their end date.';
  /** OP194: wording agreed with the user 2026-12-05. */
  readonly dueHelp = "Days after enrolment by which the learner should finish. Used when enrolling from Users, the manager's Enrol team, and auto re-enrol, and suggested in Assign learners, where you can change it. Empty means no due date. A change applies to enrolments from now on.";
  /** LF12 (DEC-107): what happens when a completion expires. */
  readonly reEnrolHelp = "What happens when a learner's completion expires (see Validity period). None: the course just shows as Expired. Notify only: the learner and the admins get a notice, and an admin re-enrols them. Auto re-enrol: the learner is enrolled again at once and starts fresh (all lessons and quizzes again), with the course's default due date. If the learner is deactivated or the course is not published, admins get a notice instead.";
  /** SEC69 (batch 33): wording agreed with the user 2026-11-26. */
  readonly closedAccessHelp = 'What a learner can still open after their access ends: when their completion expires (see Validity period) or an admin cancels their enrolment. Progress never changes after access ends. Completed lessons only: they can look back at what they finished; other lessons show Access ended. All lessons: every lesson stays open to read. No lessons: they see the course outline only.';
  readonly dateModeHelp = 'Days after enrolment: each learner has their own timeline from the day they were enrolled. Fixed date: everyone gets it on the same calendar day, good for a batch that starts together.';

  readonly isDraft = computed(() => this.course.status === 'draft');
  readonly isScheduled = computed(() =>
    ['scheduled', 'scheduled_and_sequential'].includes(this.dripMode()),
  );

  async ngOnInit(): Promise<void> {
    const c = this.course;
    this.ownerId.set(c.owner?.id ?? null);
    this.categoryId.set(c.category?.id ?? null);
    this.duration.set(c.estimated_duration_minutes);
    this.slug.set(c.slug);
    this.dripMode.set(c.drip_mode);
    // LF4: show the saved schedule settings (they were never loaded, so the dropdowns looked empty
    // and choosing a scheduled mode again overwrote a saved "Per lesson" with "Per module").
    this.scheduleGranularity.set(c.schedule_granularity ?? null);
    this.scheduleDateMode.set(c.schedule_date_mode ?? null);
    this.dueDays.set(c.default_due_date_offset_days);
    this.validityDays.set(c.validity_period_days);
    this.reEnrol.set(c.re_enrolment_policy);
    this.closedAccess.set(c.closed_access ?? 'completed_only');
    this.syncAudience();
    void this.loadHistory();
    void this.loadDesignations(); // not awaited: the rest of the page does not wait for the list
    this.issuesCert.set(c.issues_certificate ?? true);
    this.ovrTitle.set(c.certificate_template_override_title ?? '');
    this.ovrSubtitle.set(c.certificate_template_override_subtitle ?? '');
    this.ovrSignatoryId.set(c.certificate_signatory_override_id ?? '');
    this.advancedOpen.set(!!(c.certificate_template_override_title || c.certificate_template_override_subtitle || c.certificate_signatory_override_id));
    if (this.isAdmin && this.certificates) try {
      const tpl = await this.certApi.getTemplate();
      this.certTemplate.set(tpl);
    } catch { /* non-fatal */ }
    if (this.isAdmin && this.certificates) try {
      const sigs = await this.certApi.listSignatories(false);
      this.sigOptions.set(sigs.signatories.map((s) => ({ label: `${s.full_name}, ${s.designation}`, value: s.id })));
    } catch { /* non-fatal */ }
    try {
      const cats = await this.categoriesApi.list();
      this.categoryOptions.set(cats.items.map((x) => ({ label: x.name, value: x.id })));
    } catch { /* non-fatal */ }
    if (this.isAdmin) try {
      this.allUsers.set(await this.usersApi.listAuthors());
    } catch { /* non-fatal */ }
  }

  private async savePatch(patch: UpdateCoursePayload): Promise<void> {
    if (this.readOnly) return; // OP188: nothing a read-only page could send would be accepted
    this.error.set(null);
    try {
      this.course = await this.api.update(this.course.id, patch);
      this.savedAt.set(Date.now());
      this.saved.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save settings.');
    }
  }

  // ---- field handlers (autosave) ----
  onCategory(v: string): void {
    if (!v) return; // LF82: a category can be changed, never cleared
    this.categoryId.set(v);
    void this.savePatch({ category_id: v });
  }
  onDuration(): void { void this.savePatch({ estimated_duration_minutes: this.numOrNull(this.duration()) }); }
  onSlug(): void {
    const s = this.slug().trim();
    if (s && s !== this.course.slug) void this.savePatch({ slug: s });
  }
  onDue(): void { void this.savePatch({ default_due_date_offset_days: this.numOrNull(this.dueDays()) }); }
  onValidity(): void { void this.savePatch({ validity_period_days: this.numOrNull(this.validityDays()) }); }
  onReEnrol(v: string): void { this.reEnrol.set(v); void this.savePatch({ re_enrolment_policy: v }); }
  onClosedAccess(v: 'completed_only' | 'all' | 'none'): void { this.closedAccess.set(v); void this.savePatch({ closed_access: v }); }

  // ---- M6 certificate config ----
  async toggleIssues(ev?: Event): Promise<void> {
    if (this.readOnly) return;
    if (!this.issuesCert()) {
      // OP197 (user 2026-12-05): learners who already completed get their certificate too, but
      // only after the admin confirms. The count is read fresh, so it is never out of date.
      const box = ev?.target as HTMLInputElement | undefined;
      if (box) box.checked = false; // stays off until saved
      let n = 0;
      try { n = (await this.api.get(this.course.id)).completed_without_certificate_count ?? 0; } catch { /* the save below decides */ }
      if (n > 0) {
        this.confirm.confirm({
          key: 'cert-on',
          header: 'Issue certificates to learners who already completed?',
          message: certificatesOnMessage(n),
          acceptLabel: 'Turn on and issue',
          rejectLabel: 'Cancel',
          accept: () => void this.saveIssues(true, true),
        });
        return;
      }
      await this.saveIssues(true, false);
      return;
    }
    this.advancedOpen.set(false);
    await this.saveIssues(false, false);
  }

  /** Saves the certificate switch; the switch then shows what the server holds. */
  private async saveIssues(on: boolean, issueToCompleted: boolean): Promise<void> {
    this.issuesCert.set(on);
    await this.savePatch(issueToCompleted ? { issues_certificate: on, issue_to_completed: true } : { issues_certificate: on });
    this.issuesCert.set(this.course.issues_certificate ?? true);
  }
  toggleAdvanced(): void { this.advancedOpen.update((v) => !v); }
  onOvrTitle(): void { void this.savePatch({ certificate_template_override_title: this.ovrTitle().trim() || null }); }
  onOvrSubtitle(): void { void this.savePatch({ certificate_template_override_subtitle: this.ovrSubtitle().trim() || null }); }
  onOvrSignatory(v: string): void { this.ovrSignatoryId.set(v); void this.savePatch({ certificate_signatory_override_id: v || null }); }

  defaultTitle(): string { return this.certTemplate()?.title ?? 'Certificate of Completion'; }
  defaultSubtitle(): string { return this.certTemplate()?.subtitle ?? '—'; }
  defaultSignatoryLabel(): string {
    const d = this.certTemplate()?.default_signatory;
    return d ? `${d.full_name}, ${d.designation}` : 'No default signatory set';
  }
  hasDefaultSignatory(): boolean { return !!this.certTemplate()?.default_signatory; }
  signatoryFormOptions(): Opt[] { return [{ label: 'Use workspace default', value: '' }, ...this.sigOptions()]; }

  /**
   * OP170 (DEC-218 Q5, user 2026-12-03 a): a change to the drip mode, unlock granularity or date
   * basis of a published course that has learners is confirmed first. Nothing is saved until then;
   * Cancel (or closing the box) keeps the old value.
   */
  private confirmDripChange(apply: () => void, undo: () => void): void {
    if (this.course.status !== 'published' || !this.course.enrolment_count) {
      apply();
      return;
    }
    this.confirm.confirm({
      key: 'drip-change',
      header: 'Change how lessons open?',
      message: 'This course is published and has learners. Learners keep the lessons they have completed. Unfinished lessons follow the new rule.',
      acceptLabel: 'Change it',
      rejectLabel: 'Cancel',
      accept: apply,
      reject: undo,
    });
  }

  /** Shows the saved value again in a dropdown whose change was cancelled. */
  private restoreSelect(sig: WritableSignal<string | null>, old: string | null): void {
    sig.set(null);
    setTimeout(() => sig.set(old));
  }

  setDrip(value: string): void {
    if (this.readOnly || value === this.dripMode()) return; // the selected card: nothing changes
    this.confirmDripChange(() => this.applyDrip(value), () => undefined);
  }

  private applyDrip(value: string): void {
    this.dripMode.set(value);
    const patch: UpdateCoursePayload = { drip_mode: value };
    if (['scheduled', 'scheduled_and_sequential'].includes(value)) {
      // backfill required sub-config so the publish gate is satisfiable
      if (!this.scheduleGranularity()) this.scheduleGranularity.set('module');
      if (!this.scheduleDateMode()) this.scheduleDateMode.set('relative_enrolment');
      patch.schedule_granularity = this.scheduleGranularity();
      patch.schedule_date_mode = this.scheduleDateMode();
    } else {
      this.scheduleGranularity.set(null);
      this.scheduleDateMode.set(null);
      patch.schedule_granularity = null;
      patch.schedule_date_mode = null;
    }
    void this.savePatch(patch);
  }
  onGranularity(v: string): void {
    const old = this.scheduleGranularity();
    if (v === old) return;
    this.confirmDripChange(
      () => { this.scheduleGranularity.set(v); void this.savePatch({ schedule_granularity: v }); },
      () => this.restoreSelect(this.scheduleGranularity, old),
    );
  }
  onDateMode(v: string): void {
    const old = this.scheduleDateMode();
    if (v === old) return;
    this.confirmDripChange(
      () => { this.scheduleDateMode.set(v); void this.savePatch({ schedule_date_mode: v }); },
      () => this.restoreSelect(this.scheduleDateMode, old),
    );
  }

  toggleSignatory(): void {
    this.signatoryOverride.update((v) => !v);
    if (!this.signatoryOverride()) {
      this.signatoryName.set('');
      this.signatoryTitle.set('');
      void this.savePatch({ signatory_name_override: null, signatory_title_override: null });
    }
  }
  onSignatory(): void {
    void this.savePatch({
      signatory_name_override: this.signatoryName().trim() || null,
      signatory_title_override: this.signatoryTitle().trim() || null,
    });
  }

  async reassign(): Promise<void> {
    if (!this.reassignTo) return;
    this.savingOwner.set(true);
    this.error.set(null);
    try {
      this.course = await this.api.reassignOwner(this.course.id, this.reassignTo);
      this.ownerId.set(this.course.owner?.id ?? null); // OP196: the new owner leaves the list, the old one comes back
      this.reassignTo = null;
      this.saved.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not reassign owner.');
    } finally {
      this.savingOwner.set(false);
    }
  }

  /** OP189: asks first; Cancel (or closing the box) changes nothing. */
  archive(): void {
    this.confirm.confirm({
      key: 'course-archive',
      ...ARCHIVE_CONFIRM,
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        this.error.set(null);
        try {
          this.course = await this.api.archive(this.course.id);
          this.saved.emit();
        } catch (err) {
          this.error.set(apiError(err).message ?? 'Could not archive the course.');
        }
      },
    });
  }
  /** OP189: back to Published, or to Draft if it was never published. */
  unarchive(): void {
    this.confirm.confirm({
      key: 'course-archive',
      ...unarchiveConfirm(!!this.course.published_at),
      accept: async () => {
        this.error.set(null);
        try {
          this.course = await this.api.unarchive(this.course.id);
          this.saved.emit();
        } catch (err) {
          this.error.set(apiError(err).message ?? 'Could not unarchive the course.');
        }
      },
    });
  }

  // ---- SW24 Audience ----
  private async loadDesignations(): Promise<void> {
    try {
      this.designations.set((await this.designationsApi.list()).items);
    } catch {
      this.designationsFailed.set(true); // the page says so; the gender ticks still work
    } finally {
      this.designationsLoading.set(false);
    }
  }

  private async loadHistory(): Promise<void> {
    try {
      this.history.set((await this.api.audienceHistory(this.course.id)).items);
      this.historyFailed.set(false);
    } catch {
      this.historyFailed.set(true);
    }
  }

  /** "Today, 30 Dec 2026", "Yesterday, ..." or only the date. */
  private historyDay(at: string): string {
    const day = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const date = day(new Date(at));
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return date === day(new Date()) ? `Today, ${date}` : date === day(yesterday) ? `Yesterday, ${date}` : date;
  }

  /** The mark of an entry: a tick on (or a course given by itself), a tick off (or taken back), or both. */
  historyKind(h: AudienceHistoryItem): 'on' | 'off' | 'both' {
    const ticks = !!h.ticked || !!h.unticked;
    const on = ticks ? !!h.ticked : h.given > 0;
    const off = ticks ? !!h.unticked : h.taken_back > 0;
    return on && off ? 'both' : off ? 'off' : 'on';
  }

  /** "Male, SahSanyojak" as single names, one chip each. */
  historyNames(list: string): string[] {
    return list.split(', ');
  }

  historyPeople(n: number): string {
    return `${n} ${n === 1 ? 'person' : 'people'}`;
  }

  historyTime(h: AudienceHistoryItem): string {
    return new Date(h.at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
  }

  isDesignationTicked(id: number): boolean { return this.tickedDesignations().has(id); }
  isGenderTicked(gender: AudienceGender): boolean { return this.audienceGenders().includes(gender); }

  /** A tick sends the whole list, so the saved list is always what the page shows. */
  onDesignationTick(id: number, on: boolean): void {
    if (this.readOnly) return;
    const ids = this.audienceDesignationIds().filter((x) => x !== id);
    if (on) ids.push(id);
    ids.sort((a, b) => a - b);
    this.audienceDesignationIds.set(ids);
    this.queueAudienceSave({ audience_designation_ids: ids });
  }

  clearDesignations(): void {
    if (this.readOnly || !this.audienceDesignationIds().length) return;
    this.audienceDesignationIds.set([]);
    this.queueAudienceSave({ audience_designation_ids: [] });
  }

  onGenderTick(gender: AudienceGender, on: boolean): void {
    if (this.readOnly) return;
    const genders = GENDER_ORDER.filter((g) => (g === gender ? on : this.audienceGenders().includes(g)));
    this.audienceGenders.set(genders);
    this.queueAudienceSave({ audience_genders: genders });
  }

  /**
   * Sends one audience save after the one before it has ended. When the last one has ended the
   * ticks are set to what the course holds, so a refused save puts them back to what is saved.
   */
  private queueAudienceSave(patch: UpdateCoursePayload): void {
    const seq = ++this.audienceSeq;
    this.audienceQueue = this.audienceQueue.then(async () => {
      await this.savePatch(patch); // never throws: it shows the error itself
      this.audienceResult.set(this.error() ? null : this.audienceText());
      if (seq === this.audienceSeq) {
        this.syncAudience();
        await this.loadHistory();
      }
    });
  }

  /** SW61: "The course was given to 4 people." after a tick; on a draft, when it will be given. */
  private audienceText(): string | null {
    if (this.course.status === 'draft') return this.course.audience_designation_ids?.length && this.course.audience_genders?.length ? 'The course is a draft. These people get it when you publish it.' : null;
    const change = this.course.audience_change;
    if (!change) return null;
    const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;
    const parts = [
      change.added ? `The course was given to ${people(change.added)}.` : '',
      change.removed ? `It was taken back from ${people(change.removed)}.` : '',
    ].filter(Boolean);
    return parts.join(' ') || 'Saved. Nobody new got the course.';
  }

  /** Shows the ticks the course holds. */
  private syncAudience(): void {
    this.audienceDesignationIds.set([...(this.course.audience_designation_ids ?? [])].sort((a, b) => a - b));
    const saved = this.course.audience_genders ?? [];
    this.audienceGenders.set(GENDER_ORDER.filter((g) => saved.includes(g)));
  }

  jumpTo(section: Section): void {
    this.activeSection.set(section);
    document.getElementById(`set-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ownerInitials(): string {
    const n = this.course.owner?.name ?? '';
    return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase() || '–';
  }

  private numOrNull(v: number | null): number | null {
    return v === null || (v as unknown as string) === '' ? null : Number(v);
  }
}

/** OP197: the confirm box text (wording agreed with the user 2026-12-05). */
export function certificatesOnMessage(n: number): string {
  return `${n} learner${n === 1 ? '' : 's'} completed this course while certificates were off. Turning certificates on issues a certificate to each of them now, and each gets a "Certificate earned" notice. Their certificate expires on the same day as their completion, as set by Validity period.`;
}
