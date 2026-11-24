// src/app/features/my-team/team-roster.component.ts
import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { MyTeamApiService, RosterRow } from '../../core/api/my-team.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Opt { label: string; value: string; }

/** Manager team roster (M5 mockup 16). Scope: direct reports. */
@Component({
  selector: 'app-team-roster',
  imports: [KeyActivateDirective, FormsModule, Select, SelectAutoFilterDirective],
  templateUrl: './team-roster.component.html',
  styleUrl: './team-roster.component.scss',
})
export class TeamRosterComponent implements OnInit {
  private api = inject(MyTeamApiService);
  private deptApi = inject(DepartmentsApiService);
  private router = inject(Router);

  readonly loading = signal(true);
  readonly rows = signal<RosterRow[]>([]);
  readonly total = signal(0);

  readonly search = signal('');
  readonly dept = signal<string>('all');
  readonly progress = signal<string>('any');
  readonly deptOptions = signal<Opt[]>([{ label: 'All departments', value: 'all' }]);
  readonly selected = signal<Set<string>>(new Set());
  readonly menuFor = signal<string | null>(null);

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly progressOptions: Opt[] = [
    { label: 'Any progress', value: 'any' }, { label: '0 to 25%', value: '0-25' },
    { label: '25 to 50%', value: '25-50' }, { label: '50 to 75%', value: '50-75' }, { label: '75 to 100%', value: '75-100' },
  ];

  readonly hasFilters = () => this.search() !== '' || this.dept() !== 'all' || this.progress() !== 'any';
  readonly allSelected = () => this.rows().length > 0 && this.rows().every((r) => this.selected().has(r.user_id));

  async ngOnInit(): Promise<void> {
    await this.load();
    try {
      const d = await this.deptApi.list();
      this.deptOptions.set([{ label: 'All departments', value: 'all' }, ...d.items.map((x) => ({ label: x.name, value: x.id }))]);
    } catch { /* */ }
  }

  private query(): Record<string, unknown> {
    const q: Record<string, unknown> = { page_size: 100, status: 'active' };
    if (this.search()) q['search'] = this.search();
    if (this.dept() !== 'all') q['department_id'] = this.dept();
    if (this.progress() !== 'any') {
      const [min, max] = this.progress().split('-');
      q['progress_min'] = Number(min); q['progress_max'] = Number(max);
    }
    return q;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.roster(this.query());
      this.rows.set(res.data);
      this.total.set(res.pagination.total);
    } catch {
      this.rows.set([]); this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }

  onSearch(v: string): void {
    this.search.set(v);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.load(), 300);
  }
  setDept(v: string): void { this.dept.set(v); void this.load(); }
  setProgress(v: string): void { this.progress.set(v); void this.load(); }
  reset(): void { this.search.set(''); this.dept.set('all'); this.progress.set('any'); void this.load(); }

  // selection
  toggle(id: string): void {
    this.selected.update((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  toggleAll(): void {
    const all = this.allSelected();
    this.selected.update(() => (all ? new Set() : new Set(this.rows().map((r) => r.user_id))));
  }
  clearSelection(): void { this.selected.set(new Set()); }

  // actions
  toggleMenu(id: string): void { this.menuFor.update((m) => (m === id ? null : id)); }
  closeMenu(): void { this.menuFor.set(null); }
  goDashboard(): void { void this.router.navigate(['/my-team']); }
  openMember(id: string): void { this.closeMenu(); void this.router.navigate(['/users', id]); }
  enrolMember(id: string): void { this.closeMenu(); void this.router.navigate(['/enrol/team'], { queryParams: { members: id } }); }
  enrolSelected(): void {
    const ids = [...this.selected()];
    if (ids.length) void this.router.navigate(['/enrol/team'], { queryParams: { members: ids.join(',') } });
  }
  enrolAll(): void { void this.router.navigate(['/enrol/team']); }

  // display helpers
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  avatarVariant(id: string): string { const v = (id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 7; return ['', '--p2', '--p3', '--p4', '--p5', '--p6', '--p7'][v]; }
  progFill(p: number): string { return p >= 75 ? '' : p >= 40 ? 'team-progress__fill--warn' : 'team-progress__fill--danger'; }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.menuFor()) this.closeMenu();
  }
}
