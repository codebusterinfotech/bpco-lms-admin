// src/app/features/cohorts/cohort-form.component.ts
import { TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CohortsApiService } from '../../core/api/cohorts.api.service';
import { apiError } from '../../core/api/api-error';
import * as dates from '../../shared/format/dates';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { archiveCohortMessage } from '../../shared/people-labels';

/**
 * Create / edit a cohort (Module 2). Matches admin-ui-packet/mockups/cohort-form-desktop.html.
 * New: POST /cohorts. Edit: PATCH /cohorts/:id (+ Archive action).
 */
@Component({
  selector: 'app-cohort-form',
  imports: [FormsModule, RouterLink, TitleCasePipe, ConfirmDialog],
  templateUrl: './cohort-form.component.html',
  styleUrl: './cohort-form.component.scss',
})
export class CohortFormComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(CohortsApiService);
  private confirm = inject(ConfirmationService);

  readonly cohortId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = computed(() => !!this.cohortId);

  readonly name = signal('');
  readonly description = signal('');
  readonly status = signal<'active' | 'archived'>('active');
  readonly meta = signal<{ createdBy: string; created: string; members: number; archived: string | null }>({
    createdBy: '—', created: '—', members: 0, archived: null,
  });

  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  readonly descCount = computed(() => this.description().length);
  readonly canSubmit = computed(() => this.name().trim().length > 0 && !this.submitting() && this.status() === 'active');

  async ngOnInit(): Promise<void> {
    if (!this.cohortId) { this.loading.set(false); return; }
    try {
      const c = await this.api.get(this.cohortId);
      this.name.set(c.name);
      this.description.set(c.description ?? '');
      this.status.set(c.status);
      this.meta.set({
        createdBy: c.createdBy.name,
        created: dates.formatDate(c.createdAt), // LF44
        members: c.memberCount,
        archived: c.archivedAt ? `${dates.formatDate(c.archivedAt)}${c.archivedBy ? ' by ' + c.archivedBy.name : ''}` : null,
      });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load the cohort.');
    } finally {
      this.loading.set(false);
    }
  }

  cancel(): void { void this.router.navigate(['/cohorts']); }

  /** OP157: asks first, with the same words as the Cohorts list (it used to archive at once). */
  archive(): void {
    const id = this.cohortId;
    if (!id) return;
    this.confirm.confirm({
      header: 'Archive cohort?',
      message: archiveCohortMessage(this.name()),
      acceptLabel: 'Archive', rejectLabel: 'Cancel', acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try { await this.api.archive(id); void this.router.navigate(['/cohorts']); }
        catch (err) { this.error.set(apiError(err).message ?? 'Could not archive.'); }
      },
    });
  }

  async submit(): Promise<void> {
    if (!this.canSubmit()) return;
    this.submitting.set(true);
    this.error.set(null);
    try {
      if (this.cohortId) {
        await this.api.update(this.cohortId, { name: this.name().trim(), description: this.description().trim() || null });
      } else {
        await this.api.create({ name: this.name().trim(), description: this.description().trim() || undefined });
      }
      void this.router.navigate(['/cohorts']);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the cohort.');
      this.submitting.set(false);
    }
  }
}
