/**
 * Data access layer. Every component talks to the backend ONLY through these
 * functions. Today they read/write an in-browser mock database (persisted to
 * localStorage) with a small simulated delay. In the backend phase, replace
 * each body with a fetch() to the FastAPI endpoint noted above it — the
 * signatures and return types stay the same.
 */
import * as seed from "./mock-data";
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
  LessonProgress,
  LessonType,
  Module,
  Quiz,
  QuizAttempt,
  StudentRow,
  StudentStats,
  User,
  VerifyResult,
} from "./types";

// ------------------------------------------------------------ mock store
interface DB {
  users: User[];
  courses: Course[];
  enrollments: Enrollment[];
  lessonProgress: LessonProgress[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  certificates: Certificate[];
}

const STORAGE_KEY = "aimms-lms-db-v1";
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function freshDB(): DB {
  return clone({
    users: seed.users,
    courses: seed.courses,
    enrollments: seed.enrollments,
    lessonProgress: seed.lessonProgress,
    quizzes: seed.quizzes,
    attempts: [],
    certificates: seed.certificates,
  });
}

let db: DB | null = null;
function getDB(): DB {
  if (db) return db;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) db = JSON.parse(raw) as DB;
    } catch {
      /* storage unavailable or corrupt: fall back to seed */
    }
  }
  if (!db) db = freshDB();
  return db;
}

const listeners = new Set<() => void>();
/** Subscribe to any data change (used by useQuery to refetch live). */
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function commit() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(getDB()));
  } catch {
    /* ignore quota / private mode */
  }
  listeners.forEach((fn) => fn());
}

const delay = (ms = 250 + Math.random() * 250) => new Promise((r) => setTimeout(r, ms));
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// --------------------------------------------------------------- helpers
const allLessons = (c: Course) => c.modules.flatMap((m) => m.lessons);
const courseById = (id: string) => getDB().courses.find((c) => c.id === id);

function summarize(c: Course): CourseSummary {
  const { modules, ...rest } = c;
  return {
    ...rest,
    moduleCount: modules.length,
    lessonCount: allLessons(c).length,
    studentCount: getDB().enrollments.filter((e) => e.courseId === c.id).length,
  };
}

/** Recompute an enrollment's progress from lesson completions (server-side in production). */
function recompute(e: Enrollment): Enrollment {
  const course = courseById(e.courseId);
  if (!course) return e;
  const lessons = allLessons(course);
  const done = new Set(
    getDB().lessonProgress.filter((p) => p.userId === e.userId).map((p) => p.lessonId),
  );
  const completed = lessons.filter((l) => done.has(l.id)).length;
  const progress = lessons.length ? Math.round((completed / lessons.length) * 100) : 0;
  e.completedLessons = completed;
  e.totalLessons = lessons.length;
  e.progress = progress;
  if (progress === 100 && e.status !== "completed") {
    e.status = "completed";
    e.completedAt = now();
  } else if (progress < 100) {
    e.status = "active";
    e.completedAt = undefined;
  }
  return e;
}

function nextCertNumber() {
  const year = new Date().getFullYear();
  const n = getDB().certificates.length + 1;
  return `AIMMS-${year}-${String(n).padStart(4, "0")}`;
}

function certRow(c: Certificate): CertificateRow {
  const d = getDB();
  return {
    ...c,
    studentName: d.users.find((u) => u.id === c.userId)?.name ?? "Unknown",
    courseTitle: d.courses.find((x) => x.id === c.courseId)?.title ?? "Unknown course",
  };
}

function enrollmentRow(e: Enrollment): EnrollmentRow {
  const d = getDB();
  const u = d.users.find((x) => x.id === e.userId);
  return {
    ...recompute(e),
    studentName: u?.name ?? "Unknown",
    studentEmail: u?.email ?? "",
    courseTitle: courseById(e.courseId)?.title ?? "Unknown course",
  };
}

// ================================================================= AUTH
// POST /auth/login  -> { access_token, user }
export async function login(email: string, password: string): Promise<User> {
  await delay();
  const u = getDB().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
  if (!u || password !== seed.DEMO_PASSWORD) throw new ApiError(401, "invalid_credentials");
  return clone(u);
}

// GET /users/demo/{role}  (dev only)
export async function getDemoUser(role: "admin" | "student"): Promise<User> {
  await delay(150);
  const u = getDB().users.find((x) => x.role === role)!;
  return clone(u);
}

// ============================================================== COURSES
// GET /courses  (admin)
export async function getCourses(): Promise<CourseSummary[]> {
  await delay();
  return clone(getDB().courses.map(summarize));
}

// GET /courses/{id}
export async function getCourseById(id: string): Promise<Course | null> {
  await delay();
  return clone(courseById(id) ?? null);
}

// GET /courses/slug/{slug}
export async function getCourseBySlug(slug: string): Promise<Course | null> {
  await delay();
  return clone(getDB().courses.find((c) => c.slug === slug) ?? null);
}

export interface CourseInput {
  title: string;
  slug: string;
  description: string;
  category: CourseCategory;
  thumbnailUrl: string;
  status: CourseStatus;
  durationLabel: string;
}

// POST /courses
export async function createCourse(input: CourseInput): Promise<Course> {
  await delay();
  const d = getDB();
  if (d.courses.some((c) => c.slug === input.slug)) throw new ApiError(409, "slug_taken");
  const course: Course = { ...input, id: uid("c"), createdAt: now(), updatedAt: now(), modules: [] };
  d.courses.push(course);
  commit();
  return clone(course);
}

// PATCH /courses/{id}
export async function updateCourse(id: string, input: Partial<CourseInput>): Promise<Course> {
  await delay();
  const d = getDB();
  const c = courseById(id);
  if (!c) throw new ApiError(404, "not_found");
  if (input.slug && d.courses.some((x) => x.slug === input.slug && x.id !== id))
    throw new ApiError(409, "slug_taken");
  Object.assign(c, input, { updatedAt: now() });
  commit();
  return clone(c);
}

// DELETE /courses/{id}
export async function deleteCourse(id: string): Promise<void> {
  await delay();
  const d = getDB();
  d.courses = d.courses.filter((c) => c.id !== id);
  d.enrollments = d.enrollments.filter((e) => e.courseId !== id);
  commit();
}

// -------------------------------------------------------- modules
function mustCourse(courseId: string) {
  const c = courseById(courseId);
  if (!c) throw new ApiError(404, "not_found");
  return c;
}
function renumber<T extends { position: number }>(arr: T[]) {
  arr.forEach((x, i) => (x.position = i + 1));
}
function move<T>(arr: T[], index: number, dir: -1 | 1) {
  const j = index + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[index], arr[j]] = [arr[j], arr[index]];
}

// POST /courses/{id}/modules
export async function addModule(courseId: string, title: string): Promise<Module> {
  await delay(200);
  const c = mustCourse(courseId);
  const m: Module = { id: uid("m"), courseId, title, position: c.modules.length + 1, lessons: [] };
  c.modules.push(m);
  c.updatedAt = now();
  commit();
  return clone(m);
}

// PATCH /modules/{id}
export async function renameModule(courseId: string, moduleId: string, title: string) {
  await delay(200);
  const m = mustCourse(courseId).modules.find((x) => x.id === moduleId);
  if (!m) throw new ApiError(404, "not_found");
  m.title = title;
  commit();
}

// POST /modules/{id}/move  { direction }
export async function moveModule(courseId: string, moduleId: string, dir: -1 | 1) {
  await delay(120);
  const c = mustCourse(courseId);
  move(c.modules, c.modules.findIndex((m) => m.id === moduleId), dir);
  renumber(c.modules);
  commit();
}

// DELETE /modules/{id}
export async function deleteModule(courseId: string, moduleId: string) {
  await delay(200);
  const c = mustCourse(courseId);
  c.modules = c.modules.filter((m) => m.id !== moduleId);
  renumber(c.modules);
  getDB().enrollments.filter((e) => e.courseId === courseId).forEach(recompute);
  commit();
}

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

// POST /modules/{id}/lessons
export async function addLesson(courseId: string, moduleId: string, input: LessonInput): Promise<Lesson> {
  await delay(200);
  const m = mustCourse(courseId).modules.find((x) => x.id === moduleId);
  if (!m) throw new ApiError(404, "not_found");
  const l: Lesson = { ...input, id: uid("l"), moduleId, position: m.lessons.length + 1 };
  m.lessons.push(l);
  getDB().enrollments.filter((e) => e.courseId === courseId).forEach(recompute);
  commit();
  return clone(l);
}

// PATCH /lessons/{id}
export async function updateLesson(courseId: string, lessonId: string, input: LessonInput) {
  await delay(200);
  for (const m of mustCourse(courseId).modules) {
    const l = m.lessons.find((x) => x.id === lessonId);
    if (l) {
      Object.assign(l, input);
      commit();
      return clone(l);
    }
  }
  throw new ApiError(404, "not_found");
}

// POST /lessons/{id}/move  { direction }
export async function moveLesson(courseId: string, moduleId: string, lessonId: string, dir: -1 | 1) {
  await delay(120);
  const m = mustCourse(courseId).modules.find((x) => x.id === moduleId);
  if (!m) return;
  move(m.lessons, m.lessons.findIndex((l) => l.id === lessonId), dir);
  renumber(m.lessons);
  commit();
}

// DELETE /lessons/{id}
export async function deleteLesson(courseId: string, moduleId: string, lessonId: string) {
  await delay(200);
  const m = mustCourse(courseId).modules.find((x) => x.id === moduleId);
  if (!m) return;
  m.lessons = m.lessons.filter((l) => l.id !== lessonId);
  renumber(m.lessons);
  getDB().enrollments.filter((e) => e.courseId === courseId).forEach(recompute);
  commit();
}

// ===================================================== STUDENT LEARNING
// GET /me/enrollments
export async function getMyEnrollments(userId: string): Promise<EnrollmentWithCourse[]> {
  await delay();
  const d = getDB();
  return clone(
    d.enrollments
      .filter((e) => e.userId === userId)
      .map((e) => ({ ...recompute(e), course: courseById(e.courseId)! }))
      .filter((e) => e.course)
      .sort((a, b) => (b.enrolledAt > a.enrolledAt ? 1 : -1)),
  );
}

// GET /me/stats
export async function getMyStats(userId: string): Promise<StudentStats> {
  await delay(200);
  const d = getDB();
  return {
    enrolled: d.enrollments.filter((e) => e.userId === userId).length,
    lessonsCompleted: d.lessonProgress.filter((p) => p.userId === userId).length,
    certificates: d.certificates.filter((c) => c.userId === userId).length,
  };
}

// GET /me/progress  -> completed lesson ids
export async function getCompletedLessonIds(userId: string): Promise<string[]> {
  await delay(150);
  return getDB().lessonProgress.filter((p) => p.userId === userId).map((p) => p.lessonId);
}

// GET /me/last-activity -> the enrollment to "continue learning"
export async function getContinueLearning(userId: string): Promise<EnrollmentWithCourse | null> {
  const list = await getMyEnrollments(userId);
  const active = list.filter((e) => e.status === "active");
  if (!active.length) return list[0] ?? null;
  const d = getDB();
  const lastTouched = (e: Enrollment) => {
    const ids = new Set(allLessons(courseById(e.courseId)!).map((l) => l.id));
    const times = d.lessonProgress.filter((p) => p.userId === userId && ids.has(p.lessonId)).map((p) => p.completedAt);
    return times.sort().pop() ?? e.enrolledAt;
  };
  return active.sort((a, b) => (lastTouched(b) > lastTouched(a) ? 1 : -1))[0];
}

/**
 * POST /me/lessons/{lessonId}/complete   { completed: boolean }
 * Returns the updated enrollment and a certificate if this completed the course.
 */
export async function setLessonComplete(
  userId: string,
  courseId: string,
  lessonId: string,
  completed: boolean,
): Promise<{ enrollment: Enrollment; certificate?: Certificate }> {
  await delay(200);
  const d = getDB();
  const exists = d.lessonProgress.some((p) => p.userId === userId && p.lessonId === lessonId);
  if (completed && !exists) d.lessonProgress.push({ userId, lessonId, completedAt: now() });
  if (!completed) d.lessonProgress = d.lessonProgress.filter((p) => !(p.userId === userId && p.lessonId === lessonId));
  const e = d.enrollments.find((x) => x.userId === userId && x.courseId === courseId);
  if (!e) throw new ApiError(403, "not_enrolled");
  e.lastLessonId = lessonId;
  recompute(e);
  let certificate: Certificate | undefined;
  if (e.status === "completed" && !d.certificates.some((c) => c.userId === userId && c.courseId === courseId)) {
    certificate = { id: uid("cert"), number: nextCertNumber(), userId, courseId, issuedAt: now(), status: "valid" };
    d.certificates.push(certificate);
  }
  commit();
  return clone({ enrollment: e, certificate });
}

// POST /me/courses/{courseId}/last-lesson
export async function setLastLesson(userId: string, courseId: string, lessonId: string) {
  const e = getDB().enrollments.find((x) => x.userId === userId && x.courseId === courseId);
  if (e && e.lastLessonId !== lessonId) {
    e.lastLessonId = lessonId;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(getDB()));
    } catch {}
  }
}

// ================================================================ QUIZZES
// GET /quizzes/{id}   (correctIndex would be stripped by the real API)
export async function getQuiz(id: string): Promise<Quiz | null> {
  await delay();
  return clone(getDB().quizzes.find((q) => q.id === id) ?? null);
}

// GET /quizzes
export async function getQuizzes(): Promise<Pick<Quiz, "id" | "title" | "courseId">[]> {
  await delay(120);
  return getDB().quizzes.map(({ id, title, courseId }) => ({ id, title, courseId }));
}

// POST /quizzes/{id}/attempts  { answers }
export async function submitQuiz(userId: string, quizId: string, answers: number[]): Promise<QuizAttempt> {
  await delay(400);
  const d = getDB();
  const quiz = d.quizzes.find((q) => q.id === quizId);
  if (!quiz) throw new ApiError(404, "not_found");
  const score = quiz.questions.reduce((s, q, i) => s + (answers[i] === q.correctIndex ? 1 : 0), 0);
  const percent = Math.round((score / quiz.questions.length) * 100);
  const attempt: QuizAttempt = {
    id: uid("att"),
    quizId,
    userId,
    answers,
    score,
    total: quiz.questions.length,
    percent,
    passed: percent >= quiz.passPercent,
    submittedAt: now(),
  };
  d.attempts.push(attempt);
  commit();
  if (attempt.passed) {
    const lesson = d.courses.flatMap(allLessons).find((l) => l.quizId === quizId);
    if (lesson && d.enrollments.some((e) => e.userId === userId && e.courseId === quiz.courseId))
      await setLessonComplete(userId, quiz.courseId, lesson.id, true);
  }
  return clone(attempt);
}

// =========================================================== CERTIFICATES
// GET /me/certificates
export async function getMyCertificates(userId: string): Promise<CertificateRow[]> {
  await delay();
  return clone(getDB().certificates.filter((c) => c.userId === userId).map(certRow));
}

// GET /certificates/{id}
export async function getCertificate(id: string): Promise<(CertificateRow & { cnic?: string }) | null> {
  await delay();
  const c = getDB().certificates.find((x) => x.id === id);
  if (!c) return null;
  return clone({ ...certRow(c), cnic: getDB().users.find((u) => u.id === c.userId)?.cnic });
}

// GET /certificates  (admin)
export async function getAllCertificates(): Promise<CertificateRow[]> {
  await delay();
  return clone([...getDB().certificates].reverse().map(certRow));
}

// GET /public/verify?number=&cnic=
export async function verifyCertificate(number: string, cnic?: string): Promise<VerifyResult> {
  await delay(500);
  const d = getDB();
  const c = d.certificates.find((x) => x.number.toLowerCase() === number.trim().toLowerCase());
  if (!c) return { valid: false, reason: "not_found" };
  if (cnic) {
    const u = d.users.find((x) => x.id === c.userId);
    const norm = (s: string) => s.replace(/\D/g, "");
    if (!u?.cnic || norm(u.cnic) !== norm(cnic)) return { valid: false, reason: "cnic_mismatch" };
  }
  if (c.status === "revoked") return { valid: false, reason: "revoked", certificate: certRow(c) };
  return { valid: true, certificate: clone(certRow(c)) };
}

// ================================================================ ADMIN
// GET /admin/students
export async function getStudents(): Promise<StudentRow[]> {
  await delay();
  const d = getDB();
  return clone(
    d.users
      .filter((u) => u.role === "student")
      .map((u) => {
        const ens = d.enrollments.filter((e) => e.userId === u.id).map(recompute);
        return {
          ...u,
          enrollments: ens.map((e) => ({
            courseId: e.courseId,
            courseTitle: courseById(e.courseId)?.title ?? "",
            progress: e.progress,
          })),
          avgProgress: ens.length ? Math.round(ens.reduce((s, e) => s + e.progress, 0) / ens.length) : 0,
        };
      })
      .reverse(),
  );
}

export interface StudentInput {
  name: string;
  email: string;
  phone: string;
  cnic?: string;
  city?: string;
}

// POST /admin/students
export async function createStudent(input: StudentInput): Promise<User> {
  await delay();
  const d = getDB();
  if (d.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase()))
    throw new ApiError(409, "email_taken");
  const u: User = { ...input, id: uid("u"), role: "student", createdAt: now() };
  d.users.push(u);
  commit();
  return clone(u);
}

// POST /admin/enrollments  { userId, courseId }
export async function enrollStudent(userId: string, courseId: string): Promise<Enrollment> {
  await delay();
  const d = getDB();
  if (d.enrollments.some((e) => e.userId === userId && e.courseId === courseId))
    throw new ApiError(409, "already_enrolled");
  const e: Enrollment = recompute({
    id: uid("e"),
    userId,
    courseId,
    enrolledAt: now(),
    status: "active",
    progress: 0,
    completedLessons: 0,
    totalLessons: 0,
  });
  d.enrollments.push(e);
  commit();
  return clone(e);
}

// GET /admin/enrollments
export async function getEnrollments(): Promise<EnrollmentRow[]> {
  await delay();
  return clone(
    [...getDB().enrollments].sort((a, b) => (b.enrolledAt > a.enrolledAt ? 1 : -1)).map(enrollmentRow),
  );
}

// GET /admin/stats
export async function getAdminStats(): Promise<AdminStats> {
  await delay();
  const d = getDB();
  d.enrollments.forEach(recompute);
  const popular = d.courses
    .map((c) => ({ course: summarize(c), enrollments: d.enrollments.filter((e) => e.courseId === c.id).length }))
    .sort((a, b) => b.enrollments - a.enrollments)
    .slice(0, 5);
  return clone({
    totalStudents: d.users.filter((u) => u.role === "student").length,
    totalCourses: d.courses.length,
    publishedCourses: d.courses.filter((c) => c.status === "published").length,
    totalEnrollments: d.enrollments.length,
    completions: d.enrollments.filter((e) => e.status === "completed").length,
    certificatesIssued: d.certificates.length,
    recentEnrollments: [...d.enrollments]
      .sort((a, b) => (b.enrolledAt > a.enrolledAt ? 1 : -1))
      .slice(0, 6)
      .map(enrollmentRow),
    popularCourses: popular,
  });
}

// ------------------------------------------------------------ dev only
export function resetDemoData() {
  db = freshDB();
  commit();
}
