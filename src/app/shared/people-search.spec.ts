// SW36: pickers search people on the server instead of loading everyone.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { UsersApiService } from '../core/api/users.api.service';
import { DepartmentsApiService } from '../core/api/departments.api.service';
import { CohortsApiService } from '../core/api/cohorts.api.service';
import { DepartmentsComponent } from '../features/departments/departments.component';
import { CohortMembersComponent } from '../features/cohorts/cohort-members.component';
import { PeopleSearch } from './people-search';

const person = (n: number, over = {}) => ({ id: `u${n}`, name: `Person ${n}`, email: `p${n}@x.test`, roles: ['learner'], department: null, designation: null, employeeId: `${n}`, ...over });
const answer = (items: unknown[], totalItems = items.length) => ({ items, page: 1, pageSize: 50, totalItems, totalPages: Math.ceil(totalItems / 50) });
const settle = () => new Promise((r) => setTimeout(r));

describe('SW36 people pickers with many people (admin app)', () => {
  it('PPL-F01 SW36: one call of 50 people, with the status and the search', async () => {
    const list = vi.fn().mockResolvedValue(answer([person(1)], 17880));
    const s = new PeopleSearch({ list }, 'active');
    await s.load(' asha ');
    expect(list.mock.calls).toEqual([[{ q: 'asha', status: 'active', page: 1, pageSize: 50 }]]);
    expect(s.total()).toBe(17880);
    expect(s.people().length).toBe(1);
  });

  it('PPL-F02 SW36: an older answer that comes in late does not replace the newer one', async () => {
    let slow!: (v: unknown) => void;
    const list = vi.fn().mockReturnValueOnce(new Promise((r) => (slow = r))).mockResolvedValueOnce(answer([person(2)]));
    const s = new PeopleSearch({ list } as never, 'active');
    const first = s.load('a');
    await s.load('ab');
    slow(answer([person(1)]));
    await first;
    expect(s.people().map((p) => p.id)).toEqual(['u2']);
  });

  it('PPL-F03 SW36: typing asks once, for the last text', async () => {
    vi.useFakeTimers();
    const list = vi.fn().mockResolvedValue(answer([]));
    const s = new PeopleSearch({ list }, 'active');
    s.typed('a'); s.typed('as'); s.typed('ash');
    await vi.advanceTimersByTimeAsync(400);
    vi.useRealTimers();
    expect(list).toHaveBeenCalledTimes(1);
    expect(list.mock.calls[0][0].q).toBe('ash');
  });

  it('PPL-F04 SW36: the departments page asks for no people until a department is opened, and keeps the chosen head', async () => {
    const list = vi.fn().mockResolvedValue(answer([person(1), person(2)], 17880));
    const dept = { id: 'd1', name: 'Finance', shortCode: null, description: null, departmentHead: { id: 'u900', name: 'Head Person' }, userCount: 3 };
    TestBed.configureTestingModule({
      providers: [MessageService,
        { provide: UsersApiService, useValue: { list } },
        { provide: DepartmentsApiService, useValue: { list: async () => ({ items: [dept] }) } }],
    });
    const f = TestBed.createComponent(DepartmentsComponent);
    f.detectChanges();
    await settle();
    expect(list).not.toHaveBeenCalled();
    f.componentInstance.openEdit(f.componentInstance.rows()[0]);
    await settle();
    expect(list).toHaveBeenCalledTimes(1);
    expect(f.componentInstance.headOptions().map((o) => o.value)).toEqual(['u900', 'u1', 'u2']);
    expect(f.componentInstance.headOptions()[0].label).toBe('Head Person');
    f.destroy();
  });

  it('PPL-F05 SW36: a person picked for a cohort stays picked after another search', async () => {
    const list = vi.fn().mockResolvedValueOnce(answer([person(1)], 17880)).mockResolvedValueOnce(answer([person(2)]));
    const addMembers = vi.fn().mockResolvedValue({});
    TestBed.configureTestingModule({
      providers: [provideRouter([]),
        { provide: UsersApiService, useValue: { list } },
        { provide: DepartmentsApiService, useValue: { list: async () => ({ items: [] }) } },
        { provide: CohortsApiService, useValue: { get: async () => ({ id: 'c1', name: 'Group' }), members: async () => ({ items: [] }), addMembers } }],
    });
    const f = TestBed.createComponent(CohortMembersComponent);
    f.detectChanges();
    await settle();
    expect(list).not.toHaveBeenCalled();
    const c = f.componentInstance;
    c.openModal();
    await settle();
    c.toggleUser(c.pickedUsers()[0]);
    await c.users.load('two');
    expect(c.pickedUsers().map((u) => u.id)).toEqual(['u2']);
    expect(c.stagedUserChips().map((u) => u.name)).toEqual(['Person 1']);
    c.toggleUser(c.pickedUsers()[0]);
    await c.confirmAdd();
    expect(addMembers.mock.calls[0][1].userIds).toEqual(['u1', 'u2']);
    f.destroy();
  });
});
