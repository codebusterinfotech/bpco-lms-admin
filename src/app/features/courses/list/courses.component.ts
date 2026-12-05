// src/app/features/courses/list/courses.component.ts
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { Router } from '@angular/router';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { CourseListItem, CourseStatus, DeletedCourse } from '../../../core/api/course.types';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ARCHIVE_CONFIRM, unarchiveConfirm } from '../course-archive';
import { apiError } from '../../../core/api/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { canManageCourse } from '../course-permissions';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { BillingLinkDirective } from '../../../shared/billing-link.directive';
import { fmtStorage, storageLevel, storagePercent } from '../../../shared/storage/storage-usage';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

type StatusFilter = 'all' | CourseStatus | 'deleted';
type SortValue = 'created_at_desc' | 'updated_at_desc' | 'title_asc' | 'sort_order_asc';

interface SelectOption {
  label: string;
  value: string;
}

/**
 * Courses list (Module 3). Matches admin-ui-packet/mockups/01-courses-list.html:
 * segmented status filter + category/sort selects + result count (no search —
 * the admin list stays "sort + status filter only"; FTS lives in the learner
 * catalog, M8). Thumbnails, status-dot badges, owner avatars, relative dates,
 * row overflow menu, dimmed archived rows.
 */
@Component({
  selector: 'app-courses',
  imports: [KeyActivateDirective, SelectAutoFilterDirective, FormsModule, Select, ConfirmDialog, HelpTipComponent, BillingLinkDirective],
  templateUrl: './courses.component.html',
  styleUrl: './courses.component.scss',
})
export class CoursesComponent implements OnInit {
  private api = inject(CoursesApiService);
  private confirm = inject(ConfirmationService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private toast = inject(MessageService);

  // ---- LF22: workspace storage against the plan (all courses that are not deleted) ----
  private readonly storage = computed(() => this.auth.workspace()?.usage?.storage ?? null);
  readonly storageUsed = computed(() => fmtStorage(this.storage()?.usedBytes));
  readonly storageMax = computed(() => (this.storage()?.maxBytes ? fmtStorage(this.storage()!.maxBytes) : null));
  readonly storagePct = computed(() => storagePercent(this.storage()));
  readonly storageLevel = computed(() => storageLevel(this.storagePct()));
  readonly billingUrl = computed(() => this.auth.workspace()?.billingUrl ?? null);
  readonly isAdmin = this.auth.isAdminRole;
  /** OP188: Archive (and Unarchive) are for the course owner and workspace admins. */
  canManage(c: CourseListItem): boolean { return canManageCourse(this.isAdmin, this.auth.currentUser()?.id, c.owner?.id); }
  readonly storageHelp = "Storage is shared by all courses in your workspace, including drafts and archived ones. Deleted courses stop counting. Each course's size is in the Storage column.";

  private readonly all = signal<CourseListItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly statusFilter = signal<StatusFilter>('all');
  readonly sort = signal<SortValue>('created_at_desc');
  readonly categoryFilter = signal<string>('');
  readonly openMenuId = signal<string | null>(null);

  readonly statusTabs: { label: string; value: StatusFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' },
    // LF35: read-only list of deleted courses, admins only.
    ...(this.isAdmin ? [{ label: 'Deleted', value: 'deleted' as StatusFilter }] : []),
  ];
  readonly showingDeleted = computed(() => this.statusFilter() === 'deleted');

  // ---- LF35: Deleted tab (read-only) and the delete window ----
  readonly deleted = signal<DeletedCourse[]>([]);
  /** The workspace's retention days for deleted content (from the API; 30 by default). */
  readonly retentionDays = signal(30);
  readonly deletedHelp = computed(
    () => `Deleted courses are kept for ${this.retentionDays()} days. After that, their videos and files are removed from storage. This can't be undone.`,
  );
  readonly deleteTarget = signal<CourseListItem | null>(null);
  readonly deleteWord = signal('');
  readonly deleteAck = signal(false);
  /** OP198: learners who have the course in My Courses, from the list or from the API's answer if more enrolled since. */
  readonly deleteEnrolled = signal(0);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly deleteHelp = computed(
    () => `It is removed from the course list and from your learners' My Courses, and stops counting towards your storage at once. Certificates already issued for it stay valid and stay in learners' libraries. You can't restore it yourself. After ${this.retentionDays()} days its videos and files are removed from storage.`,
  );
  readonly canDelete = computed(
    () => this.deleteWord() === 'delete' && (this.deleteEnrolled() === 0 || this.deleteAck()) && !this.deleting(),
  );
  readonly sortOptions: SelectOption[] = [
    { label: 'Newest first', value: 'created_at_desc' },
    { label: 'Recently updated', value: 'updated_at_desc' },
    { label: 'Title A–Z', value: 'title_asc' },
    { label: 'Custom order', value: 'sort_order_asc' },
  ];
  /** Drag-to-reorder is only meaningful in "Custom order" mode. */
  readonly canReorder = computed(() => this.sort() === 'sort_order_asc');
  readonly dragId = signal<string | null>(null);
  readonly dragOverId = signal<string | null>(null);
  readonly categoryOptions = signal<SelectOption[]>([]);
  readonly categoryFilterOptions = computed<SelectOption[]>(() => [
    { label: 'All categories', value: '' },
    ...this.categoryOptions(),
  ]);
  readonly categoryFormOptions = computed<SelectOption[]>(() =>
    this.categoryOptions(),
  );

  // ---- create modal ----
  readonly modalOpen = signal(false);
  readonly fTitle = signal('');
  readonly fShortDesc = signal('');
  readonly fCategoryId = signal<string | null>(null);
  // LF43: editable slug. Follows the title until the admin types in the box.
  readonly fSlug = signal('');
  readonly slugEdited = signal(false);
  readonly slugError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly modalError = signal<string | null>(null);
  readonly canSave = computed(
    () =>
      this.fTitle().trim().length > 0 &&
      this.fShortDesc().trim().length > 0 &&
      this.fCategoryId() !== null &&
      !this.saving(),
  );

  // Slug made from the title (matches backend slugify); what the box shows until the admin edits it.
  readonly titleSlug = computed(() => (this.fTitle().trim() ? this.slugify(this.fTitle()) : ''));
  readonly slugValue = computed(() => (this.slugEdited() ? this.fSlug() : this.titleSlug()));

  onSlugInput(v: string): void {
    this.fSlug.set(v);
    this.slugEdited.set(true);
    this.slugError.set(null);
  }
  /** On leaving the box: clean it like the API does; an emptied box follows the title again. */
  cleanSlug(): void {
    if (!this.slugEdited()) return;
    const s = this.fSlug().trim();
    if (!s) this.slugEdited.set(false);
    else this.fSlug.set(this.slugify(s));
  }

  private slugify(input: string): string {
    return (
      input
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 140) || 'course'
    );
  }

  readonly rows = computed(() => this.all());
  readonly total = computed(() => this.all().length);
  readonly publishedCount = computed(
    () => this.all().filter((c) => c.status === 'published').length,
  );

  async ngOnInit(): Promise<void> {
    void this.auth.loadWorkspaceStatus(); // LF22: fresh storage numbers for the meter
    if (this.isAdmin) void this.loadDeleted(); // LF35: the retention days for the delete window
    await this.reload();
    try {
      const cats = await this.api.listCategories();
      this.categoryOptions.set(cats.items.map((c) => ({ label: c.name, value: c.id })));
    } catch {
      /* non-fatal */
    }
  }

  private async reload(): Promise<void> {
    if (this.showingDeleted()) return this.loadDeleted(true);
    this.loading.set(true);
    try {
      const res = await this.api.list({
        status: this.statusFilter() as Exclude<StatusFilter, 'deleted'>,
        sort: this.sort(),
        category_id: this.categoryFilter() || undefined,
        limit: 100,
      });
      this.all.set(res.items);
      this.error.set(null);
    } catch {
      this.error.set('Could not load courses.');
    } finally {
      this.loading.set(false);
    }
  }

  async setStatus(value: StatusFilter): Promise<void> {
    if (this.statusFilter() === value) return;
    this.statusFilter.set(value);
    await this.reload();
  }
  async setSort(value: string): Promise<void> {
    this.sort.set(value as SortValue);
    await this.reload();
  }
  async setCategory(value: string): Promise<void> {
    this.categoryFilter.set(value);
    await this.reload();
  }

  private goto(id: string): void {
    this.router.navigate(['/courses', id]);
  }
  open(id: string): void {
    // In "Custom order" mode the row is a drag target, so a click shouldn't
    // navigate — open a course from the ⋮ menu (Edit) instead.
    if (this.canReorder()) return;
    this.goto(id);
  }
  toggleMenu(id: string, ev: Event): void {
    ev.stopPropagation();
    this.openMenuId.update((c) => (c === id ? null : id));
  }

  // ---- drag reorder (Custom order mode only) ----
  onDragStart(course: CourseListItem, ev: DragEvent): void {
    if (!this.canReorder()) return;
    this.dragId.set(course.id);
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      // Required for Firefox to actually initiate the drag.
      ev.dataTransfer.setData('text/plain', course.id);
    }
  }
  onDragOver(ev: DragEvent, course: CourseListItem): void {
    if (!this.canReorder()) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    if (this.dragOverId() !== course.id) this.dragOverId.set(course.id);
  }
  onDragEnd(): void {
    this.dragId.set(null);
    this.dragOverId.set(null);
  }
  async onDrop(target: CourseListItem): Promise<void> {
    const fromId = this.dragId();
    this.dragId.set(null);
    this.dragOverId.set(null);
    if (!this.canReorder() || !fromId || fromId === target.id) return;
    const arr = [...this.all()];
    const fromIdx = arr.findIndex((c) => c.id === fromId);
    const toIdx = arr.findIndex((c) => c.id === target.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    this.all.set(arr); // optimistic
    try {
      await this.api.reorder(arr.map((c) => c.id));
    } catch {
      this.error.set('Could not save the new order.');
      await this.reload();
    }
  }

  // ---- create ----
  openCreate(): void {
    this.fTitle.set('');
    this.fShortDesc.set('');
    this.fCategoryId.set(null);
    this.fSlug.set('');
    this.slugEdited.set(false);
    this.slugError.set(null);
    this.modalError.set(null);
    this.modalOpen.set(true);
  }
  closeModal(): void {
    this.modalOpen.set(false);
  }
  async save(): Promise<void> {
    if (!this.canSave()) return;
    this.cleanSlug();
    this.saving.set(true);
    this.modalError.set(null);
    this.slugError.set(null);
    try {
      // Always send the slug shown, so a taken one is reported instead of saved as "-2".
      const created = await this.api.create({
        title: this.fTitle().trim(),
        short_description: this.fShortDesc().trim(),
        category_id: this.fCategoryId() ?? undefined,
        slug: this.slugValue() || undefined,
      });
      this.modalOpen.set(false);
      this.router.navigate(['/courses', created.id]);
    } catch (err) {
      const e = apiError(err);
      if (e.code === 'slug_taken') this.slugError.set('That slug is already in use. Try another.');
      else this.modalError.set(e.message ?? 'Could not create the course.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- row actions ----
  edit(c: CourseListItem, ev: Event): void {
    ev.stopPropagation();
    this.openMenuId.set(null);
    this.goto(c.id);
  }
  /** OP189: asks first; Cancel (or closing the box) changes nothing. */
  archive(c: CourseListItem, ev: Event): void {
    ev.stopPropagation();
    this.openMenuId.set(null);
    this.confirm.confirm({
      key: 'course-archive',
      ...ARCHIVE_CONFIRM,
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.api.archive(c.id);
          await this.reload();
        } catch (err) {
          this.error.set(apiError(err).message ?? 'Could not archive the course.');
        }
      },
    });
  }
  /** OP189: back to Published, or to Draft if it was never published. */
  unarchive(c: CourseListItem, ev: Event): void {
    ev.stopPropagation();
    this.openMenuId.set(null);
    this.confirm.confirm({
      key: 'course-archive',
      ...unarchiveConfirm(!!c.published_at),
      accept: async () => {
        try {
          await this.api.unarchive(c.id);
          await this.reload();
        } catch (err) {
          this.error.set(apiError(err).message ?? 'Could not unarchive the course.');
        }
      },
    });
  }
  /** LF35: the Deleted tab's rows and the workspace's retention days. */
  private async loadDeleted(showLoading = false): Promise<void> {
    if (showLoading) this.loading.set(true);
    try {
      const res = await this.api.listDeleted();
      this.deleted.set(res.courses);
      this.retentionDays.set(res.retention_days || 30);
      if (showLoading) this.error.set(null);
    } catch {
      if (showLoading) this.error.set('Could not load deleted courses.');
    } finally {
      if (showLoading) this.loading.set(false);
    }
  }

  openDelete(c: CourseListItem, ev: Event): void {
    ev.stopPropagation();
    this.openMenuId.set(null);
    this.deleteTarget.set(c);
    this.deleteWord.set('');
    this.deleteAck.set(false);
    this.deleteEnrolled.set(c.learners_with_course ?? 0); // OP198: who would lose it, each once
    this.deleteError.set(null);
  }
  closeDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }
  async confirmDelete(): Promise<void> {
    const c = this.deleteTarget();
    if (!c || !this.canDelete()) return;
    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await this.api.deleteCourse(c.id, this.deleteEnrolled() > 0 && this.deleteAck());
      this.deleting.set(false);
      this.deleteTarget.set(null);
      this.toast.add({ severity: 'success', summary: 'Course deleted', detail: `${c.title} was deleted.`, life: 4000 });
      void this.auth.loadWorkspaceStatus(); // storage drops at once
      void this.loadDeleted();
      await this.reload();
    } catch (err) {
      const e = apiError(err);
      if (e.code === 'course_has_enrolments') {
        // Learners enrolled since the list loaded: show the warning and ask for the tick.
        this.deleteEnrolled.set(Number(e.details?.['enrolment_count']) || 1);
        this.deleteAck.set(false);
      }
      this.deleteError.set(e.message ?? 'Could not delete the course.');
      this.deleting.set(false);
    }
  }
  /** "9 Nov 2026" */
  dayMonthYear(iso: string): string {
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  notYet(ev: Event): void {
    ev.stopPropagation();
    this.openMenuId.set(null);
    this.error.set('Duplicate and learner preview arrive in a later module.');
  }

  // ---- display helpers ----
  isIncomplete(c: CourseListItem): boolean {
    return c.status === 'draft' && !c.cover_image_url;
  }
  initials(name: string | undefined | null): string {
    if (!name) return '–';
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }
  /** LF22: same format as the storage meter and the builder ("1 KB", "5 MB", "2.1 GB"). */
  formatStorage(bytes: number): string {
    return fmtStorage(bytes);
  }
  relativeTime(iso: string): string {
    const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (sec < 60) return 'Just now';
    const min = sec / 60;
    if (min < 60) return `${Math.floor(min)} min ago`;
    const hr = min / 60;
    if (hr < 24) return `${Math.floor(hr)} hour${Math.floor(hr) === 1 ? '' : 's'} ago`;
    const day = hr / 24;
    if (day < 2) return 'Yesterday';
    if (day < 7) return `${Math.floor(day)} days ago`;
    const wk = day / 7;
    if (wk < 5) return `${Math.floor(wk)} week${Math.floor(wk) === 1 ? '' : 's'} ago`;
    const mo = day / 30;
    if (mo < 12) return `${Math.floor(mo)} month${Math.floor(mo) === 1 ? '' : 's'} ago`;
    return `${Math.floor(day / 365)} year(s) ago`;
  }

  /** OP95: Escape does what clicking the backdrop does (the top one first). */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.deleteTarget()) this.closeDelete();
    else if (this.modalOpen()) this.closeModal();
  }
}
