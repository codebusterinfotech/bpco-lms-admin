// src/app/shared/components/coming-soon/coming-soon.component.ts
import { Component, input } from '@angular/core';

/**
 * Phase 0 placeholder for feature surfaces that arrive in later modules.
 * Renders a page header + "coming soon" panel using the admin design tokens.
 */
@Component({
  selector: 'app-coming-soon',
  templateUrl: './coming-soon.component.html',
  styleUrl: './coming-soon.component.scss',
})
export class ComingSoonComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
