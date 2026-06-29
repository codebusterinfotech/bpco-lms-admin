// src/app/features/courses/courses.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { CourseListItem, CourseStatus } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';

type StatusFilter = 'all' | CourseStatus;
type SortValue = 'created_at_desc' | 'updated_at_desc' | 'title_asc';

interface SelectOption {
  label: string;
  value: string;
}

/**
 * Courses list (Module 3). Matches admin-ui-packet/mockups/01-courses-list.html.
 * Loads GET /admin/courses (status + sort server-side; search client-side).
 * Create via inline modal (POST /admin/courses); archive via row action.
 */
@Component({
  selector: 'app-courses',
  imports: [FormsModule, RouterLink, Select],
  templateUrl: './courses.component.html',
  styleUrl: './courses.component.scss',
})
export class CoursesComponent implements OnInit {
  private api = inject(CoursesApiService);
  private router = inject(Router);

  open(id: string): void {
    this.router.navigate(['/courses', id]);
  }

  private readonly all = signal<CourseListItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly statusFilter = signal<StatusFilter>('all');
  readonly sort = signal<SortValue>('created_at_desc');
  readonly search = signal('');
  readonly openMenuId = signal<string | null>(null);

  readonly sortOptions: SelectOption[] = [
    { label: 'Newest first', value: 'created_at_desc' },
    { label: 'Recently updated', value: 'updated_at_desc' },
    { label: 'Title A–Z', value: 'title_asc' },
  ];

  readonly statusTabs: { label: string; value: StatusFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Draft', value: 'draft' },
    { label: 'Published', value: 'published' },
    { label: 'Archived', value: 'archived' },
  ];

  // ---- create modal ----
  readonly modalOpen = signal(false);
  readonly fTitle = signal('');
  readonly fShortDesc = signal('');
  readonly fCategoryId = signal<string | null>(null);
  readonly categoryOptions = signal<SelectOption[]>([]);
  readonly saving = signal(false);
  readonly modalError = signal<string | null>(null);

  readonly canSave = computed(
    () =>
      this.fTitle().trim().length > 0 &&
      this.fShortDesc().trim().length > 0 &&
      !this.saving(),
  );

  readonly rows = computed<CourseListItem[]>(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) return this.all();
    return this.all().filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.short_description.toLowerCase().includes(q) ||
        (c.category?.name ?? '').toLowerCase().includes(q),
    );
  });

  async ngOnInit(): Promise<void> {
    await this.reload();
    try {
      const cats = await this.api.listCategories();
      this.categoryOptions.set(cats.items.map((c) => ({ label: c.name, value: c.id })));
    } catch {
      /* non-fatal */
    }
  }

  private async reload(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.list({
        status: this.statusFilter(),
        sort: this.sort(),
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

  onSearch(value: string): void {
    this.search.set(value);
  }

  async setStatus(value: StatusFilter): Promise<void> {
    if (this.statusFilter() === value) return;
    this.statusFilter.set(value);
    await this.reload();
  }

  async setSort(value: SortValue): Promise<void> {
    this.sort.set(value);
    await this.reload();
  }

  toggleMenu(id: string): void {
    this.openMenuId.update((c) => (c === id ? null : id));
  }

  // ---- create ----
  openCreate(): void {
    this.fTitle.set('');
    this.fShortDesc.set('');
    this.fCategoryId.set(null);
    this.modalError.set(null);
    this.modalOpen.set(true);
  }
  closeModal(): void {
    this.modalOpen.set(false);
  }

  async save(): Promise<void> {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.modalError.set(null);
    try {
      const created = await this.api.create({
        title: this.fTitle().trim(),
        short_description: this.fShortDesc().trim(),
        category_id: this.fCategoryId() ?? undefined,
      });
      this.modalOpen.set(false);
      this.router.navigate(['/courses', created.id]);
    } catch (err) {
      this.modalError.set(apiError(err).message ?? 'Could not create the course.');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- archive ----
  async archive(row: CourseListItem): Promise<void> {
    this.openMenuId.set(null);
    try {
      await this.api.archive(row.id);
      await this.reload();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not archive the course.');
    }
  }

  // ---- display helpers ----
  formatStorage(bytes: number): string {
    if (!bytes) return '—';
    const mb = bytes / (1024 * 1024);
    if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
    return `${(mb / 1024).toFixed(1)} GB`;
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
}
