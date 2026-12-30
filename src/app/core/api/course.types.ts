// src/app/core/api/course.types.ts
// Shapes mirror the Module 3 backend DTOs (backend-packet/api-spec.md).
// Course payloads are snake_case to match that API exactly.

export type CourseStatus = 'draft' | 'published' | 'archived';

export interface AuthorRef {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
}

export interface CategoryRef {
  id: string;
  name: string;
}

/** Cursor-paginated envelope used by Module 3 list endpoints. */
export interface CursorPage<T> {
  items: T[];
  page: { next_cursor: string | null; has_more: boolean };
}

export interface CourseListItem {
  id: string;
  title: string;
  slug: string;
  cover_image_url: string | null;
  thumbnail_url: string | null;
  short_description: string;
  status: CourseStatus;
  sort_order: number;
  category: CategoryRef | null;
  owner: AuthorRef | null;
  collaborator_count: number;
  module_count: number;
  lesson_count: number;
  enrolment_count: number;
  /** OP198: learners who still have the course in My Courses (active, completed or expired), each once. */
  learners_with_course: number;
  storage_bytes: number;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

/** SW24: a gender a course can be marked for. */
export type AudienceGender = 'male' | 'female';

/** SW62: one change of the Audience ticks, or of the people they mean, newest first. */
export interface AudienceHistoryItem {
  id: string;
  at: string;
  /** Null: the hourly run did it. */
  by: string | null;
  ticked: string | null;
  unticked: string | null;
  given: number;
  given_to: string | null;
  taken_back: number;
  taken_back_from: string | null;
}

export interface CourseDetail extends CourseListItem {
  full_description: string | null;
  estimated_duration_minutes: number | null;
  default_due_date_offset_days: number | null;
  validity_period_days: number | null;
  re_enrolment_policy: string;
  /** SEC69: what a cancelled or expired enrolment can still open. */
  closed_access?: 'completed_only' | 'all' | 'none';
  /** SW24: the designations the course is for (the company's ids); empty means nobody gets it by a designation. */
  audience_designation_ids?: number[];
  /** SW61: only in the answer to a save of the ticks: how many people got or lost the course. */
  audience_change?: { added: number; removed: number };
  /** SW24: the genders the course is for; SW64: empty means nobody gets it by a tick. */
  audience_genders?: AudienceGender[];
  drip_mode: string;
  /** LF4: 'module' or 'lesson' in the scheduled modes. */
  schedule_granularity?: string | null;
  /** LF4: 'relative_enrolment' or 'absolute' in the scheduled modes. */
  schedule_date_mode?: string | null;
  issues_certificate?: boolean;
  /** OP197: completed learners with no certificate; Settings asks before turning certificates on when above 0. */
  completed_without_certificate_count?: number;
  certificate_template_override_title?: string | null;
  certificate_template_override_subtitle?: string | null;
  certificate_signatory_override_id?: string | null;
  collaborators: AuthorRef[];
}

export interface CategoryDto {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  course_count: number;
  created_at: string;
}

export interface CreateCoursePayload {
  title: string;
  short_description: string;
  category_id?: string;
  /** LF43: optional; the API makes it from the title when left out. */
  slug?: string;
}

export interface CourseListQuery {
  status?: CourseStatus | 'all';
  category_id?: string;
  owner_id?: string;
  sort?: 'created_at_desc' | 'updated_at_desc' | 'title_asc' | 'sort_order_asc';
  limit?: number;
  cursor?: string;
}

// ---- modules & lessons ----

export type LessonContentType =
  | 'video'
  | 'pdf'
  | 'audio'
  | 'text'
  | 'quiz'
  | 'image_gallery'
  | 'youtube'
  | 'external_link';


export interface ModuleDto {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  sort_order: number;
  lesson_count: number;
  storage_bytes: number;
  unlock_offset_days: number | null;
  unlock_date: string | null;
  is_required: boolean;
  completion_rule_override: string | null;
  created_at: string;
  updated_at: string;
}

export interface LessonDto {
  id: string;
  module_id: string;
  course_id: string;
  content_type: LessonContentType;
  title: string;
  description: string | null;
  sort_order: number;
  is_required: boolean;
  estimated_duration_minutes: number | null;
  /** OP164: the Completion switch Off = completed when the learner opens it. */
  complete_on_open: boolean;
  unlock_offset_days: number | null;
  unlock_date: string | null;
  storage_bytes: number;
  content_complete: boolean;
  content: unknown;
  created_at: string;
  updated_at: string;
}

export interface TextContent {
  lesson_id: string;
  content_html: string;
}

export interface YoutubeContent {
  lesson_id: string;
  youtube_video_id: string;
  youtube_url: string;
  min_watch_percent: number | null;
  embed_url: string;
}

export interface ExternalLinkContent {
  lesson_id: string;
  external_url: string;
  button_label: string;
  short_description: string | null;
}

export interface VideoContent {
  lesson_id: string;
  video_provider: string;
  video_url: string;
  file_size_bytes: number;
  duration_seconds: number | null;
  processing_status: string;
  min_watch_percent: number;
}

export interface AudioContent {
  lesson_id: string;
  audio_url: string;
  file_name: string;
  file_size_bytes: number;
  file_format: string;
  duration_seconds: number | null;
  min_listen_percent: number;
  thumbnail_url: string | null;
}

export interface PdfContent {
  lesson_id: string;
  pdf_url: string;
  file_name: string;
  file_size_bytes: number;
  page_count: number | null;
  auto_complete_on_last_page: boolean;
  /** Minimum number of pages a learner must read to complete; null = no minimum. */
  min_pages_read: number | null;
}

export interface GalleryImage {
  id: string;
  image_url: string;
  file_name: string;
  file_size_bytes: number;
  caption: string | null;
  sort_order: number;
  width: number | null;
  height: number | null;
}

export interface GalleryContent {
  lesson_id: string;
  image_count: number;
  max_images: number;
  /** Minimum number of images a learner must view to complete; null = no minimum. */
  min_images_viewed: number | null;
  images: GalleryImage[];
}

export interface TusTicket {
  library_id: string;
  video_id: string;
  signature: string;
  expiration: number;
  endpoint: string;
  collection_id: string | null;
}

// ---- quiz ----

export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false';

export interface QuizOption {
  id?: string;
  option_text: string;
  is_correct: boolean;
  sort_order?: number;
  /** OP153: a learner picked this option in a submitted attempt, so it cannot be removed. */
  picked?: boolean;
}

export interface QuizQuestion {
  id: string;
  question_type: QuestionType;
  question_text: string;
  explanation: string | null;
  points: number;
  partial_credit_enabled: boolean;
  sort_order: number;
  /** OP153: learners have this question in a submitted attempt, so it cannot be deleted. */
  answered?: boolean;
  options: QuizOption[];
}

export interface QuizContent {
  id: string;
  course_id: string;
  lesson_id: string | null;
  title: string;
  instructions: string | null;
  pass_mark_percent: number;
  randomise_question_order: boolean;
  randomise_option_order: boolean;
  max_attempts: number | null;
  cooldown_hours: number | null;
  time_limit_minutes: number | null;
  show_correct_answers: 'always' | 'never' | 'only_after_pass';
  show_explanations: boolean;
  questions_per_screen: 'one' | 'all';
  /** OP160: a learner who passed may take the quiz again to improve their score. */
  allow_retake_after_pass: boolean;
  question_count: number;
  total_points: number;
  /** OP160 step 11: other quizzes in this course ("Apply these settings to all quizzes in this course"). */
  other_quizzes_in_course: number;
  questions: QuizQuestion[];
}

/** OP160 step 11: the ten quiz settings, shared by a quiz's configuration and the workspace Quiz defaults. */
export type QuizSettings = Pick<QuizContent,
  'pass_mark_percent' | 'max_attempts' | 'cooldown_hours' | 'time_limit_minutes' | 'questions_per_screen' |
  'show_correct_answers' | 'show_explanations' | 'randomise_question_order' | 'randomise_option_order' |
  'allow_retake_after_pass'>;

export interface UpsertQuestionPayload {
  question_type: QuestionType;
  question_text: string;
  explanation?: string | null;
  points?: number;
  partial_credit_enabled?: boolean;
  /** OP153: id is sent for options that already exist, so saving keeps them. */
  options?: { id?: string; option_text: string; is_correct: boolean }[];
}

export type UpdateQuizPayload = Partial<{
  title: string;
  instructions: string | null;
  pass_mark_percent: number;
  randomise_question_order: boolean;
  randomise_option_order: boolean;
  max_attempts: number | null;
  cooldown_hours: number | null;
  time_limit_minutes: number | null;
  show_correct_answers: 'always' | 'never' | 'only_after_pass';
  show_explanations: boolean;
  questions_per_screen: 'one' | 'all';
  allow_retake_after_pass: boolean;
}>;

// ---- collaborators ----

export interface CollaboratorDto extends AuthorRef {
  added_at?: string;
  added_by?: AuthorRef | null;
}

export interface CollaboratorsResponse {
  owner: AuthorRef | null;
  collaborators: CollaboratorDto[];
}

// ---- publish / destructive ----

export interface ValidationIssue {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ChecklistGate {
  label: string;
  status: 'pass' | 'fail';
  sub?: string;
  fix_field?: string;
  /** OP187: on a failing row, the lessons it is about (listed and linked in the drawer). */
  items?: { id: string; title: string }[];
}

export interface ChecklistSection {
  title: string;
  gates: ChecklistGate[];
}

export interface PublishReadiness {
  ready: boolean;
  blocking_issues: ValidationIssue[];
  warnings: ValidationIssue[];
  checklist: ChecklistSection[];
}

export interface DestructiveImpact {
  affected_learners: number;
  affected_enrolments: number;
  affected_certificates: number;
  warning_message: string;
  /** OP96: learners who started or completed the lesson(s) being deleted. */
  learners_with_progress?: number;
  /** OP96: learners who have finished every lesson left, so the delete completes the course for them. */
  would_complete?: number;
  /** OP96: false when the API will refuse this delete; the reason says why. */
  can_delete?: boolean;
  blocked_reason?: 'last_required_lesson' | 'lesson_has_learner_progress' | 'module_has_learner_progress' | null;
  /** OP156: the workspace's days the files are kept (instructors cannot read the settings). */
  retention_days?: number;
}

// ---- update payloads ----

export type UpdateCoursePayload = Partial<{
  title: string;
  short_description: string;
  full_description: string;
  cover_image_url: string | null;
  thumbnail_url: string | null;
  category_id: string | null;
  slug: string;
  estimated_duration_minutes: number | null;
  default_due_date_offset_days: number | null;
  validity_period_days: number | null;
  re_enrolment_policy: string;
  /** SEC69: what a cancelled or expired enrolment can still open. */
  closed_access?: 'completed_only' | 'all' | 'none';
  /** SW24: who the course is for. A sent list takes the place of the saved one; no designation or no gender: nobody gets it by a tick. */
  audience_designation_ids: number[];
  audience_genders: AudienceGender[];
  drip_mode: string;
  schedule_granularity: string | null;
  schedule_date_mode: string | null;
  signatory_name_override: string | null;
  signatory_title_override: string | null;
  signatory_image_url_override: string | null;
  issues_certificate: boolean;
  /** OP197: sent with issues_certificate: true after the admin confirmed issuing to earlier completers. */
  issue_to_completed: boolean;
  certificate_template_override_title: string | null;
  certificate_template_override_subtitle: string | null;
  certificate_signatory_override_id: string | null;
}>;

export interface CreateCategoryPayload {
  name: string;
  description?: string | null;
  color?: string | null;
}

// ---- preview tree (course builder reads the module/lesson tree from here;
//      api-spec §10 GET /preview/courses/{id}) ----

export interface PreviewLesson {
  id: string;
  content_type: LessonContentType;
  title: string;
  sort_order: number;
  estimated_duration_minutes: number | null;
  /** LF28: real clip length of a video/audio lesson (null for other types or not known yet). */
  media_duration_seconds?: number | null;
  is_required: boolean;
  /** LF4: saved unlock day (scheduled courses). */
  unlock_offset_days?: number | null;
  unlock_date?: string | null;
}

export interface PreviewModule {
  id: string;
  title: string;
  sort_order: number;
  /** LF4: saved unlock day (scheduled courses). */
  unlock_offset_days?: number | null;
  unlock_date?: string | null;
  lessons: PreviewLesson[];
}

export interface PreviewTree {
  course: CourseDetail;
  /** OP174: fixed unlock days open at 12:00 AM in this zone. */
  workspace_time_zone?: string;
  modules: PreviewModule[];
}

/** What the API answers for a Bunny video's encoding (LF36). */
export interface EncodeStatus {
  encoding: boolean;
  progress: number;
  state: 'queued' | 'processing' | 'ready' | 'error' | 'check_failed';
}

/** LF35: one row of the read-only Deleted tab. */
export interface DeletedCourse {
  id: string;
  title: string;
  lesson_count: number;
  deleted_at: string;
  deleted_by_name: string | null;
  /** When the nightly job removes its videos and files (deleted_at + retention days). */
  files_remove_on: string;
  /** Set once its files were removed. */
  files_removed_at: string | null;
}

export interface DeletedCoursesResponse {
  /** The workspace's retention days for deleted content (default 30). */
  retention_days: number;
  courses: DeletedCourse[];
}
