// src/app/features/enrolments/enrolments.component.ts
import { Component } from '@angular/core';
import { ComingSoonComponent } from '../../shared/components/coming-soon/coming-soon.component';

@Component({
  selector: 'app-enrolments',
  imports: [ComingSoonComponent],
  templateUrl: './enrolments.component.html',
  styleUrl: './enrolments.component.scss',
})
export class EnrolmentsComponent {}
