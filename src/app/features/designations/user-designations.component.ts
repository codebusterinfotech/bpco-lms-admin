// src/app/features/designations/user-designations.component.ts
import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Select } from 'primeng/select';
import { apiError } from '../../core/api/api-error';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { PlaceDto, PlaceType, UserDesignation, UserDesignationsApiService, UserDesignationsDto } from '../../core/api/user-designations.api.service';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';

const SEARCH_WAIT_MS = 300;

/**
 * SW48: the designations of one person, by place, on the person's page. One designation can be
 * given in several mandals at once, and a person can hold several. Each change is saved at once.
 */
@Component({
  selector: 'app-user-designations',
  imports: [FormsModule, Select, ConfirmDialog, SelectAutoFilterDirective],
  templateUrl: './user-designations.component.html',
  styleUrl: './user-designations.component.scss',
})
export class UserDesignationsComponent implements OnInit {
  readonly userId = input.required<string>();
  /** After every load and change: the page shows the count and the highest designation. */
  readonly loaded = output<UserDesignationsDto>();

  private api = inject(UserDesignationsApiService);
  private designationsApi = inject(DesignationsApiService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);

  readonly data = signal<UserDesignationsDto | null>(null);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  readonly designationOptions = signal<{ label: string; value: number }[]>([]);
  readonly typeOptions: { label: string; value: PlaceType }[] = [
    { label: 'Mandal', value: 'mandal' },
    { label: 'Xetra', value: 'xetra' },
    { label: 'Zone', value: 'zone' },
    { label: 'Region', value: 'region' },
    { label: 'Department', value: 'department' },
  ];

  readonly designationId = signal<number | null>(null);
  readonly placeType = signal<PlaceType>('mandal');
  readonly search = signal('');
  readonly found = signal<PlaceDto[]>([]);
  readonly foundTotal = signal(0);
  readonly searching = signal(false);
  readonly searchFailed = signal(false);
  readonly chosen = signal<PlaceDto[]>([]);

  readonly canAdd = computed(() => this.designationId() != null && this.chosen().length > 0 && !this.saving());
  readonly wingNote = computed(() => {
    const gender = this.data()?.user.gender;
    if (!gender) return 'This person has no gender set, so the places of both wings are listed.';
    return `Only places of the ${gender === 'male' ? 'Purush' : 'Mahila'} wing are listed, as this person is ${gender}.`;
  });

  private timer: ReturnType<typeof setTimeout> | null = null;
  private searchNo = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => { if (this.timer) clearTimeout(this.timer); });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
    if (this.data()) await this.find();
  }

  async load(): Promise<void> {
    this.error.set(null);
    try {
      const [data, list] = await Promise.all([this.api.get(this.userId()), this.designationsApi.list()]);
      this.designationOptions.set(list.items.map((d) => ({ label: d.name === d.dg_name ? d.name : `${d.name} (${d.dg_name})`, value: d.id })));
      this.show(data);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load the designations.');
    }
  }

  setType(type: PlaceType): void {
    this.placeType.set(type);
    void this.find();
  }

  onSearch(text: string): void {
    this.search.set(text);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.find(), SEARCH_WAIT_MS);
  }

  async find(): Promise<void> {
    const no = ++this.searchNo; // a slow older answer must not replace a newer one
    this.searching.set(true);
    this.searchFailed.set(false);
    try {
      const res = await this.api.places({ q: this.search().trim(), type: this.placeType(), wing: this.data()?.user.gender ?? undefined });
      if (no !== this.searchNo) return;
      this.found.set(res.items);
      this.foundTotal.set(res.totalItems);
    } catch {
      if (no === this.searchNo) this.searchFailed.set(true);
    } finally {
      if (no === this.searchNo) this.searching.set(false);
    }
  }

  isChosen(p: PlaceDto): boolean { return this.chosen().some((c) => c.id === p.id); }
  toggle(p: PlaceDto): void { this.chosen.update((list) => (this.isChosen(p) ? list.filter((c) => c.id !== p.id) : [...list, p])); }
  under(p: PlaceDto): string { return p.path.join(' › '); }

  async add(): Promise<void> {
    const designationId = this.designationId();
    if (designationId == null || !this.canAdd()) return;
    const before = this.data()?.items.length ?? 0;
    this.saving.set(true);
    try {
      const res = await this.api.assign(this.userId(), designationId, this.chosen().map((p) => p.id));
      const added = res.items.length - before;
      this.show(res);
      this.chosen.set([]);
      this.toast.add(added > 0
        ? { severity: 'success', summary: added === 1 ? 'Designation added' : `${added} designations added` }
        : { severity: 'info', summary: 'Nothing to add', detail: 'This person already has this designation there.' });
    } catch {
      /* the interceptor shows the message; the choice stays */
    } finally {
      this.saving.set(false);
    }
  }

  remove(item: UserDesignation): void {
    this.confirm.confirm({
      key: 'user-designations',
      header: 'Remove designation?',
      message: `${this.data()?.user.name} will no longer be ${item.designation.name} in ${item.place.name}. The other designations stay.`,
      acceptLabel: 'Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          this.show(await this.api.remove(this.userId(), item));
          this.toast.add({ severity: 'success', summary: 'Designation removed' });
        } catch {
          /* the interceptor shows the message */
        }
      },
    });
  }

  private show(data: UserDesignationsDto): void {
    this.data.set(data);
    this.loaded.emit(data);
  }
}
