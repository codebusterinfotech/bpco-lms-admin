// src/app/features/departments/departments.component.ts
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { apiError } from '../../core/api/api-error';

type SortKey = 'name' | 'users';
type SortDir = 'asc' | 'desc';

interface DepartmentRow {
  id: string;
  name: string;
  shortCode: string | null;
  description: string | null;
  headName: string | null;
  headId: string | null;
  userCount: number;
}

interface SelectOption {
  label: string;
  value: string;
}

/**
 * Departments list (Module 2). Matches admin-ui-packet/mockups/departments-list-desktop.html.
 * Loads GET /departments; create/edit via an inline modal (POST/PATCH /departments).
 */
@Component({
  selector: 'app-departments',
  imports: [SelectAutoFilterDirective, FormsModule, Select],
  templateUrl: './departments.component.html',
  styleUrl: './departments.component.scss',
})
export class DepartmentsComponent implements OnInit {
  private api = inject(DepartmentsApiService);
  private usersApi = inject(UsersApiService);

  private readonly all = signal<DepartmentRow[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly search = signal('');
  readonly sortKey = signal<SortKey>('name');
  readonly sortDir = signal<SortDir>('asc');
  readonly openMenuId = signal<string | null>(null);

  // ---- create/edit modal ----
  readonly modalOpen = signal(false);
  readonly editId = signal<string | null>(null);
  readonly fName = signal('');
  readonly fShortCode = signal('');
  readonly fDescription = signal('');
  readonly fHeadId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly modalError = signal<string | null>(null);
  readonly headOptions = signal<SelectOption[]>([]);

  readonly isEdit = computed(() => !!this.editId());
  readonly canSave = computed(() => this.fName().trim().length > 0 && !this.saving());

  async ngOnInit(): Promise<void> {
    await this.reload();
    try {
      const users = await this.usersApi.list({ pageSize: 100, status: 'active,locked' });
      this.headOptions.set(users.items.map((u) => ({ label: `${u.name} · ${u.email}`, value: u.id })));
    } catch {
      /* non-fatal */
    }
  }

  private async reload(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.list();
      this.all.set(
        res.items.map((d) => ({
          id: d.id,
          name: d.name,
          shortCode: d.shortCode,
          description: d.description,
          headName: d.departmentHead?.name ?? null,
          headId: d.departmentHead?.id ?? null,
          userCount: d.userCount,
        })),
      );
      this.error.set(null);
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
      key === 'users' ? (a.userCount - b.userCount) * dir : a.name.localeCompare(b.name) * dir,
    );
  });

  onSearch(value: string): void { this.search.set(value); }
  toggleSort(key: SortKey): void {
    if (this.sortKey() === key) this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { this.sortKey.set(key); this.sortDir.set(key === 'users' ? 'desc' : 'asc'); }
  }
  toggleMenu(id: string): void { this.openMenuId.update((c) => (c === id ? null : id)); }

  /** LF56: a click outside the ⋮ button and its menu, or Escape, closes the menu. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(ev: MouseEvent): void {
    if (this.openMenuId() && !(ev.target as HTMLElement | null)?.closest('.row-actions')) this.openMenuId.set(null);
  }
  @HostListener('document:keydown.escape')
  onEscape(): void { this.openMenuId.set(null); }

  // ---- modal ----
  openCreate(): void {
    this.editId.set(null);
    this.fName.set(''); this.fShortCode.set(''); this.fDescription.set(''); this.fHeadId.set(null);
    this.modalError.set(null);
    this.modalOpen.set(true);
  }
  openEdit(d: DepartmentRow): void {
    this.openMenuId.set(null);
    this.editId.set(d.id);
    this.fName.set(d.name); this.fShortCode.set(d.shortCode ?? ''); this.fDescription.set(d.description ?? '');
    this.fHeadId.set(d.headId);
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
      shortCode: this.fShortCode().trim() || undefined,
      description: this.fDescription().trim() || undefined,
      departmentHeadId: this.fHeadId() ?? undefined,
    };
    try {
      if (this.editId()) {
        await this.api.update(this.editId()!, {
          name: payload.name,
          shortCode: payload.shortCode ?? null,
          description: payload.description ?? null,
          departmentHeadId: payload.departmentHeadId ?? null,
        });
      } else {
        await this.api.create(payload);
      }
      this.modalOpen.set(false);
      await this.reload();
    } catch (err) {
      this.modalError.set(apiError(err).message ?? 'Could not save the department.');
    } finally {
      this.saving.set(false);
    }
  }
}
