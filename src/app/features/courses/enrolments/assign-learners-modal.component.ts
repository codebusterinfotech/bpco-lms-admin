// src/app/features/courses/enrolments/assign-learners-modal.component.ts
import { Component, HostListener, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import {
  EnrolmentsApiService,
  AssignPayload,
  AssignSummary,
  DryRunResponse,
  DueDateMode,
} from '../../../core/api/enrolments.api.service';
import { UsersApiService } from '../../../core/api/users.api.service';
import { CohortsApiService } from '../../../core/api/cohorts.api.service';
import { DepartmentsApiService } from '../../../core/api/departments.api.service';
import { apiError } from '../../../core/api/api-error';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

type PickerTab = 'users' | 'cohorts' | 'departments';
type Kind = 'user' | 'cohort' | 'department';
interface PickItem { id: string; name: string; meta: string; }
interface Chosen { id: string; name: string; kind: Kind; }

/** Assign-learners 4-step wizard (mockups 02a–02d). */
@Component({
  selector: 'app-assign-learners',
  imports: [KeyActivateDirective, FormsModule, ConfirmDialog],
  templateUrl: './assign-learners-modal.component.html',
  styleUrl: './assign-learners-modal.component.scss',
})
export class AssignLearnersModalComponent implements OnInit {
  @Input({ required: true }) courseId!: string;
  @Input() courseTitle = '';
  @Input() courseSubtitle = '';
  @Input() courseDefaultDueDays: number | null = null;
  @Input() coursePublished = true;

  /** Emits the commit summary when learners were assigned (parent refetches). */
  @Output() assigned = new EventEmitter<AssignSummary>();
  @Output() closed = new EventEmitter<void>();

  private api = inject(EnrolmentsApiService);
  private usersApi = inject(UsersApiService);
  private cohortsApi = inject(CohortsApiService);
  private deptApi = inject(DepartmentsApiService);
  private confirm = inject(ConfirmationService);
  /** OP250: the discard box is open (Escape or a backdrop click must not open a second one). */
  private readonly discardAsking = signal(false);

  readonly step = signal<1 | 2 | 3 | 4>(1);
  readonly pickerTab = signal<PickerTab>('users');
  readonly listLoading = signal(false);
  readonly items = signal<PickItem[]>([]);
  readonly chosen = signal<Chosen[]>([]);
  search = '';
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  // due date
  dueMode = signal<DueDateMode>('relative');
  relativeDays = 30;
  absoluteDate = '';

  // dry-run
  readonly dryRunning = signal(false);
  readonly dryRun = signal<DryRunResponse | null>(null);
  private dryTimer: ReturnType<typeof setTimeout> | null = null;

  // submit
  idempotencyKey = '';
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly result = signal<AssignSummary | null>(null);

  readonly chosenByKind = computed(() => ({
    user: this.chosen().filter((c) => c.kind === 'user'),
    cohort: this.chosen().filter((c) => c.kind === 'cohort'),
    department: this.chosen().filter((c) => c.kind === 'department'),
  }));
  readonly resolvedCount = computed(() => this.dryRun()?.resolved_target_size ?? 0);
  /** LF55: learners are picked but their count has not come back yet (shown as "Counting…", never 0). */
  readonly counting = computed(() => this.chosen().length > 0 && (this.dryRun() === null || this.dryRunning()));
  // Plain methods: read ngModel-bound plain props (relativeDays/absoluteDate),
  // so they must re-run each CD cycle rather than only on signal changes.
  relativeValid(): boolean { return this.relativeDays >= 1 && this.relativeDays <= 365; }
  absoluteValid(): boolean { return !!this.absoluteDate && new Date(this.absoluteDate).getTime() > Date.now(); }
  dueValid(): boolean {
    switch (this.dueMode()) {
      case 'relative': return this.relativeValid();
      case 'absolute': return this.absoluteValid();
      default: return true;
    }
  }

  ngOnInit(): void {
    this.idempotencyKey = this.uuid();
    if (this.courseDefaultDueDays != null) this.relativeDays = this.courseDefaultDueDays;
    void this.loadList();
  }

  // ---- step 1: picker -------------------------------------------------------

  setTab(tab: PickerTab): void {
    this.pickerTab.set(tab);
    this.search = '';
    void this.loadList();
  }

  onSearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.loadList(), 300);
  }

  async loadList(): Promise<void> {
    this.listLoading.set(true);
    const tab = this.pickerTab();
    try {
      if (tab === 'users') {
        const res = await this.usersApi.list({ q: this.search || undefined, status: 'active', pageSize: 50 });
        this.items.set(res.items.map((u) => ({
          id: u.id, name: u.name,
          meta: [u.email, u.department?.name, u.designation].filter(Boolean).join(' · '),
        })));
      } else if (tab === 'cohorts') {
        const res = await this.cohortsApi.list({ q: this.search || undefined, pageSize: 50 });
        this.items.set(res.items.map((c) => ({ id: c.id, name: c.name, meta: `${c.memberCount} member${c.memberCount === 1 ? '' : 's'}` })));
      } else {
        const res = await this.deptApi.list(this.search || undefined);
        this.items.set(res.items.map((d) => ({ id: d.id, name: d.name, meta: 'Department' })));
      }
    } catch {
      this.items.set([]);
    } finally {
      this.listLoading.set(false);
    }
  }

  private tabKind(): Kind {
    return this.pickerTab() === 'users' ? 'user' : this.pickerTab() === 'cohorts' ? 'cohort' : 'department';
  }
  isChosen(id: string): boolean {
    return this.chosen().some((c) => c.id === id && c.kind === this.tabKind());
  }
  togglePick(item: PickItem): void {
    const kind = this.tabKind();
    const exists = this.chosen().some((c) => c.id === item.id && c.kind === kind);
    if (exists) this.chosen.set(this.chosen().filter((c) => !(c.id === item.id && c.kind === kind)));
    else this.chosen.set([...this.chosen(), { id: item.id, name: item.name, kind }]);
    this.scheduleDryRun();
  }
  removeChosen(c: Chosen): void {
    this.chosen.set(this.chosen().filter((x) => !(x.id === c.id && x.kind === c.kind)));
    this.scheduleDryRun();
  }
  tabCount(tab: PickerTab): number {
    const kind: Kind = tab === 'users' ? 'user' : tab === 'cohorts' ? 'cohort' : 'department';
    return this.chosen().filter((c) => c.kind === kind).length;
  }

  chipClass(kind: Kind): string {
    return kind === 'cohort' ? 'chip-row-item--cohort' : kind === 'department' ? 'chip-row-item--dept' : 'chip-row-item--ind';
  }

  // ---- dry-run (debounced) --------------------------------------------------

  private payload(): AssignPayload {
    const by = this.chosenByKind();
    const value = this.dueMode() === 'relative' ? this.relativeDays : this.dueMode() === 'absolute' ? this.absoluteDate : undefined;
    return {
      course_id: this.courseId,
      targets: {
        user_ids: by.user.map((c) => c.id),
        cohort_ids: by.cohort.map((c) => c.id),
        department_ids: by.department.map((c) => c.id),
      },
      due_date_mode: this.dueMode(),
      due_date_value: value,
    };
  }

  scheduleDryRun(): void {
    if (this.dryTimer) clearTimeout(this.dryTimer);
    if (!this.chosen().length) { this.dryRun.set(null); return; }
    this.dryTimer = setTimeout(() => this.runDryRun(), 400);
  }

  async runDryRun(): Promise<void> {
    if (!this.chosen().length) { this.dryRun.set(null); return; }
    this.dryRunning.set(true);
    try {
      this.dryRun.set(await this.api.dryRun(this.payload()));
    } catch {
      this.dryRun.set(null);
    } finally {
      this.dryRunning.set(false);
    }
  }

  // ---- navigation -----------------------------------------------------------

  goStep(s: 1 | 2 | 3 | 4): void {
    this.step.set(s);
    if (s === 3) void this.runDryRun(); // refresh preflight with full payload
  }
  next(): void {
    if (this.step() === 1 && this.chosen().length) {
      // LF55: fetch the count now instead of after the 400 ms wait, so step 2 shows it at once.
      if (this.dryTimer) { clearTimeout(this.dryTimer); this.dryTimer = null; void this.runDryRun(); }
      this.goStep(2);
    }
    else if (this.step() === 2 && this.dueValid()) this.goStep(3);
  }
  back(): void {
    if (this.step() === 2) this.goStep(1);
    else if (this.step() === 3) this.goStep(2);
  }

  // ---- step 2: due date preview --------------------------------------------

  dueSummaryText(): string {
    switch (this.dueMode()) {
      case 'none': return 'No due date';
      case 'relative': return `${this.relativeDays} day${this.relativeDays === 1 ? '' : 's'} from enrolment`; // LF45
      case 'absolute': return this.absoluteDate ? new Date(this.absoluteDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
      case 'course_default': return `Course default (${this.courseDefaultDueDays} day${this.courseDefaultDueDays === 1 ? '' : 's'})`;
    }
  }

  // ---- step 3: submit -------------------------------------------------------

  get skipCount(): number {
    const p = this.dryRun()?.preview;
    return p ? p.skipped_duplicate + (p.skipped_ended ?? 0) + p.skipped_deactivated_user : 0;
  }

  async submit(): Promise<void> {
    this.submitting.set(true);
    this.submitError.set(null);
    try {
      const res = await this.api.assign(this.payload(), this.idempotencyKey);
      this.result.set(res.summary);
      this.assigned.emit(res.summary);
      this.goStep(4);
    } catch (err) {
      this.submitError.set(apiError(err).message ?? 'Could not assign learners.');
    } finally {
      this.submitting.set(false);
    }
  }

  // ---- step 4 ---------------------------------------------------------------

  assignMore(): void {
    this.idempotencyKey = this.uuid();
    this.chosen.set([]);
    this.dryRun.set(null);
    this.result.set(null);
    this.dueMode.set('relative');
    this.relativeDays = this.courseDefaultDueDays ?? 30;
    this.absoluteDate = '';
    this.pickerTab.set('users');
    this.search = '';
    this.step.set(1);
    void this.loadList();
  }

  close(): void { this.closed.emit(); }

  /** OP250: with people ticked, ask in the app's own box (was the browser's confirm). */
  requestClose(): void {
    if (this.discardAsking()) return;
    if (this.step() === 4 || !this.chosen().length) {
      this.close();
      return;
    }
    this.discardAsking.set(true);
    // Cleared a moment later: the same Escape press that closes the box also reaches onEscapeOp95.
    const done = () => setTimeout(() => this.discardAsking.set(false));
    this.confirm.confirm({
      key: 'assign-discard',
      header: 'Discard your selection?',
      message: 'The people you ticked are not assigned yet. If you close now, your selection is lost.',
      acceptLabel: 'Discard',
      rejectLabel: 'Keep selecting',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => {
        done();
        this.close();
      },
      reject: done,
    });
  }

  private uuid(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.requestClose();
  }
}
