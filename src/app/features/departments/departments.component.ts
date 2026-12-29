// src/app/features/departments/departments.component.ts
import { MessageService } from 'primeng/api';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { PeopleSearch } from '../../shared/people-search';
import { apiError } from '../../core/api/api-error';
import { personNumberText } from '../../core/tenant/person-number';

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
interface HeadOption extends SelectOption {
  find: string;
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
export class DepartmentsComponent implements OnInit, OnDestroy {
  protected readonly numberText = personNumberText(); // SW53
  private api = inject(DepartmentsApiService);
  private usersApi = inject(UsersApiService);
  private toast = inject(MessageService);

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
  /** SW36: people for the head picker, searched on the server; asked for when the form opens. */
  readonly heads = new PeopleSearch(this.usersApi, 'active,locked');
  /** The chosen head, so that the name still shows when a search does not list the person. */
  private readonly chosenHead = signal<SelectOption | null>(null);
  readonly headOptions = computed<HeadOption[]>(() => {
    // `find` has the search text itself: the server already chose these people (also by number or designation).
    const q = this.heads.shownFor();
    const found = this.heads.people().map((u) => ({
      label: `${u.name} · ${u.email}`, value: u.id, find: `${q} ${u.name} ${u.email}`,
    }));
    const chosen = this.chosenHead();
    if (!chosen || found.some((o) => o.value === chosen.value)) return found;
    return [{ ...chosen, find: chosen.label }, ...found];
  });

  readonly isEdit = computed(() => !!this.editId());
  readonly canSave = computed(() => this.fName().trim().length > 0 && !this.saving());

  async ngOnInit(): Promise<void> {
    await this.reload();
  }
  ngOnDestroy(): void { this.heads.stop(); }

  pickHead(id: string | null): void {
    this.chosenHead.set(this.headOptions().find((o) => o.value === id) ?? null);
    this.fHeadId.set(id);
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
  // ---- LF69: delete a department, moving its people ----
  readonly deleteTarget = signal<DepartmentRow | null>(null);
  readonly deletePeople = signal(0);
  readonly deleteMoveTo = signal<string | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly deleteHelp = 'The department is removed from lists and pickers. Past enrolments keep its name, marked as deleted. This can\'t be undone.';
  /** Where the people can go: every other department, or No department. */
  readonly moveOptions = computed<SelectOption[]>(() => [
    ...this.all().filter((d) => d.id !== this.deleteTarget()?.id).map((d) => ({ label: d.name, value: d.id })),
    { label: 'No department', value: 'none' },
  ]);
  readonly canDelete = computed(() => !this.deleting() && (this.deletePeople() === 0 || !!this.deleteMoveTo()));

  openDelete(d: DepartmentRow): void {
    this.openMenuId.set(null);
    this.deleteTarget.set(d);
    this.deletePeople.set(d.userCount);
    this.deleteMoveTo.set(null);
    this.deleteError.set(null);
  }
  closeDelete(): void {
    if (!this.deleting()) this.deleteTarget.set(null);
  }
  async confirmDelete(): Promise<void> {
    const d = this.deleteTarget();
    if (!d || !this.canDelete()) return;
    this.deleting.set(true);
    this.deleteError.set(null);
    const moveTo = this.deletePeople() > 0 ? this.deleteMoveTo() : null;
    try {
      await this.api.remove(d.id, moveTo);
      const people = this.deletePeople();
      const where = moveTo === 'none' ? 'No department' : this.all().find((x) => x.id === moveTo)?.name;
      const moved = people > 0 && where ? ` ${people} ${people === 1 ? 'person' : 'people'} moved to ${where}.` : '';
      this.toast.add({ severity: 'success', summary: 'Department deleted', detail: `${d.name} deleted.${moved}`, life: 5000 });
      this.deleting.set(false);
      this.deleteTarget.set(null);
      await this.reload();
    } catch (err) {
      const e = apiError(err);
      if (e.code === 'department_has_people') {
        // People joined since the list loaded: ask where they go.
        this.deletePeople.set(Number(e.details?.['people']) || 1);
      }
      this.deleteError.set(e.message ?? 'Could not delete the department.');
      this.deleting.set(false);
    }
  }

  toggleMenu(id: string): void { this.openMenuId.update((c) => (c === id ? null : id)); }

  /** LF56: a click outside the ⋮ button and its menu, or Escape, closes the menu. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(ev: MouseEvent): void {
    if (this.openMenuId() && !(ev.target as HTMLElement | null)?.closest('.row-actions')) this.openMenuId.set(null);
  }
  /** OP95: Escape also does what clicking a modal's backdrop does (the delete confirm first). */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.openMenuId.set(null);
    if (this.deleteTarget()) this.closeDelete();
    else if (this.modalOpen()) this.closeModal();
  }

  // ---- modal ----
  openCreate(): void {
    this.editId.set(null);
    this.fName.set(''); this.fShortCode.set(''); this.fDescription.set(''); this.fHeadId.set(null);
    this.chosenHead.set(null);
    void this.heads.load();
    this.modalError.set(null);
    this.modalOpen.set(true);
  }
  openEdit(d: DepartmentRow): void {
    this.openMenuId.set(null);
    this.editId.set(d.id);
    this.fName.set(d.name); this.fShortCode.set(d.shortCode ?? ''); this.fDescription.set(d.description ?? '');
    this.fHeadId.set(d.headId);
    this.chosenHead.set(d.headId ? { label: d.headName ?? '', value: d.headId } : null);
    void this.heads.load();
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
