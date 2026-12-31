// src/app/features/courses/course-changes.ts
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/**
 * SW69: "something in a lesson was saved", from the lesson and quiz editors to the course builder, which
 * then reads the publish check again. A service and not an @Output: a save can end after its editor was
 * closed (the admin already opened another lesson), and an @Output is not heard any more by then.
 */
@Injectable({ providedIn: 'root' })
export class CourseChanges {
  private readonly subject = new Subject<void>();
  readonly saved$ = this.subject.asObservable();
  emit(): void {
    this.subject.next();
  }
}
