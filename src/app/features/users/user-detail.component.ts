// src/app/features/users/user-detail.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UsersApiService } from '../../core/api/users.api.service';
import { UserDetailDto, AssignableRole } from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { UserTabsComponent } from './user-tabs.component';

const ROLE_LABEL: Record<AssignableRole, string> = { tenant_admin: 'Tenant Admin', instructor: 'Instructor', learner: 'Learner' };

/** User detail page: header + M5 §3 tabs (enrolments / quiz history / activity, via UserTabsComponent). Mockups 04–06 + off-scope 404 (mockup 17). */
@Component({
  selector: 'app-user-detail',
  imports: [TitleCasePipe, RouterLink, UserTabsComponent],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
})
export class UserDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(UsersApiService);
  private auth = inject(AuthService);

  readonly ROLE_LABEL = ROLE_LABEL;
  userId = '';
  readonly user = signal<UserDetailDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Off-scope / non-existent user → the mockup-17 "Member not found" card. */
  readonly notFound = signal(false);
  /** Manager (non-admin) viewing an in-scope report → show the blue scope banner. */
  readonly isManager = computed(() => this.auth.isManagerRole && !this.auth.isAdminRole);

  async ngOnInit(): Promise<void> {
    this.userId = this.route.snapshot.paramMap.get('id') ?? '';
    try {
      this.user.set(await this.api.userSummary(this.userId));
    } catch (err) {
      const e = apiError(err);
      if (e.statusCode === 404) { this.notFound.set(true); this.loading.set(false); return; }
      this.error.set(e.message ?? 'Could not load user.');
    } finally {
      this.loading.set(false);
    }
  }

  back(): void { void this.router.navigate([this.isManager() ? '/my-team/roster' : '/users']); }
  goRoster(): void { void this.router.navigate(['/my-team/roster']); }
  goManagerHome(): void { void this.router.navigate([this.isManager() ? '/my-team' : '/']); }

  initials(name: string): string { return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
}
