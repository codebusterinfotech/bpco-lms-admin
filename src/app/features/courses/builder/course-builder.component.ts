// src/app/features/courses/course-builder.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { ModulesApiService } from '../../../core/api/modules.api.service';
import { LessonsApiService } from '../../../core/api/lessons.api.service';
import {
  CourseDetail,
  LessonContentType,
  PublishReadiness,
} from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';
import { LessonEditorComponent } from '../lesson-editor/lesson-editor.component';
import { CourseSettingsComponent } from '../settings/course-settings.component';
import { CourseCollaboratorsComponent } from '../collaborators/course-collaborators.component';

interface TreeLesson {
  id: string;
  title: string;
  content_type: LessonContentType;
  sort_order: number;
}
interface TreeModule {
  id: string;
  title: string;
  sort_order: number;
  lessons: TreeLesson[];
}

type Tab = 'content' | 'settings' | 'collaborators';

export const LESSON_TYPE_OPTIONS: { label: string; value: LessonContentType }[] = [
  { label: 'Text', value: 'text' },
  { label: 'Video', value: 'video' },
  { label: 'PDF', value: 'pdf' },
  { label: 'Audio', value: 'audio' },
  { label: 'YouTube', value: 'youtube' },
  { label: 'Image gallery', value: 'image_gallery' },
  { label: 'External link', value: 'external_link' },
  { label: 'Quiz', value: 'quiz' },
];

/**
 * Course builder (Module 3, mockups 03/04). Hosts the content tree + lesson
 * editor, the settings and collaborators tabs, the publish drawer, and the
 * destructive-edit warn modal. The tree is held in component state so the
 * builder stays usable even before the preview/tree endpoint ships.
 */
@Component({
  selector: 'app-course-builder',
  imports: [
    FormsModule,
    RouterLink,
    Select,
    LessonEditorComponent,
    CourseSettingsComponent,
    CourseCollaboratorsComponent,
  ],
  templateUrl: './course-builder.component.html',
  styleUrls: ['../courses-shared.scss', './course-builder.component.scss'],
})
export class CourseBuilderComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(CoursesApiService);
  private modulesApi = inject(ModulesApiService);
  private lessonsApi = inject(LessonsApiService);

  readonly lessonTypeOptions = LESSON_TYPE_OPTIONS;

  readonly courseId = signal<string>('');
  readonly course = signal<CourseDetail | null>(null);
  readonly modules = signal<TreeModule[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly treeNotice = signal<string | null>(null);

  readonly tab = signal<Tab>('content');
  readonly selectedLessonId = signal<string | null>(null);
  readonly selectedType = signal<LessonContentType | null>(null);
  readonly selectedTitle = signal<string>('');

  // add-module modal
  readonly moduleModalOpen = signal(false);
  readonly fModuleTitle = signal('');

  // add-lesson modal
  readonly lessonModalOpen = signal(false);
  readonly lessonModuleId = signal<string | null>(null);
  readonly fLessonTitle = signal('');
  readonly fLessonType = signal<LessonContentType>('text');

  readonly saving = signal(false);

  // destructive-warn modal
  readonly warnOpen = signal(false);
  readonly warnMessage = signal('');
  private pendingDelete: { kind: 'module' | 'lesson'; id: string; moduleId?: string } | null = null;

  // publish drawer
  readonly publishOpen = signal(false);
  readonly readiness = signal<PublishReadiness | null>(null);
  readonly publishing = signal(false);

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.courseId.set(id);
    await this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.course.set(await this.api.get(this.courseId()));
      try {
        const tree = await this.api.tree(this.courseId());
        this.modules.set(
          [...tree.modules]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((m) => ({
              id: m.id,
              title: m.title,
              sort_order: m.sort_order,
              lessons: [...m.lessons]
                .sort((a, b) => a.sort_order - b.sort_order)
                .map((l) => ({ id: l.id, title: l.title, content_type: l.content_type, sort_order: l.sort_order })),
            })),
        );
        this.treeNotice.set(null);
      } catch {
        this.modules.set([]);
        this.treeNotice.set('Course structure preview is unavailable; newly added items show here for this session.');
      }
      this.error.set(null);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load the course.');
    } finally {
      this.loading.set(false);
    }
  }

  setTab(t: Tab): void { this.tab.set(t); }

  selectLesson(l: TreeLesson): void {
    this.selectedLessonId.set(l.id);
    this.selectedType.set(l.content_type);
    this.selectedTitle.set(l.title);
  }

  lessonTypeLabel(t: LessonContentType): string {
    return LESSON_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t;
  }

  // ---- add module ----
  openAddModule(): void { this.fModuleTitle.set(''); this.moduleModalOpen.set(true); }
  async saveModule(): Promise<void> {
    const title = this.fModuleTitle().trim();
    if (!title) return;
    this.saving.set(true);
    try {
      const m = await this.modulesApi.create(this.courseId(), { title });
      this.modules.update((ms) => [...ms, { id: m.id, title: m.title, sort_order: m.sort_order, lessons: [] }]);
      this.moduleModalOpen.set(false);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not add module.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- add lesson ----
  openAddLesson(moduleId: string): void {
    this.lessonModuleId.set(moduleId);
    this.fLessonTitle.set('');
    this.fLessonType.set('text');
    this.lessonModalOpen.set(true);
  }
  async saveLesson(): Promise<void> {
    const title = this.fLessonTitle().trim();
    const moduleId = this.lessonModuleId();
    if (!title || !moduleId) return;
    this.saving.set(true);
    try {
      const l = await this.lessonsApi.create(moduleId, { title, content_type: this.fLessonType() });
      this.modules.update((ms) =>
        ms.map((m) =>
          m.id === moduleId
            ? { ...m, lessons: [...m.lessons, { id: l.id, title: l.title, content_type: l.content_type, sort_order: l.sort_order }] }
            : m,
        ),
      );
      this.lessonModalOpen.set(false);
      this.selectLesson({ id: l.id, title: l.title, content_type: l.content_type, sort_order: l.sort_order });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not add lesson.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- delete (destructive warn) ----
  async confirmDeleteModule(m: TreeModule): Promise<void> {
    this.pendingDelete = { kind: 'module', id: m.id };
    await this.openWarn('delete_module', m.id);
  }
  async confirmDeleteLesson(moduleId: string, l: TreeLesson): Promise<void> {
    this.pendingDelete = { kind: 'lesson', id: l.id, moduleId };
    await this.openWarn('delete_lesson', l.id);
  }
  private async openWarn(action: string, targetId: string): Promise<void> {
    this.warnMessage.set('Checking impact…');
    this.warnOpen.set(true);
    try {
      const impact = await this.api.destructiveImpact(this.courseId(), action, targetId);
      this.warnMessage.set(impact.warning_message);
    } catch {
      this.warnMessage.set('This will permanently delete the item. This cannot be undone.');
    }
  }
  cancelWarn(): void { this.warnOpen.set(false); this.pendingDelete = null; }
  async doDelete(): Promise<void> {
    const p = this.pendingDelete;
    if (!p) return;
    this.saving.set(true);
    try {
      if (p.kind === 'module') {
        await this.modulesApi.remove(p.id);
        this.modules.update((ms) => ms.filter((m) => m.id !== p.id));
      } else {
        await this.lessonsApi.remove(p.id);
        this.modules.update((ms) =>
          ms.map((m) => (m.id === p.moduleId ? { ...m, lessons: m.lessons.filter((l) => l.id !== p.id) } : m)),
        );
        if (this.selectedLessonId() === p.id) {
          this.selectedLessonId.set(null);
          this.selectedType.set(null);
        }
      }
      this.warnOpen.set(false);
      this.pendingDelete = null;
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not delete.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- publish ----
  async openPublish(): Promise<void> {
    this.publishOpen.set(true);
    this.readiness.set(null);
    try {
      this.readiness.set(await this.api.publishReadiness(this.courseId()));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not check publish readiness.');
    }
  }
  closePublish(): void { this.publishOpen.set(false); }
  async doPublish(): Promise<void> {
    this.publishing.set(true);
    try {
      await this.api.publish(this.courseId());
      this.publishOpen.set(false);
      this.course.set(await this.api.get(this.courseId()));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not publish.');
    } finally {
      this.publishing.set(false);
    }
  }

  async onSettingsSaved(): Promise<void> {
    this.course.set(await this.api.get(this.courseId()));
  }
}
