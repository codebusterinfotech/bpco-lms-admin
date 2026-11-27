// src/app/features/guide/guide-blocks.component.ts
// OP97: draws a list of guide content blocks (see GuideBlock in guide.types.ts).
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { GuideIconComponent } from './guide-icon.component';
import { GuideTextComponent } from './guide-text.component';
import { GUIDE_ROLE_LABEL, GUIDE_ROLES, GuideAudience, GuideBlock, GuideCard, GuideRole } from './guide.types';

@Component({
  selector: 'app-guide-blocks',
  imports: [RouterLink, GuideIconComponent, GuideTextComponent],
  templateUrl: './guide-blocks.component.html',
  styleUrl: './guide-blocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideBlocksComponent {
  private auth = inject(AuthService);

  readonly blocks = input.required<readonly GuideBlock[]>();
  readonly audience = input<GuideAudience>('all');

  readonly roleLabel = GUIDE_ROLE_LABEL;

  visible(roles: readonly GuideRole[]): boolean {
    const a = this.audience();
    return a === 'all' || roles.includes(a);
  }

  anyVisible(items: readonly { roles: readonly GuideRole[] }[]): boolean {
    return items.some((i) => this.visible(i.roles));
  }

  /** Role pills only when not everyone sees the item. */
  limited(roles: readonly GuideRole[]): boolean {
    return roles.length < GUIDE_ROLES.length;
  }

  /** "Open" only when the reader's own roles may open that page (admins may open all). */
  canOpen(card: GuideCard): boolean {
    if (this.auth.isAdminRole) return true;
    return card.roles.some((r) => (r === 'instructor' && this.auth.isInstructorRole) || (r === 'manager' && this.auth.isManagerRole));
  }
}
