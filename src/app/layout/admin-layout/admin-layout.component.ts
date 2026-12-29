// src/app/layout/admin-layout/admin-layout.component.ts
import { BillingLinkDirective } from '../../shared/billing-link.directive';
import { nearLimitLines } from '../../core/auth/workspace-limits';
import { displayName } from '../../core/brand/brand';
import { DatePipe } from '@angular/common';
import { Component, HostListener, OnInit, OnDestroy, computed, inject, signal } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
  IsActiveMatchOptions,
} from '@angular/router';
import { TenantContextService } from '../../core/tenant/tenant-context.service';
import { AuthService } from '../../core/auth/auth.service';
import { learnerAppUrl } from '../../core/auth/role.guard';
import { GuideNewsService } from '../../features/guide/guide-news';
import { ExportToastStackComponent } from '../../shared/export-toast/export-toast-stack.component';
import { NotificationsApiService, AdminNotification } from '../../core/api/notifications.api.service';
import { NotificationStreamKeeper } from './notification-stream-keeper';
import { certificatesShown } from '../../core/tenant/certificates';
import { placeDesignations } from '../../core/tenant/place-designations';

interface NavItem {
  label: string;
  key: string; // selects the inline SVG icon (see template @switch)
  route: string;
}
interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Sakai-derived admin shell: collapsible sidebar + topbar + scrollable content.
 * Wraps every protected admin route (old setup notes removed 2026-12-24, see git history).
 */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ExportToastStackComponent, DatePipe, BillingLinkDirective],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  private tenantCtx = inject(TenantContextService);
  protected auth = inject(AuthService);
  /** SW4: the name behind the sidebar logo (its alt text), the client's when one is set. */
  protected readonly appName = displayName();
  /** 90%+ of a plan limit (BP-1.8). */
  protected readonly nearLimit = computed(() => nearLimitLines(this.auth.workspace()));
  private router = inject(Router);
  /** OP97: blue dot on the Guide button until What's new has been opened. */
  protected readonly guideNews = inject(GuideNewsService);
  private notifApi = inject(NotificationsApiService);

  readonly collapsed = signal(false);
  readonly menuOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly notifications = signal<AdminNotification[]>([]);
  readonly unreadCount = signal(0);
  /** "Switch workspace" in the user menu, only for people in 2+ workspaces (BP-2.3). */
  readonly canSwitch = signal(false);
  /** "Switch to learner": the learner app is a separate build, so a full-page load. */
  readonly learnerUrl = learnerAppUrl();
  readonly subdomain = this.tenantCtx.subdomain ?? 'workspace';
  readonly userName = computed(() => this.auth.currentUser()?.name ?? 'Admin');
  readonly userEmail = computed(() => this.auth.currentUser()?.email ?? '');

  /** Workspace chip in the topbar (tenant name + its initial). */
  readonly workspaceName = computed(
    () => this.auth.me()?.tenant.name ?? this.subdomain,
  );
  readonly workspaceInitial = computed(() =>
    (this.workspaceName().charAt(0) || 'W').toUpperCase(),
  );
  /** User avatar initials (up to two). */
  readonly userInitials = computed(() => {
    const parts = this.userName().trim().split(/\s+/);
    const initials = (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
    return (initials || 'A').toUpperCase();
  });

  /** Whether the signed-in user holds the manager role (gates the "My Team" nav). */
  readonly isManager = computed(() => (this.auth.currentUser()?.roles ?? []).includes('manager'));
  /** Full admin surface only for admin/super-admin; manager-only sees a scoped nav. */
  readonly isAdmin = computed(() => this.auth.isAdminRole);
  /** Instructor (LF3): Courses in the menu. */
  readonly isInstructor = computed(() => (this.auth.currentUser()?.roles ?? []).includes('instructor'));

  /** Keys a manager-only account is allowed to see in the sidebar. */
  // 'security' is personal (own 2FA + password), so every app role keeps it.
  private readonly MANAGER_KEYS = new Set(['myteam', 'reports', 'audit', 'security']); // OP71: their team's sign-ins
  // Instructor (LF3): their own and shared courses, plus the same Reports and Security.
  private readonly INSTRUCTOR_KEYS = new Set(['courses', 'reports', 'audit', 'security']); // OP71: changes to their courses

  // Mirrors admin-ui-packet/mockups/departments-list-desktop.html sidebar.
  /**
   * LF57: an item whose route starts another item's route (`/` and `/settings`) lights up only on
   * its own page, so on Settings > Security only "Security" is lit. Others light up on their
   * sub-pages too (Courses on a course's pages). Query parameters and #parts never matter.
   */
  private readonly exactRoutes = computed(() => {
    const routes = this.navGroups().flatMap((g) => g.items.map((i) => i.route));
    return new Set(routes.filter((r) => routes.some((o) => o !== r && o.startsWith(r === '/' ? '/' : `${r}/`))));
  });
  activeOptions(route: string): IsActiveMatchOptions {
    return { paths: this.exactRoutes().has(route) ? 'exact' : 'subset', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' };
  }

  readonly navGroups = computed<NavGroup[]>(() => {
    const full: NavGroup[] = [
      {
        label: 'Workspace',
        items: [
          { label: 'Dashboard', key: 'dashboard', route: '/' },
          { label: 'Users', key: 'users', route: '/users' },
          { label: 'Departments', key: 'departments', route: '/departments' },
          { label: 'Cohorts', key: 'cohorts', route: '/cohorts' },
          ...(placeDesignations() ? [{ label: 'Designations', key: 'designations', route: '/designations' }] : []), // SW48
          ...(this.isManager() ? [{ label: 'My Team', key: 'myteam', route: '/my-team' }] : []),
        ],
      },
      {
        label: 'Content',
        items: [
          { label: 'Courses', key: 'courses', route: '/courses' },
          { label: 'Categories', key: 'categories', route: '/course-categories' },
        ],
      },
      {
        label: 'Reports',
        items: [
          { label: 'Reports Hub', key: 'reports', route: '/reports' },
          // LF57: a record of who did what, not a setting.
          { label: 'Audit log', key: 'audit', route: '/audit' },
        ],
      },
      {
        label: 'Settings',
        items: [
          { label: 'General', key: 'settings', route: '/settings' }, // LF57: same name as its breadcrumb
          ...(certificatesShown() ? [{ label: 'Certificates', key: 'certificates', route: '/settings/certificates' }] : []), // SW56
          { label: 'Notifications', key: 'notifsettings', route: '/notifications-settings' }, // LF15
          { label: 'Security', key: 'security', route: '/settings/security' },
        ],
      },
    ];
    if (this.isAdmin()) return full;
    // Manager and/or instructor: keep just their items, drop now-empty groups.
    const keys = new Set<string>([
      ...(this.isManager() ? this.MANAGER_KEYS : []),
      ...(this.isInstructor() ? this.INSTRUCTOR_KEYS : []),
    ]);
    return full
      .map((g) => ({ ...g, items: g.items.filter((i) => keys.has(i.key)) }))
      .filter((g) => g.items.length > 0);
  });

  async ngOnInit(): Promise<void> {
    this.auth
      .workspaceCount()
      .then((n) => this.canSwitch.set(n > 1))
      .catch(() => { /* menu chrome only: stays hidden */ });
    await this.loadNotifications();
    // Live updates via SSE: each event just refreshes the inbox + badge. OP115 (1a): the keeper
    // closes the stream after 5 minutes in a hidden tab and reopens it (with a reload) on return.
    this.streamKeeper.start();
  }

  ngOnDestroy(): void {
    this.streamKeeper.stop();
  }

  private readonly streamKeeper = new NotificationStreamKeeper(
    () => this.notifApi.openStream(),
    () => void this.loadNotifications(),
    () => void this.loadNotifications(),
  );

  private async loadNotifications(): Promise<void> {
    try {
      const res = await this.notifApi.list({ page_size: 12 });
      this.notifications.set(res.data);
      this.unreadCount.set(res.unread_count);
    } catch { /* leave prior state */ }
  }

  toggleNotif(): void {
    this.notifOpen.update((o) => !o);
    if (this.notifOpen()) { this.menuOpen.set(false); void this.loadNotifications(); }
  }

  async markAllRead(): Promise<void> {
    try {
      await this.notifApi.markAllRead();
      this.notifications.update((list) => list.map((n) => ({ ...n, is_read: true })));
      this.unreadCount.set(0);
    } catch { /* */ }
  }

  async openNotif(n: AdminNotification): Promise<void> {
    if (!n.is_read) {
      try {
        const r = await this.notifApi.markRead(n.id);
        this.notifications.update((list) => list.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        this.unreadCount.set(r.unread_count);
      } catch { /* */ }
    }
    this.notifOpen.set(false);
    if (n.action_url) {
      // LF7: the admin bell only receives admin notices, whose links are admin routes.
      void this.router.navigateByUrl(n.action_url);
    }
  }

  relTime(iso: string): string {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const h = Math.floor(mins / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'yesterday' : `${d}d ago`;
  }

  toggleSidebar(): void {
    this.collapsed.update((c) => !c);
  }

  toggleUserMenu(): void {
    this.menuOpen.update((o) => !o);
    if (this.menuOpen()) this.notifOpen.set(false);
  }

  /** OP95: Escape closes the account menu or the notifications panel, as clicking outside does. */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) this.menuOpen.set(false);
    if (this.notifOpen()) this.notifOpen.set(false);
  }

  /** The shared /switch-workspace page (learner app, same host): full-page load. */
  switchWorkspace(): void {
    this.menuOpen.set(false);
    window.location.href = '/switch-workspace';
  }

  async logout(): Promise<void> {
    this.menuOpen.set(false);
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
