// src/app/features/audit/audit.component.ts
import { certificatesShown } from '../../core/tenant/certificates';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuditApiService, AuditLogPage, SignInPage } from '../../core/api/audit.api.service';
import { AuthService } from '../../core/auth/auth.service';
import {
  AREAS,
  COURSE_AREAS,
  SIGN_IN_GROUPS,
  actionWord,
  areaWord,
  auditDetail,
  deviceWord,
  eventWord,
  howWord,
  itemWord,
  resultBadge,
  roleBadge,
  supportTeam,
  signInFacts,
} from './audit-view';

export type AuditTab = 'changes' | 'sign-ins';

/** After this long, "Still loading…" shows under the table. */
const SLOW_MS = 10_000;

/**
 * Audit log (OP71, DEC-186): two tabs by role. Admins see both; instructors "Changes" of their own
 * courses; managers "Sign-in activity" of their team (the API limits the rows). No IP anywhere.
 * States: skeleton, faded old rows on a filter change, still loading, could not load, nothing yet,
 * no match, wrong dates (no request), no team / no course, and the "What this records" panel.
 */
@Component({
  selector: 'app-audit',
  imports: [DatePipe, NgTemplateOutlet],
  templateUrl: './audit.component.html',
  styleUrl: './audit.component.scss',
})
export class AuditComponent implements OnInit, OnDestroy {
  /** SW60: the name for changes made from our side. */
  protected readonly support = supportTeam();
  /** SW56: false = nothing here names certificates. */
  protected readonly certificates = certificatesShown();
  private api = inject(AuditApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private slowTimer: ReturnType<typeof setTimeout> | null = null;
  /** Only the newest request may fill the table, so a slow old answer cannot overwrite it. */
  private latest = 0;

  readonly host = window.location.host;
  readonly actionWord = actionWord;
  readonly areaWord = areaWord;
  readonly itemWord = itemWord;
  readonly roleBadge = roleBadge;
  readonly eventWord = eventWord;
  readonly resultBadge = resultBadge;
  readonly howWord = howWord;
  readonly detail = auditDetail;
  readonly deviceWord = deviceWord;
  readonly signInFacts = signInFacts;
  readonly groups = SIGN_IN_GROUPS;
  readonly skeleton = [0, 1, 2, 3, 4];

  /** Who may see which tab (DEC-186 point 3). */
  readonly isAdmin = this.auth.isAdminRole;
  readonly canChanges = this.isAdmin || this.auth.isInstructorRole;
  readonly canSignIns = this.isAdmin || this.auth.isManagerRole;
  readonly showTabs = this.canChanges && this.canSignIns;
  readonly subtitle = this.isAdmin
    ? 'Who changed what in this workspace, and every sign-in. Newest first.'
    : this.canChanges && this.canSignIns
      ? 'Changes to the courses you own or co-teach, and sign-ins of the people who report to you.'
      : this.canChanges
        ? 'Changes to the courses you own or co-teach, newest first.'
        : 'Sign-ins of the people who report to you, newest first.';
  readonly areas = Object.entries(AREAS)
    .filter(([value]) => this.isAdmin || COURSE_AREAS.includes(value))
    .filter(([value]) => this.certificates || value !== 'certificate')
    .map(([value, label]) => ({ value, label }));

  readonly tab = signal<AuditTab>('changes');
  readonly changes = signal<AuditLogPage | null>(null);
  readonly signIns = signal<SignInPage | null>(null);
  readonly loading = signal(true);
  readonly slow = signal(false);
  readonly failed = signal(false);
  readonly openId = signal<string | null>(null);
  readonly helpOpen = signal(false);

  // Filters (each tab keeps its own while open; a tab switch starts clean).
  readonly q = signal('');
  readonly category = signal('');
  readonly group = signal('');
  readonly result = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly person = signal<{ id: string; name: string } | null>(null);
  readonly page = signal(1);

  readonly hasRows = computed(() => (this.tab() === 'changes' ? this.changes() : this.signIns()) !== null);
  readonly filtered = computed(
    () => !!(this.q().trim() || this.category() || this.group() || this.result() || this.from() || this.to() || this.person()),
  );
  readonly rangeWrong = computed(() => !!this.from() && !!this.to() && this.from() > this.to());

  ngOnInit(): void {
    const asked = this.route.snapshot.queryParamMap.get('tab') === 'sign-ins' ? 'sign-ins' : 'changes';
    this.tab.set(this.allowed(asked));
    void this.load();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (this.slowTimer) clearTimeout(this.slowTimer);
  }

  /** A tab this person may not see falls back to the one they may (the API would answer 403). */
  private allowed(tab: AuditTab): AuditTab {
    if (tab === 'sign-ins' && this.canSignIns) return 'sign-ins';
    return this.canChanges ? 'changes' : 'sign-ins';
  }

  async load(): Promise<void> {
    if (this.rangeWrong()) return;
    const ticket = ++this.latest;
    this.loading.set(true);
    this.failed.set(false);
    this.slow.set(false);
    if (this.slowTimer) clearTimeout(this.slowTimer);
    this.slowTimer = setTimeout(() => this.slow.set(true), SLOW_MS);
    const base = { page: this.page(), q: this.q().trim(), from: this.from(), to: this.to(), user_id: this.person()?.id };
    try {
      if (this.tab() === 'changes') {
        const res = await this.api.list({ ...base, category: this.category() });
        if (ticket !== this.latest) return;
        this.changes.set(res);
      } else {
        const res = await this.api.signIns({ ...base, group: this.group(), result: this.result() });
        if (ticket !== this.latest) return;
        this.signIns.set(res);
      }
      this.openId.set(null);
    } catch {
      if (ticket === this.latest) this.failed.set(true);
    } finally {
      if (ticket === this.latest) {
        this.loading.set(false);
        this.slow.set(false);
        if (this.slowTimer) clearTimeout(this.slowTimer);
      }
    }
  }

  switchTab(tab: AuditTab): void {
    if (tab === this.tab()) return;
    this.tab.set(this.allowed(tab));
    this.resetFilters();
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'sign-ins' ? 'sign-ins' : null }, replaceUrl: true });
    void this.load();
  }

  onSearch(value: string): void {
    this.q.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.applyFilters(), 300);
  }

  /** A changed filter starts from the first page, so it never lands on an empty one. */
  applyFilters(): void {
    this.page.set(1);
    void this.load();
  }

  /** A click on a name: only that person's rows. */
  showPerson(id: string | null, name: string | null): void {
    if (!id) return;
    this.person.set({ id, name: name ?? 'this person' });
    this.applyFilters();
  }

  clearPerson(): void {
    this.person.set(null);
    this.applyFilters();
  }

  clearFilters(): void {
    this.resetFilters();
    this.applyFilters();
  }

  private resetFilters(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.q.set('');
    this.category.set('');
    this.group.set('');
    this.result.set('');
    this.from.set('');
    this.to.set('');
    this.person.set(null);
    this.page.set(1);
    this.openId.set(null);
  }

  goTo(page: number): void {
    this.page.set(page);
    void this.load();
  }

  toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }

  @HostListener('document:keydown.escape')
  closeHelp(): void {
    this.helpOpen.set(false);
  }
}
