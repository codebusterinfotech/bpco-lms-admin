// src/app/features/courses/course-settings.component.ts
import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { CategoriesApiService } from '../../../core/api/categories.api.service';
import { UsersApiService } from '../../../core/api/users.api.service';
import { CourseDetail, UpdateCoursePayload } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';

interface Opt { label: string; value: string; }

/** Course settings tab (Module 3, mockup 05-course-settings). */
@Component({
  selector: 'app-course-settings',
  imports: [FormsModule, Select],
  templateUrl: './course-settings.component.html',
  styleUrl: './course-settings.component.scss',
})
export class CourseSettingsComponent implements OnInit {
  @Input({ required: true }) course!: CourseDetail;
  @Output() saved = new EventEmitter<void>();

  private api = inject(CoursesApiService);
  private categoriesApi = inject(CategoriesApiService);
  private usersApi = inject(UsersApiService);

  readonly dripOptions: Opt[] = [
    { label: 'Free (no drip)', value: 'free' },
    { label: 'Sequential lessons', value: 'sequential_lesson' },
    { label: 'Sequential modules', value: 'sequential_module' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Scheduled + sequential', value: 'scheduled_and_sequential' },
  ];
  readonly reEnrolOptions: Opt[] = [
    { label: 'None', value: 'none' },
    { label: 'Auto-renew', value: 'auto_renew' },
    { label: 'Notify only', value: 'notify_only' },
  ];
  readonly certOptions: Opt[] = [
    { label: 'On completion', value: 'on_completion' },
    { label: 'On quiz pass', value: 'on_quiz_pass' },
    { label: 'Both', value: 'both' },
    { label: 'None', value: 'none' },
  ];

  readonly categoryOptions = signal<Opt[]>([]);
  readonly userOptions = signal<Opt[]>([]);

  readonly categoryId = signal<string | null>(null);
  readonly duration = signal<number | null>(null);
  readonly slug = signal('');
  readonly dripMode = signal('free');
  readonly dueDays = signal<number | null>(null);
  readonly validityDays = signal<number | null>(null);
  readonly reEnrol = signal('none');
  readonly certTrigger = signal('on_completion');

  reassignTo: string | null = null;
  readonly saving = signal(false);
  readonly savingOwner = signal(false);
  readonly savedAt = signal<number | null>(null);
  readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const c = this.course;
    this.categoryId.set(c.category?.id ?? null);
    this.duration.set(c.estimated_duration_minutes);
    this.slug.set(c.slug);
    this.dripMode.set(c.drip_mode);
    this.dueDays.set(c.default_due_date_offset_days);
    this.validityDays.set(c.validity_period_days);
    this.reEnrol.set(c.re_enrolment_policy);
    this.certTrigger.set(c.certificate_trigger);
    try {
      const cats = await this.categoriesApi.list();
      this.categoryOptions.set(cats.items.map((x) => ({ label: x.name, value: x.id })));
    } catch { /* non-fatal */ }
    try {
      const users = await this.usersApi.list({ pageSize: 100, status: 'active' });
      this.userOptions.set(users.items.map((u) => ({ label: `${u.name} · ${u.email}`, value: u.id })));
    } catch { /* non-fatal */ }
  }

  async save(): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    const payload: UpdateCoursePayload = {
      category_id: this.categoryId(),
      estimated_duration_minutes: this.numOrNull(this.duration()),
      drip_mode: this.dripMode(),
      default_due_date_offset_days: this.numOrNull(this.dueDays()),
      validity_period_days: this.numOrNull(this.validityDays()),
      re_enrolment_policy: this.reEnrol(),
      certificate_trigger: this.certTrigger(),
    };
    if (this.course.status === 'draft' && this.slug().trim()) payload.slug = this.slug().trim();
    try {
      await this.api.update(this.course.id, payload);
      this.savedAt.set(Date.now());
      this.saved.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save settings.');
    } finally {
      this.saving.set(false);
    }
  }

  async reassign(): Promise<void> {
    if (!this.reassignTo) return;
    this.savingOwner.set(true);
    this.error.set(null);
    try {
      await this.api.reassignOwner(this.course.id, this.reassignTo);
      this.reassignTo = null;
      this.saved.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not reassign owner.');
    } finally {
      this.savingOwner.set(false);
    }
  }

  private numOrNull(v: number | null): number | null {
    return v === null || (v as unknown as string) === '' ? null : Number(v);
  }
}
