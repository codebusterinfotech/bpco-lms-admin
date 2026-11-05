import { CoursesApiService } from '../../core/api/courses.api.service';
import { MyTeamApiService } from '../../core/api/my-team.api.service';
import { AuthService } from '../../core/auth/auth.service';

/** Courses for a report's filter. A manager-only user cannot list admin courses, so gets the published ones they can enrol into. */
export async function reportCourses(
  auth: AuthService,
  coursesApi: CoursesApiService,
  myTeamApi: MyTeamApiService,
): Promise<{ id: string; title: string }[]> {
  if (auth.isManagerOnly) {
    const res = await myTeamApi.enrolCourses({ page_size: 100 });
    return res.data.map((c) => ({ id: c.course_id, title: c.title }));
  }
  const c = await coursesApi.list({ limit: 100 } as never);
  return (c as { items?: { id: string; title: string }[] }).items ?? [];
}
