// src/app/shared/export-toast/export-toast-stack.component.ts
import { Component, inject } from '@angular/core';
import { ExportToastService, ExportToast } from '../../core/export/export-toast.service';

/** Global overlay stack for CSV export toasts (M5 mockup 14). Mounted once in the app shell. */
@Component({
  selector: 'app-export-toast-stack',
  templateUrl: './export-toast-stack.component.html',
  styleUrl: './export-toast-stack.component.scss',
})
export class ExportToastStackComponent {
  readonly svc = inject(ExportToastService);

  role(t: ExportToast): string { return t.kind === 'ready' ? 'status' : 'alert'; }
}
