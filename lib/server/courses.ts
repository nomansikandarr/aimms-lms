import "server-only";
import { randomUUID } from "node:crypto";
import { COURSE_CATEGORIES, type Course, type CourseSummary, type Lesson, type Module, type User } from "@/lib/types";
import { exec, iso, isDuplicate, one, pool, q, tx, type Db, type Row } from "./db";
import { HttpError, int, notFound, oneOf, optStr, str } from "./http";

// ------------------------------------------------------------- mapping
function toLesson(r: Row): Lesson {
  return {
    id: String(r.id),
    moduleId: String(r.module_id),
    title: String(r.title),
    type: r.type as Lesson["type"],
    description: String(r.description ?? ""),
    youtubeId: (r.youtube_id as string | null) ?? undefined,
    pdfUrl: (r.pdf_url as string | null) ?? undefined,
    quizId: (r.quiz_id as string | null) ?? undefined,
    durationMinutes: Number(r.duration_minutes),
    position: Number(r.position),
  };
}

function toCourseBase(r: Row): Omit<Course, "modules"> {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    description: String(r.description ?? ""),
    category: r.category as Course["category"],
    thumbnailUrl: String(r.thumbnail_url ?? ""),
    status: r.status as Course["status"],
    durationLabel: String(r.duration_label ?? ""),
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

/** Full course trees (modules → lessons, in position order), returned in the order of `ids`. */
export async function loadCourses(ids: string[], db: Db = pool()): Promise<Course[]> {
  if (!ids.length) return [];
  const [cs, ms] = await Promise.all([
    q("SELECT * FROM courses WHERE id IN (?)", [ids], db),
    q("SELECT * FROM modules WHERE course_id IN (?) ORDER BY position", [ids], db),
  ]);
  const ls = ms.length ? await q("SELECT * FROM lessons WHERE module_id IN (?) ORDER BY position", [ms.map((m) => m.id)], db) : [];
  const lessonsByModule = new Map<string, Lesson[]>();
  for (const l of ls.map(toLesson)) lessonsByModule.set(l.moduleId, [...(lessonsByModule.get(l.moduleId) ?? []), l]);
  const modulesByCourse = new Map<string, Module[]>();
  for (const m of ms) {
    const mod: Module = { id: String(m.id), courseId: String(m.course_id), title: String(m.title), position: Number(m.position), lessons: lessonsByModule.get(String(m.id)) ?? [] };
    modulesByCourse.set(mod.courseId, [...(modulesByCourse.get(mod.courseId) ?? []), mod]);
  }
  const byId = new Map(cs.map((c) => [String(c.id), { ...toCourseBase(c), modules: modulesByCourse.get(String(c.id)) ?? [] }]));
  return ids.map((id) => byId.get(id)).filter((c): c is Course => !!c);
}

export async function loadCourse(id: string, db?: Db): Promise<Course | null> {
  return (await loadCourses([id], db))[0] ?? null;
}

/** Remove lesson content (video, handout, quiz) from a course a student isn't enrolled in. */
export function outlineOnly(c: Course): Course {
  return {
    ...c,
    modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map(({ youtubeId: _y, pdfUrl: _p, quizId: _q, ...l }) => l) })),
  };
}

const isEnrolled = async (userId: string, courseId: string) =>
  !!(await one("SELECT 1 AS ok FROM enrollments WHERE user_id = ? AND course_id = ?", [userId, courseId]));

/**
 * A course as `user` may see it. Admins see everything. Students see published courses only:
 * the full course if enrolled, otherwise just the outline (or nothing, with `requireEnrolled`).
 */
export async function courseForUser(user: User, course: Course | null, { requireEnrolled = false } = {}): Promise<Course> {
  if (!course) throw notFound();
  if (user.role === "admin") return course;
  if (course.status !== "published") throw notFound();
  if (await isEnrolled(user.id, course.id)) return course;
  if (requireEnrolled) throw notFound();
  return outlineOnly(course);
}

export async function courseIdBySlug(slug: string): Promise<string | null> {
  const r = await one("SELECT id FROM courses WHERE slug = ?", [slug]);
  return r ? String(r.id) : null;
}

const SUMMARY_SQL = `
  SELECT c.*,
    (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id) AS module_count,
    (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lesson_count,
    (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
  FROM courses c`;

export function toSummary(r: Row): CourseSummary {
  return { ...toCourseBase(r), moduleCount: Number(r.module_count), lessonCount: Number(r.lesson_count), studentCount: Number(r.student_count) };
}

export async function listCourseSummaries(): Promise<CourseSummary[]> {
  return (await q(`${SUMMARY_SQL} ORDER BY c.created_at DESC`)).map(toSummary);
}

export async function courseSummaries(ids: string[]): Promise<Map<string, CourseSummary>> {
  if (!ids.length) return new Map();
  const rows = await q(`${SUMMARY_SQL} WHERE c.id IN (?)`, [ids]);
  return new Map(rows.map((r) => [String(r.id), toSummary(r)]));
}

// ------------------------------------------------------------- course CRUD
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const URL_OR_PATH = /^(https?:\/\/|\/)\S+$/;

function courseFields(b: Record<string, unknown>, partial: boolean) {
  const f: Record<string, unknown> = {};
  const has = (k: string) => !partial || k in b;
  if (has("title")) f.title = str(b.title, "title", 200);
  if (has("slug")) {
    const slug = str(b.slug, "slug", 160);
    if (!SLUG.test(slug)) throw new HttpError(400, "invalid_slug");
    f.slug = slug;
  }
  if (has("description")) f.description = typeof b.description === "string" ? b.description.trim().slice(0, 5000) : "";
  if (has("category")) f.category = oneOf(b.category, "category", COURSE_CATEGORIES);
  if (has("thumbnailUrl")) {
    const t = optStr(b.thumbnailUrl, "thumbnailUrl", 500) ?? "";
    if (t && !URL_OR_PATH.test(t)) throw new HttpError(400, "invalid_thumbnailUrl");
    f.thumbnail_url = t;
  }
  if (has("status")) f.status = oneOf(b.status, "status", ["draft", "published"] as const);
  if (has("durationLabel")) f.duration_label = optStr(b.durationLabel, "durationLabel", 40) ?? "";
  return f;
}

export async function createCourse(b: Record<string, unknown>): Promise<Course> {
  const f = courseFields(b, false);
  const id = randomUUID();
  const now = new Date();
  try {
    await exec(
      "INSERT INTO courses (id, slug, title, description, category, thumbnail_url, status, duration_label, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [id, f.slug, f.title, f.description, f.category, f.thumbnail_url, f.status, f.duration_label, now, now],
    );
  } catch (e) {
    if (isDuplicate(e)) throw new HttpError(409, "slug_taken");
    throw e;
  }
  return (await loadCourse(id))!;
}

export async function updateCourse(id: string, b: Record<string, unknown>): Promise<Course> {
  const f = courseFields(b, true);
  const cols = Object.keys(f);
  try {
    const res = await exec(`UPDATE courses SET ${[...cols.map((c) => `${c} = ?`), "updated_at = ?"].join(", ")} WHERE id = ?`, [...cols.map((c) => f[c]), new Date(), id]);
    if (!res.affectedRows) throw notFound();
  } catch (e) {
    if (isDuplicate(e)) throw new HttpError(409, "slug_taken");
    throw e;
  }
  return (await loadCourse(id))!;
}

/** Deletes the course with its modules, lessons, quizzes, enrollments and progress (FK cascade).
 *  Issued certificates stay valid: they keep their own copy of the course title. */
export async function deleteCourse(id: string) {
  const res = await exec("DELETE FROM courses WHERE id = ?", [id]);
  if (!res.affectedRows) throw notFound();
}

const touch = (courseId: string, db: Db) => exec("UPDATE courses SET updated_at = ? WHERE id = ?", [new Date(), courseId], db);

// ------------------------------------------------------------- modules
async function moduleRow(moduleId: string, db?: Db) {
  const m = await one("SELECT id, course_id, position FROM modules WHERE id = ?", [moduleId], db);
  if (!m) throw notFound();
  return { id: String(m.id), courseId: String(m.course_id), position: Number(m.position) };
}

export async function addModule(courseId: string, title: unknown): Promise<Module> {
  const t = str(title, "title", 200);
  return tx(async (c) => {
    if (!(await one("SELECT id FROM courses WHERE id = ? FOR UPDATE", [courseId], c))) throw notFound();
    const max = await one<{ n: number | null }>("SELECT MAX(position) AS n FROM modules WHERE course_id = ?", [courseId], c);
    const m: Module = { id: randomUUID(), courseId, title: t, position: Number(max?.n ?? 0) + 1, lessons: [] };
    await exec("INSERT INTO modules (id, course_id, title, position) VALUES (?,?,?,?)", [m.id, courseId, m.title, m.position], c);
    await touch(courseId, c);
    return m;
  });
}

export async function renameModule(moduleId: string, title: unknown) {
  const t = str(title, "title", 200);
  const m = await moduleRow(moduleId);
  await exec("UPDATE modules SET title = ? WHERE id = ?", [t, moduleId]);
  await touch(m.courseId, pool());
}

/** Swap with the neighbour above (-1) or below (+1), then renumber 1..n. */
async function moveIn(table: "modules" | "lessons", parentCol: "course_id" | "module_id", id: string, dir: -1 | 1, db: Db) {
  const row = await one(`SELECT ${parentCol} AS parent FROM ${table} WHERE id = ?`, [id], db);
  if (!row) throw notFound();
  const siblings = (await q(`SELECT id FROM ${table} WHERE ${parentCol} = ? ORDER BY position FOR UPDATE`, [row.parent], db)).map((r) => String(r.id));
  const i = siblings.indexOf(id);
  const j = i + dir;
  if (j < 0 || j >= siblings.length) return;
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  await renumber(table, siblings, db);
}

async function renumber(table: "modules" | "lessons", orderedIds: string[], db: Db) {
  for (const [i, id] of orderedIds.entries()) await exec(`UPDATE ${table} SET position = ? WHERE id = ?`, [i + 1, id], db);
}

export async function moveModule(moduleId: string, dir: -1 | 1) {
  await tx(async (c) => {
    const m = await moduleRow(moduleId, c);
    await moveIn("modules", "course_id", moduleId, dir, c);
    await touch(m.courseId, c);
  });
}

export async function deleteModule(moduleId: string) {
  await tx(async (c) => {
    const m = await moduleRow(moduleId, c);
    await exec("DELETE FROM modules WHERE id = ?", [moduleId], c);
    const rest = (await q("SELECT id FROM modules WHERE course_id = ? ORDER BY position", [m.courseId], c)).map((r) => String(r.id));
    await renumber("modules", rest, c);
    await touch(m.courseId, c);
  });
}

// ------------------------------------------------------------- lessons
async function lessonFields(b: Record<string, unknown>, courseId: string, db: Db) {
  const type = oneOf(b.type, "type", ["video", "pdf", "quiz"] as const);
  const youtubeId = type === "video" ? str(b.youtubeId, "youtubeId", 20) : null;
  if (youtubeId && !/^[\w-]{11}$/.test(youtubeId)) throw new HttpError(400, "invalid_youtubeId");
  const pdfUrl = type === "quiz" ? null : optStr(b.pdfUrl, "pdfUrl", 500);
  if (type === "pdf" && !pdfUrl) throw new HttpError(400, "invalid_pdfUrl");
  if (pdfUrl && !URL_OR_PATH.test(pdfUrl)) throw new HttpError(400, "invalid_pdfUrl");
  const quizId = type === "quiz" ? str(b.quizId, "quizId", 36) : null;
  if (quizId && !(await one("SELECT id FROM quizzes WHERE id = ? AND course_id = ?", [quizId, courseId], db))) throw new HttpError(400, "invalid_quizId");
  return {
    title: str(b.title, "title", 200),
    type,
    description: typeof b.description === "string" ? b.description.trim().slice(0, 5000) : "",
    youtube_id: youtubeId,
    pdf_url: pdfUrl,
    quiz_id: quizId,
    duration_minutes: int(b.durationMinutes, "durationMinutes", 1, 600),
  };
}

async function lessonRow(lessonId: string, db?: Db) {
  const l = await one("SELECT l.id, l.module_id, m.course_id FROM lessons l JOIN modules m ON m.id = l.module_id WHERE l.id = ?", [lessonId], db);
  if (!l) throw notFound();
  return { id: String(l.id), moduleId: String(l.module_id), courseId: String(l.course_id) };
}

export async function addLesson(moduleId: string, b: Record<string, unknown>): Promise<Lesson> {
  return tx(async (c) => {
    const m = await moduleRow(moduleId, c);
    const f = await lessonFields(b, m.courseId, c);
    const max = await one<{ n: number | null }>("SELECT MAX(position) AS n FROM lessons WHERE module_id = ?", [moduleId], c);
    const id = randomUUID();
    const position = Number(max?.n ?? 0) + 1;
    await exec(
      "INSERT INTO lessons (id, module_id, title, type, description, youtube_id, pdf_url, quiz_id, duration_minutes, position) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [id, moduleId, f.title, f.type, f.description, f.youtube_id, f.pdf_url, f.quiz_id, f.duration_minutes, position],
      c,
    );
    await touch(m.courseId, c);
    return toLesson({ id, module_id: moduleId, position, ...f });
  });
}

export async function updateLesson(lessonId: string, b: Record<string, unknown>): Promise<Lesson> {
  return tx(async (c) => {
    const l = await lessonRow(lessonId, c);
    const f = await lessonFields(b, l.courseId, c);
    await exec(
      "UPDATE lessons SET title = ?, type = ?, description = ?, youtube_id = ?, pdf_url = ?, quiz_id = ?, duration_minutes = ? WHERE id = ?",
      [f.title, f.type, f.description, f.youtube_id, f.pdf_url, f.quiz_id, f.duration_minutes, lessonId],
      c,
    );
    await touch(l.courseId, c);
    return toLesson((await one("SELECT * FROM lessons WHERE id = ?", [lessonId], c))!);
  });
}

export async function moveLesson(lessonId: string, dir: -1 | 1) {
  await tx(async (c) => {
    const l = await lessonRow(lessonId, c);
    await moveIn("lessons", "module_id", lessonId, dir, c);
    await touch(l.courseId, c);
  });
}

export async function deleteLesson(lessonId: string) {
  await tx(async (c) => {
    const l = await lessonRow(lessonId, c);
    await exec("DELETE FROM lessons WHERE id = ?", [lessonId], c);
    const rest = (await q("SELECT id FROM lessons WHERE module_id = ? ORDER BY position", [l.moduleId], c)).map((r) => String(r.id));
    await renumber("lessons", rest, c);
    await touch(l.courseId, c);
  });
}

export { lessonRow };
