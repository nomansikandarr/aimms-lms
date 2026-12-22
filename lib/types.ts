// API contract between the pages and the Next.js route handlers (app/api), backed by MySQL (db/schema.sql).
// IDs are strings (UUIDs for new records), timestamps are ISO-8601 strings in UTC.

export type Role = "admin" | "student";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  cnic?: string; // 35202-1234567-1
  role: Role;
  city?: string;
  createdAt: string;
  /** Only on the signed-in user (/me, login): false for Google-only accounts. */
  hasPassword?: boolean;
  /** Only on the signed-in user: true once linked to a Google account. */
  hasGoogle?: boolean;
}

export type CourseStatus = "draft" | "published";

export type CourseCategory =
  | "Medical & Health"
  | "Engineering & Technical"
  | "Information Technology"
  | "Safety"
  | "Vocational Trades";

export const COURSE_CATEGORIES: CourseCategory[] = [
  "Medical & Health",
  "Engineering & Technical",
  "Information Technology",
  "Safety",
  "Vocational Trades",
];

export interface Course {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: CourseCategory;
  thumbnailUrl: string;
  status: CourseStatus;
  durationLabel: string; // e.g. "6 months"
  createdAt: string;
  updatedAt: string;
  modules: Module[];
}

export interface Module {
  id: string;
  courseId: string;
  title: string;
  position: number;
  lessons: Lesson[];
}

export type LessonType = "video" | "pdf" | "quiz";

export interface Lesson {
  id: string;
  moduleId: string;
  title: string;
  type: LessonType;
  description: string;
  youtubeId?: string;
  pdfUrl?: string;
  quizId?: string;
  durationMinutes: number;
  position: number;
}

export type EnrollmentStatus = "active" | "completed";

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  enrolledAt: string;
  status: EnrollmentStatus;
  progress: number; // 0–100, derived server-side from LessonProgress
  completedLessons: number;
  totalLessons: number;
  lastLessonId?: string;
  completedAt?: string;
}

export interface LessonProgress {
  userId: string;
  lessonId: string;
  completedAt: string;
}

export interface Question {
  id: string;
  quizId: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  passPercent: number;
  questions: Question[];
}

/** A quiz in the admin list (no questions). */
export interface QuizSummary {
  id: string;
  courseId: string;
  title: string;
  passPercent: number;
  questionCount: number;
  lessonCount: number; // lessons that use this quiz
}

/** A quiz as students receive it: no correct answers or explanations (grading is server-side). */
export interface PublicQuiz extends Omit<Quiz, "questions"> {
  questions: Omit<Question, "correctIndex" | "explanation">[];
}

/** Returned after submitting: the attempt plus the answer key for the review screen. */
export interface QuizResult extends QuizAttempt {
  review: { correctIndex: number; explanation?: string }[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  userId: string;
  answers: number[];
  score: number; // number correct
  total: number;
  percent: number;
  passed: boolean;
  submittedAt: string;
}

export interface Certificate {
  id: string;
  number: string; // AIMMS-2026-0001
  userId: string;
  courseId: string;
  issuedAt: string;
  status: "valid" | "revoked";
}

// ---- Composite / response shapes ----

export interface EnrollmentWithCourse extends Enrollment {
  course: Course;
}

export interface EnrollmentRow extends Enrollment {
  studentName: string;
  studentEmail: string;
  courseTitle: string;
}

export interface StudentRow extends User {
  enrollments: { courseId: string; courseTitle: string; progress: number }[];
  avgProgress: number;
}

export interface CertificateRow extends Certificate {
  studentName: string;
  courseTitle: string;
}

export interface VerifyResult {
  valid: boolean;
  reason?: "not_found" | "cnic_mismatch" | "revoked";
  certificate?: CertificateRow;
}

export interface CourseSummary extends Omit<Course, "modules"> {
  moduleCount: number;
  lessonCount: number;
  studentCount: number;
}

export interface AdminStats {
  totalStudents: number;
  totalCourses: number;
  publishedCourses: number;
  totalEnrollments: number;
  completions: number;
  certificatesIssued: number;
  recentEnrollments: EnrollmentRow[];
  popularCourses: { course: CourseSummary; enrollments: number }[];
}

export interface StudentStats {
  enrolled: number;
  lessonsCompleted: number;
  certificates: number;
}
