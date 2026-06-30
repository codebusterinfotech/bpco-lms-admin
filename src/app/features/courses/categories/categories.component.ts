// src/app/features/courses/categories/categories.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CategoriesApiService } from '../../../core/api/categories.api.service';
import { CategoryDto } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';

/**
 * Course categories settings (Module 3, mockup 17-categories-settings).
 * Inline add / rename / recolour / delete against /admin/categories.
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
  readonly newName = signal('');
  readonly adding = signal(false);

  private readonly palette = [
    '#3B82F6', '#8B5CF6', '#0D9488', '#EA580C',
    '#DC2626', '#CA8A04', '#DB2777', '#0EA5E9',
  ];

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

  slug(name: string): string {
    return (
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || '—'
    );
  }

  async add(): Promise<void> {
    const name = this.newName().trim();
    if (!name || this.adding()) return;
    this.adding.set(true);
    this.error.set(null);
    try {
      const color = this.palette[this.all().length % this.palette.length];
      const created = await this.api.create({ name, color });
      this.all.update((cs) => [...cs, created]);
      this.newName.set('');
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not add the category.');
    } finally {
      this.adding.set(false);
    }
  }

  async rename(c: CategoryDto, value: string): Promise<void> {
    const name = value.trim();
    if (!name || name === c.name) {
      this.patchLocal(c.id, { name: c.name }); // revert empty edits
      return;
    }
    try {
      const updated = await this.api.update(c.id, { name });
      this.patchLocal(c.id, updated);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not rename the category.');
      this.patchLocal(c.id, { name: c.name });
    }
  }

  async setColor(c: CategoryDto, color: string): Promise<void> {
    this.patchLocal(c.id, { color });
    try {
      await this.api.update(c.id, { color });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not update the colour.');
    }
  }

  async remove(c: CategoryDto): Promise<void> {
    if (c.course_count > 0) {
      this.error.set(`"${c.name}" has ${c.course_count} course${c.course_count === 1 ? '' : 's'}. Reassign them first.`);
      return;
    }
    try {
      await this.api.remove(c.id);
      this.all.update((cs) => cs.filter((x) => x.id !== c.id));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not delete the category.');
    }
  }

  private patchLocal(id: string, patch: Partial<CategoryDto>): void {
    this.all.update((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }
}
