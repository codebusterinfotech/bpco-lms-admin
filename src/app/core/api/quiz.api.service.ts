// src/app/core/api/quiz.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { QuizContent, UpdateQuizPayload, UpsertQuestionPayload } from './course.types';

/** Module 3 quiz authoring endpoints. */
@Injectable({ providedIn: 'root' })
export class QuizApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  getForLesson(lessonId: string): Promise<QuizContent> {
    return firstValueFrom(this.http.get<QuizContent>(`${this.base}/lessons/${lessonId}/quiz`));
  }
  updateConfig(quizId: string, payload: UpdateQuizPayload): Promise<QuizContent> {
    return firstValueFrom(this.http.patch<QuizContent>(`${this.base}/quizzes/${quizId}`, payload));
  }
  /** OP160 step 11: copies this quiz's settings to every other quiz in its course. */
  applyToCourse(quizId: string): Promise<{ updated: number }> {
    return firstValueFrom(this.http.post<{ updated: number }>(`${this.base}/quizzes/${quizId}/apply-to-course`, {}));
  }
  addQuestion(quizId: string, payload: UpsertQuestionPayload): Promise<QuizContent> {
    return firstValueFrom(
      this.http.post<QuizContent>(`${this.base}/quizzes/${quizId}/questions`, payload),
    );
  }
  updateQuestion(quizId: string, questionId: string, payload: UpsertQuestionPayload): Promise<QuizContent> {
    return firstValueFrom(
      this.http.patch<QuizContent>(`${this.base}/quizzes/${quizId}/questions/${questionId}`, payload),
    );
  }
  deleteQuestion(quizId: string, questionId: string): Promise<QuizContent> {
    return firstValueFrom(
      this.http.delete<QuizContent>(`${this.base}/quizzes/${quizId}/questions/${questionId}`),
    );
  }
  reorderQuestions(quizId: string, order: string[]): Promise<QuizContent> {
    return firstValueFrom(
      this.http.patch<QuizContent>(`${this.base}/quizzes/${quizId}/questions/reorder`, { order }),
    );
  }
}
