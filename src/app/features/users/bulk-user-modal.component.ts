// src/app/features/users/bulk-user-modal.component.ts
import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { UserDto } from '../../core/api/org.types';

interface Option { id: string; name: string; meta: string; }

/** Bulk transfer-department (mockup 02) / change-manager (mockup 03) modal. */
@Component({
  selector: 'app-bulk-user-modal',
  imports: [FormsModule],
  templateUrl: './bulk-user-modal.component.html',
  styleUrl: './bulk-user-modal.component.scss',
})
export class BulkUserModalComponent implements OnInit {
  @Input({ required: true }) kind!: 'transfer_department' | 'change_manager';
  @Input({ required: true }) users: UserDto[] = [];
  @Output() done = new EventEmitter<{ succeeded: number; skipped: number; failed: number }>();
  @Output() closed = new EventEmitter<void>();

  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);

  readonly loading = signal(true);
  readonly options = signal<Option[]>([]);
  readonly search = signal('');
  readonly open = signal(false);
  readonly selectedId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly isDept = computed(() => this.kind === 'transfer_department');
  readonly title = computed(() => (this.isDept() ? 'Transfer department' : 'Change manager'));
  readonly fieldLabel = computed(() => (this.isDept() ? 'Department' : 'New manager'));
  readonly selected = computed(() => this.options().find((o) => o.id === this.selectedId()) ?? null);
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.options().filter((o) => o.name.toLowerCase().includes(q)) : this.options();
  });
  readonly confirmLabel = computed(() => this.selected() ? `${this.isDept() ? 'Transfer to' : 'Change to'} ${this.selected()!.name}` : (this.isDept() ? 'Transfer department' : 'Change manager'));

  async ngOnInit(): Promise<void> {
    try {
      if (this.isDept()) {
        const res = await this.deptApi.list();
        this.options.set(res.items.map((d) => ({ id: d.id, name: d.name, meta: `${d.userCount} member${d.userCount === 1 ? '' : 's'}` })));
      } else {
        const res = await this.api.list({ role: 'manager', pageSize: 100 });
        this.options.set(res.items.map((u) => ({ id: u.id, name: u.name, meta: u.designation ?? u.email })));
      }
    } catch {
      this.error.set('Could not load options.');
    } finally {
      this.loading.set(false);
    }
  }

  pick(o: Option): void { this.selectedId.set(o.id); this.search.set(o.name); this.open.set(false); }

  async confirm(): Promise<void> {
    if (!this.selectedId() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const params = this.isDept() ? { department_id: this.selectedId() } : { manager_id: this.selectedId() };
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
}
