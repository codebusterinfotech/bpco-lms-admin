// src/app/features/users/bulk-user-modal.component.ts
import { PluralPipe } from '../../shared/pipes/plural.pipe';
import { Component, HostListener, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { CoursesApiService } from '../../core/api/courses.api.service';
import { UserDto } from '../../core/api/org.types';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Option { id: string; name: string; meta: string; }

/** Bulk transfer-department (mockup 02) / change-manager (mockup 03) modal. */
@Component({
  selector: 'app-bulk-user-modal',
  imports: [KeyActivateDirective, FormsModule],
  templateUrl: './bulk-user-modal.component.html',
  styleUrl: './bulk-user-modal.component.scss',
})
export class BulkUserModalComponent implements OnInit {
  @Input({ required: true }) kind!: 'transfer_department' | 'change_manager' | 'enrol';
  @Input({ required: true }) users: UserDto[] = [];
  @Output() done = new EventEmitter<{ succeeded: number; skipped: number; failed: number }>();
  @Output() closed = new EventEmitter<void>();

  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);
  private coursesApi = inject(CoursesApiService);

  readonly loading = signal(true);
  readonly options = signal<Option[]>([]);
  readonly search = signal('');
  readonly open = signal(false);
  readonly selectedId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  /** OP194: the due date the picked course gives (its Default due date), shown before Confirm. */
  readonly dueLine = signal<string | null>(null);

  readonly isDept = computed(() => this.kind === 'transfer_department');
  readonly isEnrol = computed(() => this.kind === 'enrol');
  readonly title = computed(() => (this.isDept() ? 'Transfer department' : this.isEnrol() ? 'Enrol in course' : 'Change manager'));
  readonly fieldLabel = computed(() => (this.isDept() ? 'Department' : this.isEnrol() ? 'Course' : 'New manager'));
  readonly selected = computed(() => this.options().find((o) => o.id === this.selectedId()) ?? null);
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.options().filter((o) => o.name.toLowerCase().includes(q)) : this.options();
  });
  readonly confirmLabel = computed(() => {
    const verb = this.isDept() ? 'Transfer to' : this.isEnrol() ? 'Enrol in' : 'Change to';
    const fallback = this.isDept() ? 'Transfer department' : this.isEnrol() ? 'Enrol in course' : 'Change manager';
    return this.selected() ? `${verb} ${this.selected()!.name}` : fallback;
  });

  async ngOnInit(): Promise<void> {
    try {
      if (this.isDept()) {
        const res = await this.deptApi.list();
        this.options.set(res.items.map((d) => ({ id: d.id, name: d.name, meta: `${d.userCount} member${d.userCount === 1 ? '' : 's'}` })));
      } else if (this.isEnrol()) {
        const res = await this.coursesApi.list({ limit: 100 } as never);
        const items = (res as { items?: { id: string; title: string; status?: string; category?: { name?: string } | null; lesson_count?: number }[] }).items ?? [];
        this.options.set(items
          .filter((c) => c.status === 'published')
          .map((c) => ({ id: c.id, name: c.title, meta: c.category?.name ?? new PluralPipe().transform(c.lesson_count, 'lesson') })));
      } else {
        const res = await this.api.listAll({ role: 'manager' });
        this.options.set(res.map((u) => ({ id: u.id, name: u.name, meta: u.designation ?? u.email })));
      }
    } catch {
      this.error.set('Could not load options.');
    } finally {
      this.loading.set(false);
    }
  }

  pick(o: Option): void {
    this.selectedId.set(o.id); this.search.set(o.name); this.open.set(false);
    if (this.isEnrol()) void this.loadDueLine(o.id);
  }

  /** OP194 (wording agreed with the user 2026-12-05). */
  private async loadDueLine(courseId: string): Promise<void> {
    this.dueLine.set(null);
    try {
      const days = (await this.coursesApi.get(courseId)).default_due_date_offset_days;
      if (this.selectedId() !== courseId) return; // another course was picked meanwhile
      this.dueLine.set(dueLineFor(days));
    } catch { /* the line is a help only */ }
  }

  async confirm(): Promise<void> {
    if (!this.selectedId() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const params = this.isDept() ? { department_id: this.selectedId() }
      : this.isEnrol() ? { course_id: this.selectedId() }
      : { manager_id: this.selectedId() };
    try {
      const res = await this.api.bulkAction(this.users.map((u) => u.id), this.kind, params, this.uuid());
      this.done.emit({ succeeded: res.succeeded, skipped: res.skipped, failed: res.failed });
    } catch (e) {
      const err = e as { error?: { message?: string; code?: string } };
      this.error.set(err?.error?.message ?? 'Could not complete the action.');
    } finally {
      this.saving.set(false);
    }
  }

  close(): void { this.closed.emit(); }

  initials(name: string): string { return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  currentManagerName(u: UserDto): string { return u.manager?.name ?? 'No manager'; }

  private uuid(): string {
    return (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16); });
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.close();
  }
}

/** OP194: what Users > Enrol in course gives as the due date. */
export function dueLineFor(days: number | null): string {
  return days != null
    ? `Due date: ${days} day${days === 1 ? '' : 's'} after enrolment (course default).`
    : 'No due date (the course has no default).';
}
