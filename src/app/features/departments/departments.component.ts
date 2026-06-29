// src/app/features/departments/departments.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DepartmentsApiService } from '../../core/api/departments.api.service';

type SortKey = 'name' | 'users';
type SortDir = 'asc' | 'desc';

interface DepartmentRow {
  id: string;
  name: string;
  shortCode: string | null;
  description: string | null;
  headName: string | null;
  userCount: number;
}

/**
 * Departments list (Module 2). Matches admin-ui-packet/mockups/departments-list-desktop.html.
 * Loads from GET /departments; client-side search + sort over the (small) list.
 */
@Component({
  selector: 'app-departments',
  imports: [],
  templateUrl: './departments.component.html',
  styleUrl: './departments.component.scss',
})
export class DepartmentsComponent implements OnInit {
  private api = inject(DepartmentsApiService);

  private readonly all = signal<DepartmentRow[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly search = signal('');
  readonly sortKey = signal<SortKey>('name');
  readonly sortDir = signal<SortDir>('asc');

  async ngOnInit(): Promise<void> {
    try {
      const res = await this.api.list();
      this.all.set(
        res.items.map((d) => ({
          id: d.id,
          name: d.name,
          shortCode: d.shortCode,
          description: d.description,
          headName: d.departmentHead?.name ?? null,
          userCount: d.userCount,
        })),
      );
    } catch {
      this.error.set('Could not load departments.');
    } finally {
      this.loading.set(false);
    }
  }

  readonly rows = computed<DepartmentRow[]>(() => {
    const q = this.search().trim().toLowerCase();
    const filtered = q
      ? this.all().filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            (d.shortCode ?? '').toLowerCase().includes(q) ||
            (d.description ?? '').toLowerCase().includes(q),
        )
      : this.all();

    const key = this.sortKey();
    const dir = this.sortDir() === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) =>
      key === 'users'
        ? (a.userCount - b.userCount) * dir
        : a.name.localeCompare(b.name) * dir,
    );
  });

  onSearch(value: string): void {
    this.search.set(value);
  }

  toggleSort(key: SortKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set(key === 'users' ? 'desc' : 'asc');
    }
  }
}
