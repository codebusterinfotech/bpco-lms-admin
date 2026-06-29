// src/app/features/courses/categories.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CategoriesApiService } from '../../../core/api/categories.api.service';
import { CategoryDto } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';

/**
 * Course categories settings (Module 3, mockup 17-categories-settings).
 * Full CRUD against /admin/categories.
 */
@Component({
  selector: 'app-course-categories',
  imports: [FormsModule, RouterLink],
  templateUrl: './categories.component.html',
  styleUrls: ['../courses-shared.scss', './categories.component.scss'],
})
export class CategoriesComponent implements OnInit {
  private api = inject(CategoriesApiService);

  readonly all = signal<CategoryDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly search = signal('');
  readonly openMenuId = signal<string | null>(null);

  // modal
  readonly modalOpen = signal(false);
  readonly editId = signal<string | null>(null);
  readonly fName = signal('');
  readonly fDescription = signal('');
  readonly fColor = signal('#3B82F6');
  readonly saving = signal(false);
  readonly modalError = signal<string | null>(null);

  readonly isEdit = computed(() => !!this.editId());
  readonly canSave = computed(() => this.fName().trim().length > 0 && !this.saving());

  readonly rows = computed<CategoryDto[]>(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.all().filter((c) => c.name.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q))
      : this.all();
  });

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  private async reload(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.list();
      this.all.set(res.items);
      this.error.set(null);
    } catch {
      this.error.set('Could not load categories.');
    } finally {
      this.loading.set(false);
    }
  }

  onSearch(v: string): void { this.search.set(v); }
  toggleMenu(id: string): void { this.openMenuId.update((c) => (c === id ? null : id)); }

  openCreate(): void {
    this.editId.set(null);
    this.fName.set(''); this.fDescription.set(''); this.fColor.set('#3B82F6');
    this.modalError.set(null);
    this.modalOpen.set(true);
  }
  openEdit(c: CategoryDto): void {
    this.openMenuId.set(null);
    this.editId.set(c.id);
    this.fName.set(c.name); this.fDescription.set(c.description ?? ''); this.fColor.set(c.color ?? '#3B82F6');
    this.modalError.set(null);
    this.modalOpen.set(true);
  }
  closeModal(): void { this.modalOpen.set(false); }

  async save(): Promise<void> {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.modalError.set(null);
    const payload = {
      name: this.fName().trim(),
      description: this.fDescription().trim() || null,
      color: this.fColor() || null,
    };
    try {
      if (this.editId()) await this.api.update(this.editId()!, payload);
      else await this.api.create(payload);
      this.modalOpen.set(false);
      await this.reload();
    } catch (err) {
      this.modalError.set(apiError(err).message ?? 'Could not save the category.');
    } finally {
      this.saving.set(false);
    }
  }

  async remove(c: CategoryDto): Promise<void> {
    this.openMenuId.set(null);
    if (c.course_count > 0) {
      this.error.set(`"${c.name}" has ${c.course_count} course(s). Reassign them first.`);
      return;
    }
    try {
      await this.api.remove(c.id);
      await this.reload();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not delete the category.');
    }
  }
}
