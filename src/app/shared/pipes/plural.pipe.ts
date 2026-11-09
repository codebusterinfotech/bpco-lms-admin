// src/app/shared/pipes/plural.pipe.ts
import { Pipe, PipeTransform } from '@angular/core';

/**
 * LF54: a count with its word in the right number: `{{ n | plural:'lesson' }}` gives
 * "1 lesson" / "2 lessons" (and "0 lessons"). Pass the plural when it is not word + "s":
 * `{{ n | plural:'person':'people' }}`. A missing count reads as 0.
 */
@Pipe({ name: 'plural' })
export class PluralPipe implements PipeTransform {
  transform(count: number | null | undefined, singular: string, plural?: string): string {
    const n = count ?? 0;
    return `${n} ${n === 1 ? singular : (plural ?? `${singular}s`)}`;
  }
}
