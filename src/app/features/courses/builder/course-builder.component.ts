// src/app/features/courses/builder/course-builder.component.ts
import { certificatesShown, shownReadiness } from '../../../core/tenant/certificates';
import { Component, DestroyRef, HostListener, OnInit, ViewChild, computed, effect, inject, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Select } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { CourseChanges } from '../course-changes';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { ModulesApiService } from '../../../core/api/modules.api.service';
import { LessonsApiService } from '../../../core/api/lessons.api.service';
import {
  ChecklistSection,
  CourseDetail,
  DestructiveImpact,
  LessonContentType,
  PublishReadiness,
} from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { canManageCourse } from '../course-permissions';
import { archivedContentNote } from '../course-archive';
import { formatBytes, IMAGE_OPTIMISE_NOTE, tooLargeMessage, withinLimit } from '../../../core/upload/upload-limits';
import { UploadLimitsStore } from '../../../core/upload/upload-limits.store';
import { HasPendingChanges } from '../../../core/guards/pending-changes.guard';
import { LessonEditorComponent } from '../lesson-editor/lesson-editor.component';
import { CourseSettingsComponent } from '../settings/course-settings.component';
import { CourseCollaboratorsComponent } from '../collaborators/course-collaborators.component';
import { CourseEnrolmentsComponent } from '../enrolments/course-enrolments.component';
import { CourseAnalyticsComponent } from '../analytics/course-analytics.component';
import { UnlockFieldComponent, UnlockPatch } from '../unlock/unlock-field.component';
import { QuillEditorComponent } from 'ngx-quill';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { BillingLinkDirective } from '../../../shared/billing-link.directive';
import { fmtStorage, storageLevel, storagePercent, storageSplit } from '../../../shared/storage/storage-usage';
import { formatClipLength } from '../../../shared/format/clip-length';
import { installLinkBox } from '../../../shared/editor/quill-link';
import type Quill from 'quill';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

interface TreeLesson {
  id: string;
  title: string;
  content_type: LessonContentType;
  sort_order: number;
  is_required: boolean;
  estimated_duration_minutes: number | null;
  /** LF28: real clip length of a video/audio lesson. */
  media_duration_seconds?: number | null;
  /** LF4: saved unlock day (scheduled courses). */
  unlock_offset_days?: number | null;
  unlock_date?: string | null;
}
interface TreeModule {
  id: string;
  title: string;
  sort_order: number;
  /** LF4: saved unlock day (scheduled courses). */
  unlock_offset_days?: number | null;
  unlock_date?: string | null;
  lessons: TreeLesson[];
}

type Tab = 'content' | 'settings' | 'collaborators' | 'enrolments' | 'analytics';
/** Valid ?tab= values — anything else falls back to the default tab. */
const TABS: Tab[] = ['content', 'settings', 'collaborators', 'enrolments', 'analytics'];
const DEFAULT_TAB: Tab = 'content';
type SelKind = 'basics' | 'module' | 'lesson';

export const LESSON_TYPE_OPTIONS: { label: string; value: LessonContentType }[] = [
  { label: 'Video', value: 'video' },
  { label: 'PDF', value: 'pdf' },
  { label: 'Audio', value: 'audio' },
  { label: 'Text', value: 'text' },
  { label: 'Gallery', value: 'image_gallery' },
  { label: 'YouTube', value: 'youtube' },
  { label: 'Link', value: 'external_link' },
  // Quiz stays last — it's an assessment, not a content type you reach for by default.
  { label: 'Quiz', value: 'quiz' },
];

const TYPE_ICON_CLASS: Record<LessonContentType, string> = {
  video: 'lti-video',
  pdf: 'lti-pdf',
  audio: 'lti-audio',
  text: 'lti-text',
  quiz: 'lti-quiz',
  image_gallery: 'lti-gallery',
  youtube: 'lti-youtube',
  external_link: 'lti-link',
};

/**
 * Course builder (Module 3, mockups 03/04). Course header + tabs; two-pane
 * Content: left curriculum tree (Course basics + modules/lessons), center canvas
 * (basics form / module view with lesson cards + type picker / lesson editor).
 */
/** OP241: an upload message and its type. */
interface UploadNote { text: string; tone: 'busy' | 'ok' | 'error'; }

@Component({
  selector: 'app-course-builder',
  imports: [KeyActivateDirective, SelectAutoFilterDirective, UnlockFieldComponent, QuillEditorComponent, HelpTipComponent, BillingLinkDirective, 
    FormsModule,
    NgTemplateOutlet,
    Select,
    LessonEditorComponent,
    CourseSettingsComponent,
    CourseCollaboratorsComponent,
    CourseEnrolmentsComponent,
    CourseAnalyticsComponent,
    ConfirmDialog, // OP251
  ],
  templateUrl: './course-builder.component.html',
  styleUrls: ['./course-builder.component.scss'],
})
export class CourseBuilderComponent implements OnInit, HasPendingChanges {
  /** SW56: false = nothing here names certificates. */
  protected readonly certificates = certificatesShown();
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(MessageService);
  private confirm = inject(ConfirmationService);
  /** OP251: a leave box is open; a second click or the router must not open another. */
  private leaveAsking = false;
  private api = inject(CoursesApiService);
  private uploadLimits = inject(UploadLimitsStore);
  private authSvc = inject(AuthService);
  /** Assigning learners and enrolment changes are admin-only; an instructor sees enrolments read-only (LF3). */
  get isAdmin(): boolean { return this.authSvc.isAdminRole; }
  /** OP188: the owner or a workspace admin may publish; a collaborator edits content only. */
  get canManage(): boolean { return canManageCourse(this.isAdmin, this.authSvc.currentUser()?.id, this.course()?.owner?.id); }
  /** OP219: an archived course is read-only (the API refuses every edit); the Content tab says so. */
  readonly readOnly = computed(() => this.course()?.status === 'archived');
  get archivedNote(): string { return archivedContentNote(this.canManage); }
  private modulesApi = inject(ModulesApiService);
  private lessonsApi = inject(LessonsApiService);

  readonly lessonTypeOptions = LESSON_TYPE_OPTIONS;

  readonly courseId = signal<string>('');
  readonly course = signal<CourseDetail | null>(null);
  readonly modules = signal<TreeModule[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly tab = signal<Tab>(DEFAULT_TAB);

  // selection: which canvas to show
  readonly selKind = signal<SelKind>('basics');
  // SW69: every save in the lesson and quiz editors, also one that ends after its lesson was closed.
  private readonly lessonSaves = inject(CourseChanges).saved$.pipe(takeUntilDestroyed()).subscribe(() => void this.onLessonChanged());
  /** LF4: the unlock field shows in the scheduled modes, on modules or lessons per the granularity. */
  readonly unlockLevel = computed<'module' | 'lesson' | null>(() => {
    const c = this.course();
    if (!c || !['scheduled', 'scheduled_and_sequential'].includes(c.drip_mode)) return null;
    return c.schedule_granularity === 'module' || c.schedule_granularity === 'lesson' ? c.schedule_granularity : null;
  });
  readonly unlockDateMode = computed(() => this.course()?.schedule_date_mode ?? null);
  /** OP174: the workspace time zone named under fixed unlock dates. */
  readonly workspaceTimeZone = signal('Asia/Kolkata');
  readonly selTreeLesson = computed(() => {
    const id = this.selLessonId();
    return id ? this.modules().flatMap((m) => m.lessons).find((l) => l.id === id) ?? null : null;
  });

  readonly selModuleId = signal<string | null>(null);
  readonly selLessonId = signal<string | null>(null);
  readonly selType = signal<LessonContentType | null>(null);
  readonly selTitle = signal<string>('');
  readonly expanded = signal<Set<string>>(new Set());

  // ---- drag reorder (tree) ----
  readonly dragModuleId = signal<string | null>(null);
  readonly dragLesson = signal<{ id: string; moduleId: string } | null>(null);
  readonly dragOverModuleId = signal<string | null>(null);
  readonly dragOverLessonId = signal<string | null>(null);

  // selected lesson's editable fields (lesson-level, autosaved)
  readonly lTitle = signal('');
  readonly lDesc = signal('');
  readonly lRequired = signal(true);
  readonly lEstTime = signal<number | null>(null);
  /** LF28: real clip length (seconds) of the selected video/audio lesson, from the editor. */
  readonly lMediaSecs = signal<number | null>(null);
  readonly isMediaLesson = computed(() => this.selType() === 'video' || this.selType() === 'audio');
  readonly clipLength = formatClipLength;

  readonly lessonIndex = computed(() => {
    const mod = this.selectedModule();
    const id = this.selLessonId();
    if (!mod || !id) return 0;
    return mod.lessons.findIndex((l) => l.id === id) + 1;
  });

  // course basics (autosaved)
  readonly bTitle = signal('');
  readonly bShortDesc = signal('');
  readonly bFullDesc = signal('');
  /** LF19: the Full description editor keeps to bold, italic, underline and link. */
  readonly descQuillModules = { toolbar: [['bold', 'italic', 'underline', 'link']] };
  /** LF46: the shared Link box (opens empty, checks the address). */
  onDescEditorCreated(q: Quill): void {
    installLinkBox(q);
  }
  // LF50: how learners really see each image (measured on the learner app, desktop / tablet / phone).
  readonly coverHelp = 'Learners see the cover cropped: a wide strip on course cards and a small square on Home and on phones. Keep the main subject and any text in the centre. For the small squares, add a square thumbnail below.';
  readonly thumbHelp = 'Used in the small square tiles on the learner Home page and on the course page on phones. If empty, the cover is cut to a square.';
  readonly fullDescHelp = 'Shown on the course page learners see. Select text to make it bold, italic or underlined, or to add a link.';
  /** LF19: also save shortly after each change, because the link box takes focus out of the editor before the link is added. */
  private descTimer: ReturnType<typeof setTimeout> | null = null;
  /** The last Full description sent; the API returns a cleaned copy, so compare with what we sent to avoid repeat saves. */
  private lastSentDesc: string | null = null;
  private readonly descCleanup = inject(DestroyRef).onDestroy(() => { if (this.descTimer) this.flushFullDesc(); });
  onFullDescChange(v: string | null): void {
    this.bFullDesc.set(v ?? '');
    if (this.descTimer) clearTimeout(this.descTimer);
    this.descTimer = setTimeout(() => this.flushFullDesc(), 800);
  }
  flushFullDesc(): void {
    if (this.descTimer) { clearTimeout(this.descTimer); this.descTimer = null; }
    void this.saveBasics('full_description');
  }
  readonly savedAt = signal<number | null>(null);
  /** Count of in-flight autosave requests — drives the Google-Docs-style status pill. */
  private readonly inflight = signal(0);
  /** True while the embedded lesson editor is saving/uploading media. */
  readonly editorBusy = signal(false);
  readonly autosaveStatus = computed<'idle' | 'saving' | 'saved'>(() =>
    this.inflight() > 0 || this.editorBusy() ? 'saving' : this.savedAt() ? 'saved' : 'idle',
  );
  /** Any in-flight autosave or media upload — blocks leaving the page until it settles. */
  readonly busySaving = computed(() => this.inflight() > 0 || this.editorBusy());
  /** OP160 step 3: the open quiz has an unfinished question that is not saved yet. */
  readonly editorUnfinished = signal(false);
  /** OP241: the message under the cover / thumbnail with its type (error red, busy grey, ok green). */
  readonly coverInfo = signal<UploadNote | null>(null);
  readonly coverPreview = signal<string | null>(null);
  readonly thumbInfo = signal<UploadNote | null>(null);
  readonly thumbPreview = signal<string | null>(null);
  /** OP195: true while a thumbnail Remove is saving (stops a double click). */
  readonly thumbRemoving = signal(false);

  // module title inline edit
  readonly mTitle = signal('');

  // publish readiness
  readonly readiness = signal<PublishReadiness | null>(null);
  readonly publishOpen = signal(false);
  readonly publishing = signal(false);
  readonly collaboratorCount = signal(0);
  readonly enrolmentCount = signal<number | null>(null);

  @ViewChild(CourseEnrolmentsComponent) private enrolments?: CourseEnrolmentsComponent;

  readonly lessonCount = computed(() =>
    this.modules().reduce((sum, m) => sum + m.lessons.length, 0),
  );
  /** OP187 (user 2026-12-05): "N to go" counts the red rows the drawer shows, not the server's issues. */
  readonly blockingCount = computed(
    () => this.readiness()?.checklist.reduce((n, sec) => n + sec.gates.filter((g) => g.status === 'fail').length, 0) ?? 0,
  );
  readonly selectedModule = computed(() =>
    this.modules().find((m) => m.id === this.selModuleId()) ?? null,
  );
  readonly courseIncomplete = computed(() => {
    const c = this.course();
    return !!c && !c.cover_image_url; // LF25: the full description is optional
  });

  // add-module modal
  readonly moduleModalOpen = signal(false);
  readonly fModuleTitle = signal('');
  // add-lesson modal
  readonly lessonModalOpen = signal(false);
  readonly lessonModuleId = signal<string | null>(null);
  readonly fLessonTitle = signal('');
  // null until the admin picks one — the content type is a deliberate choice, not
  // a default to fall into.
  readonly fLessonType = signal<LessonContentType | null>(null);
  readonly saving = signal(false);

  // destructive-warn modal
  readonly warnOpen = signal(false);
  readonly warnMessage = signal('');
  readonly warnLoading = signal(false);
  readonly warnImpact = signal<DestructiveImpact | null>(null);
  readonly warnKind = signal<'module' | 'lesson'>('lesson');
  /** OP79: the workspace's retention days for deleted content, read once when a delete dialog first opens. */
  readonly retentionDays = signal(30);
  private retentionLoaded = false;
  readonly deleteRuleHelp = computed(
    () => `You can't restore it yourself. After ${this.retentionDays()} days its videos and files are removed from storage.`,
  );
  readonly warnTargetName = signal('');
  readonly warnTargetMeta = signal('');
  private pendingDelete: { kind: 'module' | 'lesson'; id: string; moduleId?: string } | null = null;

  async ngOnInit(): Promise<void> {
    void this.uploadLimits.load(); // LF83: live upload limits
    const id = this.route.snapshot.paramMap.get('id')!;
    this.courseId.set(id);
    // Restore the tab from ?tab= so a refresh doesn't drop you back on Content.
    const t = this.route.snapshot.queryParamMap.get('tab');
    if (t && TABS.includes(t as Tab)) this.tab.set(t as Tab);
    await this.load();
  }

  /** Native "Leave site?" prompt on tab close / refresh / hard navigation while a save or upload is running. */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(e: BeforeUnloadEvent): void {
    if (this.busySaving() || this.editorUnfinished()) {
      e.preventDefault();
      e.returnValue = ''; // required for the browser to show the dialog
    }
  }

  /** In-app route guard: confirm before navigating away mid-upload/save (OP251: the app's own box). */
  canDeactivate(): boolean | Promise<boolean> {
    if (this.editorUnfinished()) return this.confirmLeaveEditor();
    if (!this.busySaving()) return true;
    if (this.leaveAsking) return false;
    return this.askLeave(
      'Leave this page?',
      'An upload or save is still in progress. If you leave now, those changes may be lost.',
      'Stay',
    );
  }

  /**
   * OP160 step 3: an unfinished quiz question lives only on this page. Ask before anything that
   * closes the quiz editor (another lesson, module, tab or page). True = go ahead.
   */
  async confirmLeaveEditor(): Promise<boolean> {
    if (!this.editorUnfinished()) return true;
    if (this.leaveAsking) return false;
    const ok = await this.askLeave(
      'Leave the quiz editor?',
      'You have an unfinished quiz question. It is saved only once it has its text, two options and the right answer. If you leave, the unfinished question will be lost.',
      'Keep editing',
    );
    if (ok) this.editorUnfinished.set(false);
    return ok;
  }

  /** OP251 (wording agreed 2026-12-10): the app's own leave box. True = Leave anyway. */
  private askLeave(header: string, message: string, stayLabel: string): Promise<boolean> {
    this.leaveAsking = true;
    return new Promise<boolean>((resolve) => {
      const done = (leave: boolean) => {
        setTimeout(() => (this.leaveAsking = false)); // after the box has closed
        resolve(leave);
      };
      this.confirm.confirm({
        key: 'builder-leave',
        header,
        message,
        acceptLabel: 'Leave anyway',
        rejectLabel: stayLabel,
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-text',
        accept: () => done(true),
        reject: () => done(false),
      });
    });
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const tree = await this.api.tree(this.courseId());
      this.applyCourse(tree.course);
      if (tree.workspace_time_zone) this.workspaceTimeZone.set(tree.workspace_time_zone);
      this.modules.set(
        [...tree.modules]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((m) => ({
            id: m.id,
            title: m.title,
            sort_order: m.sort_order,
            unlock_offset_days: m.unlock_offset_days ?? null,
            unlock_date: m.unlock_date ?? null,
            lessons: [...m.lessons]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((l) => ({
                id: l.id,
                title: l.title,
                content_type: l.content_type,
                sort_order: l.sort_order,
                is_required: l.is_required,
                estimated_duration_minutes: l.estimated_duration_minutes,
                media_duration_seconds: l.media_duration_seconds ?? null,
                unlock_offset_days: l.unlock_offset_days ?? null,
                unlock_date: l.unlock_date ?? null,
              })),
          })),
      );
      // expand all modules by default on load
      this.expanded.set(new Set(this.modules().map((m) => m.id)));
      this.error.set(null);
      void this.refreshReadiness();
      void this.refreshCollaboratorCount();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load the course.');
    } finally {
      this.loading.set(false);
    }
  }

  private applyCourse(c: CourseDetail): void {
    this.course.set(c);
    this.bTitle.set(c.title);
    this.bShortDesc.set(c.short_description);
    this.bFullDesc.set(c.full_description ?? '');
    this.lastSentDesc = null;
  }

  private readinessSeq = 0;
  /** The one check behind both the button's "N to go" and the panel. SW69: only the newest answer counts. */
  private async refreshReadiness(): Promise<void> {
    const seq = ++this.readinessSeq;
    try {
      const r = await this.api.publishReadiness(this.courseId());
      if (seq === this.readinessSeq) this.readiness.set(shownReadiness(r));
    } catch {
      /* non-fatal */
    }
  }
  private async refreshCollaboratorCount(): Promise<void> {
    try {
      const res = await this.api.listCollaborators(this.courseId());
      this.collaboratorCount.set(res.collaborators?.length ?? 0);
    } catch {
      /* non-fatal */
    }
  }

  back(): void {
    this.router.navigate(['/courses']);
  }
  async setTab(t: Tab): Promise<boolean> {
    if (t !== this.tab() && !(await this.confirmLeaveEditor())) return false;
    this.tab.set(t);
    // Mirror the tab into the URL so refresh/share lands on the same tab.
    // replaceUrl keeps tab switches out of the back-history, as before.
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: t === DEFAULT_TAB ? null : t },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    return true;
  }

  /** Open the assign-learners wizard (delegates to the enrolments tab component). */
  assignLearners(): void {
    const c = this.course();
    if (c?.status !== 'published') {
      this.toast.add({ severity: 'warn', summary: 'Publish first', detail: 'Publish the course before assigning learners.', life: 3000 });
      return;
    }
    this.enrolments?.openAssign();
  }

  // ---- selection ----
  async selectBasics(): Promise<void> {
    if (!(await this.confirmLeaveEditor())) return;
    this.selKind.set('basics');
    this.selModuleId.set(null);
    this.selLessonId.set(null);
  }
  async selectModule(m: TreeModule): Promise<void> {
    if (!(await this.confirmLeaveEditor())) return;
    this.selKind.set('module');
    this.selModuleId.set(m.id);
    this.selLessonId.set(null);
    this.mTitle.set(m.title);
    this.expanded.update((s) => new Set(s).add(m.id));
  }
  async selectLesson(l: TreeLesson, moduleId: string): Promise<void> {
    if (l.id !== this.selLessonId() && !(await this.confirmLeaveEditor())) return;
    this.selKind.set('lesson');
    this.selModuleId.set(moduleId);
    this.selLessonId.set(l.id);
    this.selType.set(l.content_type);
    this.selTitle.set(l.title);
    // seed editable fields from the tree node, then refine with the full lesson
    this.lTitle.set(l.title);
    this.lDesc.set('');
    this.lRequired.set(l.is_required);
    this.lEstTime.set(l.estimated_duration_minutes);
    this.lMediaSecs.set(l.media_duration_seconds ?? null);
    void this.loadLessonDetail(l.id);
  }

  private async loadLessonDetail(lessonId: string): Promise<void> {
    try {
      const full = await this.lessonsApi.get(lessonId);
      if (this.selLessonId() !== lessonId) return; // selection changed
      this.lTitle.set(full.title);
      this.lDesc.set(full.description ?? '');
      this.lRequired.set(full.is_required);
      this.lEstTime.set(full.estimated_duration_minutes);
    } catch {
      /* non-fatal */
    }
  }

  /**
   * Runs an autosave request with a Google-Docs-style status: the header shows
   * "Saving…" (with a spinner) while any request is in flight, flipping to
   * "Saved" only once the API resolves. Errors propagate to the caller.
   */
  private async autosave<T>(op: () => Promise<T>): Promise<T> {
    this.inflight.update((n) => n + 1);
    try {
      const result = await op();
      this.savedAt.set(Date.now());
      return result;
    } finally {
      this.inflight.update((n) => n - 1);
    }
  }

  /** Saves a lesson field; true when the API accepted it. */
  private async saveLessonPatch(patch: Record<string, unknown>): Promise<boolean> {
    const id = this.selLessonId();
    if (!id) return false;
    try {
      const updated = await this.autosave(() => this.lessonsApi.update(id, patch, { ownMessage: true }));
      // reflect title in the tree + selected display
      this.modules.update((ms) =>
        ms.map((m) =>
          m.id === this.selModuleId()
            ? {
                ...m,
                lessons: m.lessons.map((l) =>
                  l.id === id
                    ? { ...l, title: updated.title, is_required: updated.is_required, estimated_duration_minutes: updated.estimated_duration_minutes }
                    : l,
                ),
              }
            : m,
        ),
      );
      this.selTitle.set(updated.title);
      void this.refreshReadiness();
      return true;
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the lesson.');
      return false;
    }
  }

  saveLessonTitle(): void {
    const t = this.lTitle().trim();
    if (t && t !== this.selTitle()) void this.saveLessonPatch({ title: t });
  }
  saveLessonDesc(): void {
    void this.saveLessonPatch({ description: this.lDesc().trim() || null });
  }
  async toggleRequired(): Promise<void> {
    const before = this.lRequired();
    this.lRequired.set(!before);
    // OP176: the API refuses to make the last required lesson of a published course Optional; the
    // switch then shows the saved value again (the reason is in the error banner).
    if (!(await this.saveLessonPatch({ is_required: !before }))) this.lRequired.set(before);
  }
  saveEstTime(): void {
    const v = this.lEstTime();
    void this.saveLessonPatch({ estimated_duration_minutes: v === null || (v as unknown as string) === '' ? null : Number(v) });
  }
  toggleExpand(id: string, ev: Event): void {
    ev.stopPropagation();
    this.expanded.update((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  isExpanded(id: string): boolean {
    return this.expanded().has(id);
  }
  moduleIndex(id: string): number {
    return this.modules().findIndex((m) => m.id === id) + 1;
  }

  // ---- drag reorder ----
  clearDrag(): void {
    this.dragModuleId.set(null);
    this.dragLesson.set(null);
    this.dragOverModuleId.set(null);
    this.dragOverLessonId.set(null);
  }
  onModuleDragStart(m: TreeModule, ev: DragEvent): void {
    ev.stopPropagation();
    if (this.readOnly()) { ev.preventDefault(); return; } // OP219
    this.dragModuleId.set(m.id);
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', m.id);
    }
  }
  onModuleDragOver(ev: DragEvent, m: TreeModule): void {
    if (!this.dragModuleId()) return; // only while dragging a module
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    if (this.dragOverModuleId() !== m.id) this.dragOverModuleId.set(m.id);
  }
  async onModuleDrop(target: TreeModule): Promise<void> {
    const fromId = this.dragModuleId();
    this.clearDrag();
    if (!fromId || fromId === target.id) return;
    const arr = [...this.modules()];
    const fromIdx = arr.findIndex((x) => x.id === fromId);
    const toIdx = arr.findIndex((x) => x.id === target.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    this.modules.set(arr); // optimistic
    try {
      await this.modulesApi.reorder(this.courseId(), arr.map((x) => x.id), { ownMessage: true });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not reorder modules.');
      await this.load();
    }
  }
  onLessonDragStart(l: TreeLesson, moduleId: string, ev: DragEvent): void {
    ev.stopPropagation();
    if (this.readOnly()) { ev.preventDefault(); return; } // OP219
    this.dragLesson.set({ id: l.id, moduleId });
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', l.id);
    }
  }
  onLessonDragOver(ev: DragEvent, l: TreeLesson, moduleId: string): void {
    const d = this.dragLesson();
    if (!d || d.moduleId !== moduleId) return; // reorder only within the same module
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    if (this.dragOverLessonId() !== l.id) this.dragOverLessonId.set(l.id);
  }
  async onLessonDrop(target: TreeLesson, moduleId: string): Promise<void> {
    const d = this.dragLesson();
    this.clearDrag();
    if (!d || d.moduleId !== moduleId || d.id === target.id) return;
    const mods = [...this.modules()];
    const mi = mods.findIndex((m) => m.id === moduleId);
    if (mi < 0) return;
    const lessons = [...mods[mi].lessons];
    const fromIdx = lessons.findIndex((x) => x.id === d.id);
    const toIdx = lessons.findIndex((x) => x.id === target.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = lessons.splice(fromIdx, 1);
    lessons.splice(toIdx, 0, moved);
    mods[mi] = { ...mods[mi], lessons };
    this.modules.set(mods); // optimistic
    try {
      await this.lessonsApi.reorder(moduleId, lessons.map((x) => x.id), { ownMessage: true });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not reorder lessons.');
      await this.load();
    }
  }
  typeIconClass(t: LessonContentType): string {
    return TYPE_ICON_CLASS[t];
  }
  lessonTypeLabel(t: LessonContentType): string {
    return LESSON_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t;
  }

  // ---- course basics autosave ----
  async saveBasics(field: 'title' | 'short_description' | 'full_description'): Promise<void> {
    const c = this.course();
    if (!c) return;
    const patch: Record<string, string> = {};
    if (field === 'title') {
      if (this.bTitle().trim() === c.title) return;
      patch['title'] = this.bTitle().trim();
    } else if (field === 'short_description') {
      if (this.bShortDesc().trim() === c.short_description) return;
      patch['short_description'] = this.bShortDesc().trim();
    } else {
      if (this.bFullDesc() === (this.lastSentDesc ?? c.full_description ?? '')) return;
      // Quill 2 writes every space as &nbsp;, which stops lines wrapping on the learner page; send normal spaces.
      patch['full_description'] = this.bFullDesc().replace(/&nbsp;|\u00A0/g, ' ');
    }
    // Record exactly what this request sends (the text may change while it is in flight); undo on failure so it is retried.
    const prevSent = this.lastSentDesc;
    if (field === 'full_description') this.lastSentDesc = this.bFullDesc();
    try {
      this.course.set(await this.autosave(() => this.api.update(this.courseId(), patch, { ownMessage: true })));
      void this.refreshReadiness();
    } catch (err) {
      if (field === 'full_description') this.lastSentDesc = prevSent;
      this.error.set(apiError(err).message ?? 'Could not save changes.');
    }
  }
  /**
   * Inline (data-URL) image cap. Base64 inflates bytes ~4/3, so 5 MB is the
   * largest file that still fits the API's 12 MB JSON body limit.
   */
  // The live cap on inline data-URL course art (LF83, platform settings).
  get IMAGE_MAX_BYTES(): number {
    return this.uploadLimits.limits().courseImage;
  }
  /** Help text under the cover and thumbnail pickers (LF83: the live limit). */
  readonly imageOptimiseNote = IMAGE_OPTIMISE_NOTE; // LF67
  get imageMaxLabel(): string {
    return formatBytes(this.IMAGE_MAX_BYTES);
  }

  onCoverSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // allow re-selecting the same file
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      this.coverInfo.set({ text: 'Please choose a PNG, JPG, or WebP image.', tone: 'error' });
      return;
    }
    if (!withinLimit(file, this.IMAGE_MAX_BYTES)) {
      this.coverInfo.set({ text: tooLargeMessage(file, this.IMAGE_MAX_BYTES, 'The cover image'), tone: 'error' });
      return;
    }
    this.coverPreview.set(URL.createObjectURL(file));
    this.coverInfo.set({ text: 'Uploading…', tone: 'busy' });
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string;
        this.course.set(await this.autosave(() => this.api.update(this.courseId(), { cover_image_url: dataUrl }, { ownMessage: true })));
        this.coverInfo.set({ text: 'Cover saved.', tone: 'ok' });
        void this.refreshReadiness();
      } catch (err) {
        this.coverInfo.set({ text: apiError(err).message ?? 'Could not save the cover image.', tone: 'error' });
      }
    };
    reader.readAsDataURL(file);
  }

  /** Square (1:1) thumbnail upload — complements the 16:9 cover. Mirrors onCoverSelected. */
  onThumbSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // allow re-selecting the same file
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      this.thumbInfo.set({ text: 'Please choose a PNG, JPG, or WebP image.', tone: 'error' });
      return;
    }
    if (!withinLimit(file, this.IMAGE_MAX_BYTES)) {
      this.thumbInfo.set({ text: tooLargeMessage(file, this.IMAGE_MAX_BYTES, 'The thumbnail'), tone: 'error' });
      return;
    }
    this.thumbPreview.set(URL.createObjectURL(file));
    this.thumbInfo.set({ text: 'Uploading…', tone: 'busy' });
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string;
        this.course.set(await this.autosave(() => this.api.update(this.courseId(), { thumbnail_url: dataUrl }, { ownMessage: true })));
        this.thumbInfo.set({ text: 'Thumbnail saved.', tone: 'ok' });
      } catch (err) {
        this.thumbInfo.set({ text: apiError(err).message ?? 'Could not save the thumbnail.', tone: 'error' });
      }
    };
    reader.readAsDataURL(file);
  }

  /** OP195: clears the optional square thumbnail; learners then see the cover cut to a square. */
  async removeThumb(): Promise<void> {
    if (this.thumbRemoving()) return;
    this.thumbRemoving.set(true);
    try {
      this.course.set(await this.autosave(() => this.api.update(this.courseId(), { thumbnail_url: null }, { ownMessage: true })));
      this.thumbPreview.set(null);
      this.thumbInfo.set({ text: 'Thumbnail removed.', tone: 'ok' });
    } catch (err) {
      this.thumbInfo.set({ text: apiError(err).message ?? 'Could not remove the thumbnail.', tone: 'error' });
    } finally {
      this.thumbRemoving.set(false);
    }
  }

  // ---- module inline title ----
  async saveModuleTitle(): Promise<void> {
    const m = this.selectedModule();
    const title = this.mTitle().trim();
    if (!m || !title || title === m.title) return;
    try {
      await this.autosave(() => this.modulesApi.update(m.id, { title }, { ownMessage: true }));
      this.modules.update((ms) => ms.map((x) => (x.id === m.id ? { ...x, title } : x)));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not rename module.');
    }
  }

  // ---- LF4 unlock day (module or lesson) ----
  async saveModuleUnlock(moduleId: string, patch: UnlockPatch): Promise<void> {
    try {
      await this.autosave(() => this.modulesApi.update(moduleId, patch, { ownMessage: true }));
      this.modules.update((ms) => ms.map((m) => (m.id === moduleId ? { ...m, ...patch } : m)));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the unlock day.');
      this.modules.update((ms) => ms.map((m) => ({ ...m })));
    }
  }

  async saveLessonUnlock(lessonId: string, patch: UnlockPatch): Promise<void> {
    try {
      await this.autosave(() => this.lessonsApi.update(lessonId, patch, { ownMessage: true }));
      this.modules.update((ms) => ms.map((m) => ({ ...m, lessons: m.lessons.map((l) => (l.id === lessonId ? { ...l, ...patch } : l)) })));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the unlock day.');
    }
  }

  // ---- add module ----
  openAddModule(): void {
    if (this.readOnly()) return; // OP219
    this.fModuleTitle.set('');
    this.moduleModalOpen.set(true);
  }
  async saveModule(): Promise<void> {
    const title = this.fModuleTitle().trim();
    if (!title) return;
    this.saving.set(true);
    try {
      const m = await this.modulesApi.create(this.courseId(), { title }, { ownMessage: true });
      const node: TreeModule = { id: m.id, title: m.title, sort_order: m.sort_order, lessons: [] };
      this.modules.update((ms) => [...ms, node]);
      this.moduleModalOpen.set(false);
      void this.selectModule(node);
      void this.refreshReadiness();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not add module.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- add lesson ----
  openAddLesson(moduleId: string, type?: LessonContentType): void {
    if (this.readOnly()) return; // OP219
    this.lessonModuleId.set(moduleId);
    this.fLessonTitle.set('');
    // The type-grid entry point passes an explicit type; the plain "Add lesson"
    // row leaves it unset.
    this.fLessonType.set(type ?? null);
    this.lessonModalOpen.set(true);
  }
  async saveLesson(): Promise<void> {
    const title = this.fLessonTitle().trim();
    const moduleId = this.lessonModuleId();
    const contentType = this.fLessonType();
    if (!title || !moduleId || !contentType) return;
    this.saving.set(true);
    try {
      const l = await this.lessonsApi.create(moduleId, { title, content_type: contentType }, { ownMessage: true });
      const node: TreeLesson = {
        id: l.id,
        title: l.title,
        content_type: l.content_type,
        sort_order: l.sort_order,
        is_required: l.is_required,
        estimated_duration_minutes: l.estimated_duration_minutes,
        media_duration_seconds: null, // LF28: a new lesson has no file yet
      };
      this.modules.update((ms) =>
        ms.map((m) => (m.id === moduleId ? { ...m, lessons: [...m.lessons, node] } : m)),
      );
      this.lessonModalOpen.set(false);
      void this.selectLesson(node, moduleId);
      void this.refreshReadiness();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not add lesson.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- delete (destructive warn) ----
  async confirmDeleteModule(m: TreeModule, ev: Event): Promise<void> {
    ev.stopPropagation();
    this.pendingDelete = { kind: 'module', id: m.id };
    this.warnKind.set('module');
    this.warnTargetName.set(m.title || 'Untitled module');
    this.warnTargetMeta.set(`${m.lessons.length} lesson${m.lessons.length === 1 ? '' : 's'}`);
    await this.openWarn('delete_module', m.id);
  }
  async confirmDeleteLesson(moduleId: string, l: TreeLesson, ev: Event): Promise<void> {
    ev.stopPropagation();
    this.pendingDelete = { kind: 'lesson', id: l.id, moduleId };
    this.warnKind.set('lesson');
    this.warnTargetName.set(l.title || 'Untitled lesson');
    this.warnTargetMeta.set(this.lessonTypeLabel(l.content_type));
    await this.openWarn('delete_lesson', l.id);
  }
  private async openWarn(action: string, targetId: string): Promise<void> {
    this.warnImpact.set(null);
    this.warnMessage.set('');
    this.warnLoading.set(true);
    this.warnOpen.set(true);
    // OP156: the deleted-courses list is admin-only (an instructor got a "Not allowed" toast); the
    // impact check below brings the days for everyone.
    if (!this.retentionLoaded && this.isAdmin) {
      // A failure keeps the default 30; the next dialog tries again.
      this.api.listDeleted().then((r) => {
        this.retentionDays.set(r.retention_days || 30);
        this.retentionLoaded = true;
      }).catch(() => undefined);
    }
    try {
      const impact = await this.api.destructiveImpact(this.courseId(), action, targetId);
      this.warnImpact.set(impact);
      this.warnMessage.set(impact.warning_message);
      // OP156: the real days for everyone; the deleted-courses list it also reads is for admins only.
      if (impact.retention_days) { this.retentionDays.set(impact.retention_days); this.retentionLoaded = true; }
    } catch {
      this.warnMessage.set('');
    } finally {
      this.warnLoading.set(false);
    }
  }
  /** OP96: "1 learner has" / "2 learners have", for the delete dialog's lines. */
  learnersHave(n: number): string {
    return `${n} learner${n === 1 ? ' has' : 's have'}`;
  }
  cancelWarn(): void {
    this.warnOpen.set(false);
    this.pendingDelete = null;
  }
  async doDelete(): Promise<void> {
    const p = this.pendingDelete;
    if (!p) return;
    this.saving.set(true);
    try {
      if (p.kind === 'module') {
        await this.modulesApi.remove(p.id, { ownMessage: true });
        this.modules.update((ms) => ms.filter((m) => m.id !== p.id));
        if (this.selModuleId() === p.id) void this.selectBasics();
      } else {
        // The dialog above IS the informed consent (OP96: how many learners have
        // progress on it and how many complete the course), so ask the API to
        // force-delete. The server only honours it when the workspace allows deleting
        // lessons with learner progress; the dialog already disables Delete otherwise.
        await this.lessonsApi.remove(p.id, true, { ownMessage: true });
        this.modules.update((ms) =>
          ms.map((m) => (m.id === p.moduleId ? { ...m, lessons: m.lessons.filter((l) => l.id !== p.id) } : m)),
        );
        if (this.selLessonId() === p.id && p.moduleId) {
          const mod = this.modules().find((m) => m.id === p.moduleId);
          if (mod) void this.selectModule(mod);
        }
      }
      this.warnOpen.set(false);
      this.pendingDelete = null;
      void this.refreshReadiness();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not delete.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- publish ----
  async openPublish(): Promise<void> {
    this.publishOpen.set(true);
    await this.refreshReadiness();
  }
  closePublish(): void {
    this.publishOpen.set(false);
  }
  /** OP187: a lesson named under a red row opens in the Content tab. */
  async openLessonFromChecklist(lessonId: string): Promise<void> {
    for (const m of this.modules()) {
      const l = m.lessons.find((x) => x.id === lessonId);
      if (!l) continue;
      this.closePublish();
      // OP251: one answer only; the lesson opens after the tab change was allowed.
      if (this.tab() !== 'content' && !(await this.setTab('content'))) return;
      this.expanded.update((s) => new Set(s).add(m.id));
      await this.selectLesson(l, m.id);
      return;
    }
  }
  sectionPass(s: ChecklistSection): number {
    return s.gates.filter((g) => g.status === 'pass').length;
  }
  sectionFill(s: ChecklistSection): string {
    return s.gates.length ? `${Math.round((this.sectionPass(s) / s.gates.length) * 100)}%` : '0%';
  }
  sectionState(s: ChecklistSection): 'full' | 'partial' | 'blocked' {
    const p = this.sectionPass(s);
    if (p === s.gates.length) return 'full';
    return p === 0 ? 'blocked' : 'partial';
  }
  async doPublish(): Promise<void> {
    this.publishing.set(true);
    try {
      await this.api.publish(this.courseId(), { ownMessage: true });
      this.publishOpen.set(false);
      this.applyCourse(await this.api.get(this.courseId()));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not publish.');
    } finally {
      this.publishing.set(false);
    }
  }

  async onSettingsSaved(): Promise<void> {
    this.applyCourse(await this.api.get(this.courseId()));
    this.savedAt.set(Date.now());
    void this.refreshReadiness();
  }

  /**
   * Estimated time from an uploaded file. LF28: for video/audio it always follows the file (the
   * field is read-only there); for a PDF it only fills an empty field.
   */
  onMediaDuration(minutes: number): void {
    const cur = this.lEstTime();
    if (!this.isMediaLesson() && cur !== null && (cur as unknown as string) !== '') return;
    this.lEstTime.set(minutes);
    this.saveEstTime();
  }

  /** Lesson content saved/uploaded — refresh the course (storage pill) and mark "Saved". */
  async onLessonChanged(): Promise<void> {
    this.savedAt.set(Date.now());
    void this.refreshReadiness();
    try {
      const c = await this.api.get(this.courseId());
      // SW69: a save can end after the admin went on to the course basics; keep what is typed there.
      if (this.selKind() === 'basics') this.course.set(c);
      else this.applyCourse(c);
    } catch {
      /* non-fatal — status/pill just stays as-is */
    }
  }

  // ---- display helpers ----
  // ---- LF22: storage pill (this course) with a ring and a pop-up (workspace against the plan) ----
  readonly fmt = fmtStorage;
  readonly storageUsageNow = computed(() => this.authSvc.workspace()?.usage?.storage ?? null);
  readonly storagePctNow = computed(() => storagePercent(this.storageUsageNow()));
  readonly storageLevelNow = computed(() => storageLevel(this.storagePctNow()));
  readonly storageSplitNow = computed(() => storageSplit(this.course()?.storage_bytes ?? 0, this.storageUsageNow()));
  /** Ring fill: the workspace's share of the plan (a sliver stays visible). */
  readonly ringDash = computed(() => {
    const p = this.storagePctNow() ?? 0;
    const v = Math.min(100, Math.max(p > 0 ? 4 : 0, p));
    return `${v} 100`;
  });
  readonly billingUrl = computed(() => this.authSvc.workspace()?.billingUrl ?? null);
  readonly storageOpen = signal(false);
  toggleStorage(ev: Event): void {
    ev.stopPropagation();
    this.storageOpen.update((o) => !o);
  }
  @HostListener('document:click')
  closeStorageOnOutsideClick(): void { if (this.storageOpen()) this.storageOpen.set(false); }
  // Escape for the storage pop-up is handled in onEscapeOp95 below: Angular keeps only one
  // @HostListener per event in a class, so a second one here was silently dropped (OP108).
  /** Refresh the workspace numbers when the builder opens and whenever this course's size changes (uploads, text). */
  private lastStorageSeen: number | null = null;
  private readonly storageRefresh = effect(() => {
    const bytes = this.course()?.storage_bytes;
    if (bytes === undefined || bytes === this.lastStorageSeen) return;
    this.lastStorageSeen = bytes;
    void untracked(() => this.authSvc.loadWorkspaceStatus());
  });
  relativeTime(iso: string | undefined): string {
    if (!iso) return '';
    const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (sec < 60) return 'just now';
    const min = sec / 60;
    if (min < 60) return `${Math.floor(min)} min ago`;
    const hr = min / 60;
    if (hr < 24) return `${Math.floor(hr)} hour${Math.floor(hr) === 1 ? '' : 's'} ago`;
    const day = hr / 24;
    if (day < 2) return 'yesterday';
    if (day < 30) return `${Math.floor(day)} days ago`;
    const mo = day / 30;
    if (mo < 12) return `${Math.floor(mo)} month${Math.floor(mo) === 1 ? '' : 's'} ago`;
    return `${Math.floor(day / 365)} year(s) ago`;
  }

  /** OP95: Escape does what clicking the backdrop does (the top one first). OP108: the storage pop-up too. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.storageOpen()) this.storageOpen.set(false);
    else if (this.warnOpen()) this.cancelWarn();
    else if (this.publishOpen()) this.closePublish();
    else if (this.lessonModalOpen()) this.lessonModalOpen.set(false);
    else if (this.moduleModalOpen()) this.moduleModalOpen.set(false);
  }
}
