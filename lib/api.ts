/**
 * Browser-side data access. Every component talks to the server ONLY through
 * these functions; each calls a Route Handler under app/api (MySQL-backed).
 * The signed-in user comes from the httpOnly session cookie, so `userId`
 * arguments kept for compatibility are ignored by the server.
 */
import type {
  AdminStats,
  Certificate,
  CertificateRow,
  Course,
  CourseCategory,
  CourseStatus,
  CourseSummary,
  Enrollment,
  EnrollmentRow,
  EnrollmentWithCourse,
  Lesson,
  LessonType,
  Module,
  PublicQuiz,
  Quiz,
  QuizResult,
  QuizSummary,
  StudentRow,
  StudentStats,
  User,
  VerifyResult,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// ------------------------------------------------------------ live updates
const listeners = new Set<() => void>();
/** Subscribe to data changes: useQuery refetches after every successful write. */
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const notify = () => listeners.forEach((fn) => fn());

let onUnauthorized: (() => void) | null = null;
/** Called when the server says the session is gone (expired, or user deleted). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

async function http<T>(method: Method, path: string, body?: unknown, { silent = false } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) {
    let code = "error";
    try {
      code = (await res.json()).error ?? code;
    } catch {
      /* non-JSON error page */
    }
    if (res.status === 401 && !path.startsWith("/auth/") && path !== "/me") onUnauthorized?.();
    throw new ApiError(res.status, code);
  }
  const data = res.status === 204 ? undefined : await res.json();
  if (method !== "GET" && !silent) notify();
  return data as T;
}

const enc = encodeURIComponent;
const get = <T>(path: string) => http<T>("GET", path);
/** GET that resolves to null on 404/403 (pages show "not found" instead of erroring). */
const getOrNull = <T>(path: string) =>
  get<T>(path).catch((e) => {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null;
    throw e;
  });

// ================================================================= AUTH
export const login = (email: string, password: string) => http<User>("POST", "/auth/login", { email, password }, { silent: true });
export const logout = () => http<void>("POST", "/auth/logout", undefined, { silent: true });
export const getMe = () => getOrNull<User>("/me").catch(() => null);
export interface SignupInput {
  name: string;
  email: string;
  phone: string;
  cnic?: string;
  city?: string;
  password: string;
}
/** Create a student account and sign in. 409 email_taken, 429 too_many_attempts. */
export const signup = (input: SignupInput) => http<User>("POST", "/auth/signup", input, { silent: true });
/** Which sign-in options are configured on the server. */
export const getProviders = () => get<{ google: boolean }>("/auth/providers").catch(() => ({ google: false }));
/** Full-page navigation that starts "Sign in with Google". */
export const GOOGLE_SIGNIN_URL = "/api/auth/google";

/** Change your own password (or set one on a Google-only account: currentPassword is then ignored); 400 wrong_password if the current one is wrong. */
export const changePassword = (currentPassword: string, newPassword: string) =>
  http<void>("POST", "/me/password", { currentPassword, newPassword }, { silent: true });
/** Dev / demo mode only. */
export const getDemoUser = (role: "admin" | "student") => http<User>("POST", "/auth/demo", { role }, { silent: true });

// ============================================================== COURSES
export const getCourses = () => get<CourseSummary[]>("/courses");
export const getCourseById = (id: string) => getOrNull<Course>(`/courses/${enc(id)}`);
export const getCourseBySlug = (slug: string) => getOrNull<Course>(`/courses/slug/${enc(slug)}`);

export interface CourseInput {
  title: string;
  slug: string;
  description: string;
  category: CourseCategory;
  thumbnailUrl: string;
  status: CourseStatus;
  durationLabel: string;
}

export const createCourse = (input: CourseInput) => http<Course>("POST", "/courses", input);
export const updateCourse = (id: string, input: Partial<CourseInput>) => http<Course>("PATCH", `/courses/${enc(id)}`, input);
export const deleteCourse = (id: string) => http<void>("DELETE", `/courses/${enc(id)}`);

// -------------------------------------------------------- modules
export const addModule = (courseId: string, title: string) => http<Module>("POST", `/courses/${enc(courseId)}/modules`, { title });
export const renameModule = (_courseId: string, moduleId: string, title: string) => http<void>("PATCH", `/modules/${enc(moduleId)}`, { title });
export const moveModule = (_courseId: string, moduleId: string, direction: -1 | 1) => http<void>("POST", `/modules/${enc(moduleId)}/move`, { direction });
export const deleteModule = (_courseId: string, moduleId: string) => http<void>("DELETE", `/modules/${enc(moduleId)}`);

// -------------------------------------------------------- lessons
export interface LessonInput {
  title: string;
  type: LessonType;
  description: string;
  youtubeId?: string;
  pdfUrl?: string;
  quizId?: string;
  durationMinutes: number;
}

export const addLesson = (_courseId: string, moduleId: string, input: LessonInput) => http<Lesson>("POST", `/modules/${enc(moduleId)}/lessons`, input);
export const updateLesson = (_courseId: string, lessonId: string, input: LessonInput) => http<Lesson>("PATCH", `/lessons/${enc(lessonId)}`, input);
export const moveLesson = (_courseId: string, _moduleId: string, lessonId: string, direction: -1 | 1) =>
  http<void>("POST", `/lessons/${enc(lessonId)}/move`, { direction });
export const deleteLesson = (_courseId: string, _moduleId: string, lessonId: string) => http<void>("DELETE", `/lessons/${enc(lessonId)}`);

// ===================================================== STUDENT LEARNING
export const getMyEnrollments = (_userId?: string) => get<EnrollmentWithCourse[]>("/me/enrollments");
export const getMyStats = (_userId?: string) => get<StudentStats>("/me/stats");
export const getCompletedLessonIds = (_userId?: string) => get<string[]>("/me/progress");
export const getContinueLearning = (_userId?: string) => get<EnrollmentWithCourse | null>("/me/continue");

/** Returns the updated enrollment, and a certificate if this completed the course. */
export const setLessonComplete = (_userId: string, _courseId: string, lessonId: string, completed: boolean) =>
  http<{ enrollment: Enrollment; certificate?: Certificate }>("POST", `/me/lessons/${enc(lessonId)}/complete`, { completed });

/** Remembers where the student is; doesn't refresh other screens. */
export const setLastLesson = (_userId: string, courseId: string, lessonId: string) =>
  http<void>("POST", `/me/courses/${enc(courseId)}/last-lesson`, { lessonId }, { silent: true }).catch(() => {});

// ================================================================ QUIZZES
/** The quiz without correct answers; they come back in the graded result. */
export const getQuiz = (id: string) => getOrNull<PublicQuiz>(`/quizzes/${enc(id)}`);
export const getQuizzes = () => get<Pick<Quiz, "id" | "title" | "courseId">[]>("/quizzes");
export const submitQuiz = (_userId: string, quizId: string, answers: number[]) => http<QuizResult>("POST", `/quizzes/${enc(quizId)}/attempts`, { answers });

// ------------------------------------------------- quiz builder (admin)
export interface QuestionInput {
  text: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}
export interface QuizInput {
  title: string;
  passPercent: number;
  questions: QuestionInput[];
}
export const getCourseQuizzes = (courseId: string) => get<QuizSummary[]>(`/admin/quizzes?courseId=${enc(courseId)}`);
/** The full quiz including the answer key. */
export const getQuizForEdit = (id: string) => getOrNull<Quiz>(`/admin/quizzes/${enc(id)}`);
export const createQuiz = (courseId: string, input: QuizInput) => http<Quiz>("POST", "/admin/quizzes", { courseId, ...input });
export const updateQuiz = (id: string, input: QuizInput) => http<Quiz>("PATCH", `/admin/quizzes/${enc(id)}`, input);
/** 409 quiz_in_use while a lesson uses it. */
export const deleteQuiz = (id: string) => http<void>("DELETE", `/admin/quizzes/${enc(id)}`);

// =========================================================== CERTIFICATES
export const getMyCertificates = (_userId?: string) => get<CertificateRow[]>("/me/certificates");
export const getCertificate = (id: string) => getOrNull<CertificateRow & { cnic?: string }>(`/certificates/${enc(id)}`);
export const getAllCertificates = () => get<CertificateRow[]>("/certificates");
export const setCertificateStatus = (id: string, status: "valid" | "revoked") => http<CertificateRow>("PATCH", `/certificates/${enc(id)}`, { status });
export const verifyCertificate = (number: string, cnic?: string) =>
  get<VerifyResult>(`/verify?number=${enc(number.trim())}${cnic?.trim() ? `&cnic=${enc(cnic.trim())}` : ""}`);

// ================================================================ ADMIN
export const getStudents = () => get<StudentRow[]>("/admin/students");

export interface StudentInput {
  name: string;
  email: string;
  phone: string;
  cnic?: string;
  city?: string;
  password: string;
}

export const createStudent = (input: StudentInput) => http<User>("POST", "/admin/students", input);
export type StudentProfileInput = Omit<StudentInput, "password">;
export const updateStudent = (id: string, input: StudentProfileInput) => http<User>("PATCH", `/admin/students/${enc(id)}`, input);
/** Deletes the student's enrollments, progress and attempts; certificates stay valid. */
export const deleteStudent = (id: string) => http<void>("DELETE", `/admin/students/${enc(id)}`);
export const resetStudentPassword = (id: string, password: string) => http<void>("POST", `/admin/students/${enc(id)}/password`, { password }, { silent: true });
export const enrollStudent = (userId: string, courseId: string) => http<Enrollment>("POST", "/admin/enrollments", { userId, courseId });
/** Lesson progress is kept, so re-enrolling restores it. */
export const unenroll = (enrollmentId: string) => http<void>("DELETE", `/admin/enrollments/${enc(enrollmentId)}`);
export const getEnrollments = () => get<EnrollmentRow[]>("/admin/enrollments");
export const getAdminStats = () => get<AdminStats>("/admin/stats");

// ------------------------------------------------------------ demo only
/** Reload the demo data set (development / NEXT_PUBLIC_DEMO=1 only). */
export const resetDemoData = () => http<void>("POST", "/dev/reset");
