// src/app/core/api/quiz.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { QuizContent, UpdateQuizPayload, UpsertQuestionPayload } from './course.types';
import { OwnMessage, ownMessageContext } from './skip-error-toast';

/** Module 3 quiz authoring endpoints. */
@Injectable({ providedIn: 'root' })
export class QuizApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  getForLesson(lessonId: string, opts: OwnMessage = {}): Promise<QuizContent> {
    return firstValueFrom(this.http.get<QuizContent>(`${this.base}/lessons/${lessonId}/quiz`, { context: ownMessageContext(opts) }));
  }
  updateConfig(quizId: string, payload: UpdateQuizPayload, opts: OwnMessage = {}): Promise<QuizContent> {
    return firstValueFrom(this.http.patch<QuizContent>(`${this.base}/quizzes/${quizId}`, payload, { context: ownMessageContext(opts) }));
  }
  /** OP160 step 11: copies this quiz's settings to every other quiz in its course. */
  applyToCourse(quizId: string, opts: OwnMessage = {}): Promise<{ updated: number }> {
    return firstValueFrom(this.http.post<{ updated: number }>(`${this.base}/quizzes/${quizId}/apply-to-course`, {}, { context: ownMessageContext(opts) }));
  }
  addQuestion(quizId: string, payload: UpsertQuestionPayload, opts: OwnMessage = {}): Promise<QuizContent> {
    return firstValueFrom(
      this.http.post<QuizContent>(`${this.base}/quizzes/${quizId}/questions`, payload, { context: ownMessageContext(opts) }),
    );
  }
  updateQuestion(quizId: string, questionId: string, payload: UpsertQuestionPayload, opts: OwnMessage = {}): Promise<QuizContent> {
    return firstValueFrom(
      this.http.patch<QuizContent>(`${this.base}/quizzes/${quizId}/questions/${questionId}`, payload, { context: ownMessageContext(opts) }),
    );
  }
  deleteQuestion(quizId: string, questionId: string, opts: OwnMessage = {}): Promise<QuizContent> {
    return firstValueFrom(
      this.http.delete<QuizContent>(`${this.base}/quizzes/${quizId}/questions/${questionId}`, { context: ownMessageContext(opts) }),
    );
  }
  reorderQuestions(quizId: string, order: string[], opts: OwnMessage = {}): Promise<QuizContent> {
    return firstValueFrom(
      this.http.patch<QuizContent>(`${this.base}/quizzes/${quizId}/questions/reorder`, { order }, { context: ownMessageContext(opts) }),
    );
  }
}
