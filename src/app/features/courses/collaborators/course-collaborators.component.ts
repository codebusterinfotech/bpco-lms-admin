// src/app/features/courses/course-collaborators.component.ts
import { certificatesShown } from '../../../core/tenant/certificates';
import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { UsersApiService } from '../../../core/api/users.api.service';
import { AuthorRef, CollaboratorDto } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { UserDto } from '../../../core/api/org.types';
import { authoringUsers } from '../course-permissions';
import * as dates from '../../../shared/format/dates';

interface Opt { label: string; value: string; }

/** Collaborators tab (Module 3, mockup 14-collaborators-tab). */
@Component({
  selector: 'app-course-collaborators',
  imports: [SelectAutoFilterDirective, FormsModule, Select],
  templateUrl: './course-collaborators.component.html',
  styleUrl: './course-collaborators.component.scss',
})
export class CourseCollaboratorsComponent implements OnInit {
  /** SW56: false = nothing here names certificates. */
  protected readonly certificates = certificatesShown();
  @Input({ required: true }) courseId!: string;

  private api = inject(CoursesApiService);
  private usersApi = inject(UsersApiService);
  private auth = inject(AuthService);
  /** Adding and removing collaborators is admin-only; an instructor sees the list (LF3). */
  get isAdmin(): boolean { return this.auth.isAdminRole; }

  readonly owner = signal<AuthorRef | null>(null);
  readonly collaborators = signal<CollaboratorDto[]>([]);
  /** Active users loaded once; the picker shows only those who can be added (OP196). */
  private readonly allUsers = signal<UserDto[]>([]);
  /** OP196: admins and instructors only, never the owner or someone already added. */
  readonly userOptions = computed<Opt[]>(() =>
    authoringUsers(this.allUsers(), [this.owner()?.id, ...this.collaborators().map((c) => c.id)])
      .map((u) => ({ label: `${u.name} · ${u.email}`, value: u.id })),
  );
  readonly loading = signal(true);
  readonly adding = signal(false);
  readonly error = signal<string | null>(null);
  selectedUser: string | null = null;

  async ngOnInit(): Promise<void> {
    await this.reload();
    if (this.isAdmin) try {
      this.allUsers.set(await this.usersApi.listAuthors());
    } catch { /* non-fatal */ }
  }

  private async reload(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.listCollaborators(this.courseId);
      this.owner.set(res.owner);
      this.collaborators.set(res.collaborators ?? []);
      this.error.set(null);
    } catch {
      this.error.set('Could not load collaborators.');
    } finally {
      this.loading.set(false);
    }
  }

  async add(): Promise<void> {
    if (!this.selectedUser) return;
    this.adding.set(true);
    this.error.set(null);
    try {
      await this.api.addCollaborator(this.courseId, this.selectedUser);
      this.selectedUser = null;
      await this.reload();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not add collaborator.');
    } finally {
      this.adding.set(false);
    }
  }

  async remove(c: CollaboratorDto): Promise<void> {
    this.error.set(null);
    try {
      await this.api.removeCollaborator(this.courseId, c.id);
      await this.reload();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not remove collaborator.');
    }
  }

  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }
  avColor(i: number): string {
    return `av-color-${(((i % 5) + 5) % 5) + 1}`;
  }
  relative(iso: string | null | undefined): string {
    if (!iso) return '';
    const then = new Date(iso).getTime();
    if (isNaN(then)) return '';
    const s = Math.max(1, Math.floor((Date.now() - then) / 1000));
    if (s < 60) return 'just now';
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    if (d < 7) return `${d}d ago`;
    const w = Math.floor(d / 7);
    if (w < 5) return `${w} week${w === 1 ? '' : 's'} ago`;
    return dates.formatDate(iso); // LF44
  }
}
