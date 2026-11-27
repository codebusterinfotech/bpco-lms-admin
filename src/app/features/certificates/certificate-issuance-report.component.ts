// src/app/features/certificates/certificate-issuance-report.component.ts
import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Select } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { CertificatesApiService, CertIssuanceRow } from '../../core/api/certificates.api.service';
import { CoursesApiService } from '../../core/api/courses.api.service';
import { MyTeamApiService } from '../../core/api/my-team.api.service';
import { reportCourses } from '../reports/report-filters';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { AuthService } from '../../core/auth/auth.service';
import { CertActionModalComponent, CertActionKind } from './cert-action-modal.component';
import { CertPreviewModalComponent } from './cert-preview-modal.component';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Opt { label: string; value: string; }

/** OP120: room the row menu needs below the "⋯" button (6 items, ~200 px); less than this opens it upward. */
const MENU_ROOM_BELOW = 230;
const MENU_GAP = 4;

/** M6 mockup 05/06 — Certificate Issuance report. Scope-aware; per-cert actions for admins. */
@Component({
  selector: 'app-certificate-issuance-report',
  imports: [KeyActivateDirective, DecimalPipe, FormsModule, Select, SelectAutoFilterDirective, CertActionModalComponent, CertPreviewModalComponent],
  templateUrl: './certificate-issuance-report.component.html',
  styleUrl: './certificate-issuance-report.component.scss',
})
export class CertificateIssuanceReportComponent implements OnInit {
  private api = inject(CertificatesApiService);
  private coursesApi = inject(CoursesApiService);
  private myTeamApi = inject(MyTeamApiService);
  private deptApi = inject(DepartmentsApiService);
  private auth = inject(AuthService);
  /** Report filters show only the lists this user may read (LF1, LF3): departments for admins and managers, the rest for admins. */
  get showDepts(): boolean { return this.auth.canListDepartments; }
  get showAdminLists(): boolean { return this.auth.isAdminRole; }

  private toast = inject(MessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly loading = signal(true);
  readonly rows = signal<CertIssuanceRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 50;
  readonly exporting = signal(false);
  readonly menuFor = signal<string | null>(null);
  /** OP120: fixed screen position of the open row menu (see toggleMenu). */
  readonly menuPos = signal<{ right: number; top?: number; bottom?: number }>({ right: 8, top: 0 });

  readonly range = signal<'7' | '30' | '90' | 'all'>('30');
  readonly status = signal<string>('any');
  readonly search = signal('');
  readonly course = signal<string>('all');
  readonly dept = signal<string>('all');
  readonly signatory = signal<string>('all');
  readonly advancedOpen = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly courseOptions = signal<Opt[]>([{ label: 'All courses', value: 'all' }]);
  readonly deptOptions = signal<Opt[]>([{ label: 'All departments', value: 'all' }]);
  readonly signatoryOptions = signal<Opt[]>([{ label: 'All signatories', value: 'all' }]);
  readonly rangeOptions: Opt[] = [
    { label: 'Last 7 days', value: '7' }, { label: 'Last 30 days', value: '30' },
    { label: 'Last 90 days', value: '90' }, { label: 'All time', value: 'all' },
  ];
  readonly statusOptions: Opt[] = [
    { label: 'All', value: 'any' }, { label: 'Active', value: 'active' }, { label: 'Expiring soon', value: 'expiring_soon' },
    { label: 'Expired', value: 'expired' }, { label: 'Revoked', value: 'revoked' },
  ];

  // action / preview modals
  readonly actionModal = signal<{ kind: CertActionKind; row: CertIssuanceRow } | null>(null);
  readonly previewRow = signal<CertIssuanceRow | null>(null);

  readonly isAdmin = this.auth.isAdminRole;
  readonly totalPages = () => Math.max(1, Math.ceil(this.total() / this.pageSize));
  readonly rangeStart = () => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  readonly rangeEnd = () => Math.min(this.page() * this.pageSize, this.total());
  readonly advancedCount = () => (this.course() !== 'all' ? 1 : 0) + (this.dept() !== 'all' ? 1 : 0) + (this.signatory() !== 'all' ? 1 : 0);
  readonly hasFilters = () => this.range() !== '30' || this.status() !== 'any' || this.search() !== '' || this.advancedCount() > 0;

  async ngOnInit(): Promise<void> {
    // LF24: links can open this report pre-filtered. ?cert=<ID> finds that certificate and opens its
    // preview; ?status= sets the status filter (the "Certificates expiring" alert). Both look at all
    // time, because the date range is by issue date and a linked certificate may be older than 30 days.
    const qp = this.route.snapshot.queryParamMap;
    const cert = qp.get('cert');
    const status = qp.get('status');
    if (status && this.statusOptions.some((o) => o.value === status)) { this.status.set(status); this.range.set('all'); }
    if (cert) { this.search.set(cert); this.range.set('all'); }
    await this.load();
    if (cert) {
      const hit = this.rows().find((r) => r.certificate_id_text === cert);
      if (hit) this.openPreview(hit);
    }
    try {
      const items = await reportCourses(this.auth, this.coursesApi, this.myTeamApi);
      this.courseOptions.set([{ label: 'All courses', value: 'all' }, ...items.map((x) => ({ label: x.title, value: x.id }))]);
    } catch { /* */ }
    if (this.auth.canListDepartments) try {
      const d = await this.deptApi.list();
      this.deptOptions.set([{ label: 'All departments', value: 'all' }, ...d.items.map((x) => ({ label: x.name, value: x.id }))]);
    } catch { /* */ }
    if (this.auth.isAdminRole) try {
      const s = await this.api.listSignatories(true);
      this.signatoryOptions.set([{ label: 'All signatories', value: 'all' }, ...s.signatories.map((x) => ({ label: x.full_name, value: x.id }))]);
    } catch { /* */ }
  }

  private query(): Record<string, unknown> {
    const q: Record<string, unknown> = { page: this.page(), page_size: this.pageSize, sort: 'issued_at:desc' };
    if (this.range() !== 'all') {
      q['date_from'] = new Date(Date.now() - Number(this.range()) * 86_400_000).toISOString().slice(0, 10);
      q['date_to'] = new Date().toISOString().slice(0, 10);
    }
    if (this.status() !== 'any') q['status'] = this.status();
    if (this.search()) q['search'] = this.search();
    if (this.course() !== 'all') q['course_id'] = this.course();
    if (this.dept() !== 'all') q['department_id'] = this.dept();
    if (this.signatory() !== 'all') q['signatory_id'] = this.signatory();
    return q;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.issuanceReport(this.query());
      this.rows.set(res.data); this.total.set(res.total);
    } catch { this.rows.set([]); this.total.set(0); } finally { this.loading.set(false); }
  }
  private reload(): void { this.page.set(1); void this.load(); }

  setRange(v: string): void { this.range.set(v as never); this.reload(); }
  setStatus(v: string): void { this.status.set(v); this.reload(); }
  setCourse(v: string): void { this.course.set(v); this.reload(); }
  setDept(v: string): void { this.dept.set(v); this.reload(); }
  setSignatory(v: string): void { this.signatory.set(v); this.reload(); }
  onSearch(v: string): void { this.search.set(v); if (this.searchTimer) clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => this.reload(), 300); }
  toggleAdvanced(): void { this.advancedOpen.update((v) => !v); }
  reset(): void { this.range.set('30'); this.status.set('any'); this.search.set(''); this.course.set('all'); this.dept.set('all'); this.signatory.set('all'); this.reload(); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) { this.page.set(p); void this.load(); } }
  back(): void { void this.router.navigate(['/reports']); }

  async exportCsv(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.api.exportIssuance(this.query());
      this.toast.add({ severity: 'success', summary: 'Export queued', detail: 'Find it under Reports Hub → recent exports.', life: 4000 });
    } catch {
      this.toast.add({ severity: 'error', summary: 'Export failed', detail: 'Could not queue the export.', life: 4000 });
    } finally { this.exporting.set(false); }
  }

  // ---- row actions ----
  /**
   * OP120: the menu is `position: fixed` at the "⋯" button, so the table's scroll box
   * (overflow-x: auto, which also clips top and bottom) can no longer cut it off.
   * It opens upward when there is not enough room below, and closes on any scroll or
   * resize because a fixed menu would not move with the page.
   */
  toggleMenu(id: string, ev?: MouseEvent): void {
    if (this.menuFor() === id) { this.menuFor.set(null); return; }
    const btn = ev?.currentTarget as HTMLElement | undefined;
    if (btn) {
      const r = btn.getBoundingClientRect();
      const right = Math.max(8, window.innerWidth - r.right);
      const up = window.innerHeight - r.bottom < MENU_ROOM_BELOW;
      this.menuPos.set(up ? { right, bottom: window.innerHeight - r.top + MENU_GAP } : { right, top: r.bottom + MENU_GAP });
      document.addEventListener('scroll', this.closeMenuOnScroll, { capture: true, once: true, passive: true });
    }
    this.menuFor.set(id);
  }
  private readonly closeMenuOnScroll = (): void => this.menuFor.set(null);

  @HostListener('window:resize')
  onResizeOp120(): void { if (this.menuFor()) this.menuFor.set(null); }
  openPreview(r: CertIssuanceRow): void { this.menuFor.set(null); if (this.isAdmin) this.previewRow.set(r); }
  async download(r: CertIssuanceRow): Promise<void> {
    this.menuFor.set(null);
    if (!this.isAdmin) return; // OP155: the API lets only admins and the learner open the file
    try { await this.api.downloadCert(r.certificate_id_text); }
    catch { this.toast.add({ severity: 'error', summary: 'Download unavailable', detail: 'The certificate PDF may still be generating or was revoked.', life: 4000 }); }
  }
  verify(r: CertIssuanceRow): void { this.menuFor.set(null); window.open(r.verification_url, '_blank'); }
  openReissue(r: CertIssuanceRow): void { this.menuFor.set(null); this.actionModal.set({ kind: 'reissue', row: r }); }
  openRevoke(r: CertIssuanceRow): void { this.menuFor.set(null); this.actionModal.set({ kind: 'revoke', row: r }); }
  onActionDone(): void { this.actionModal.set(null); void this.load(); }

  // ---- display helpers ----
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  avatarVariant(id: string): string { return 'a' + (((id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 5) + 1); }
  statusClass(r: CertIssuanceRow): string {
    if (r.status === 'revoked') return 'status-revoked';
    if (r.status === 'expired') return 'status-expired';
    if (r.expires_soon) return 'status-expiring';
    return 'status-active';
  }
  statusLabel(r: CertIssuanceRow): string {
    if (r.status === 'revoked') return 'Revoked';
    if (r.status === 'expired') return 'Expired';
    if (r.expires_soon) return 'Expiring soon';
    return 'Active';
  }
  absDate(iso: string | null): string { if (!iso) return '—'; const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  relDate(iso: string | null): string {
    if (!iso) return '';
    const diff = new Date(iso).getTime() - Date.now();
    const days = Math.round(diff / 86_400_000);
    if (Math.abs(days) < 1) return 'today';
    if (days > 0) return days < 45 ? `in ${days} days` : `in ${Math.round(days / 30)} months`;
    const ago = -days;
    return ago < 45 ? `${ago} days ago` : `${Math.round(ago / 30)} months ago`;
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.menuFor()) this.menuFor.set(null);
  }
}
