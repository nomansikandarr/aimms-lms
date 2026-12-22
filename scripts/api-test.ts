/**
 * End-to-end API checks against a running server with demo mode on (dev server, or a build with
 * NEXT_PUBLIC_DEMO=1). It RESETS the database to the demo data first, so never point it at the live site.
 *
 *   npm run dev            (in another terminal)
 *   npm run test:api       (BASE_URL defaults to http://localhost:3000)
 */
const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PW = "aimms123";

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) passed++;
  else failures.push(`${name}${detail === undefined ? "" : ` — got ${JSON.stringify(detail)}`}`);
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}`);
}

/** A browser-like client that keeps its own session cookie. */
class Client {
  cookie = "";
  async req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) if (c.startsWith("aimms_session=")) this.cookie = c.split(";")[0];
    const text = await res.text();
    let data: any = undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }
  get = (p: string) => this.req("GET", p);
  post = (p: string, b?: unknown) => this.req("POST", p, b ?? {});
  patch = (p: string, b: unknown) => this.req("PATCH", p, b);
  del = (p: string) => this.req("DELETE", p);
  login = (email: string, password = PW) => this.post("/auth/login", { email, password });
}

async function signedIn(email: string, password = PW) {
  const c = new Client();
  const r = await c.login(email, password);
  if (r.status !== 200) throw new Error(`login ${email} failed: ${r.status} ${JSON.stringify(r.data)}`);
  return c;
}

async function main() {
  console.log(`API tests against ${BASE}`);
  const reset = await new Client().post("/dev/reset");
  if (reset.status !== 204) throw new Error(`Could not reset demo data (${reset.status}). Is the server running in dev/demo mode?`);

  // ---------------------------------------------------------------- auth
  console.log("\nAuth");
  const anon = new Client();
  check("wrong password → 401", (await anon.login("ahmed.raza@gmail.com", "nope-nope")).status === 401);
  check("signed-out /me/enrollments → 401", (await anon.get("/me/enrollments")).status === 401);
  const admin = await signedIn("admin@aimms.edu.pk");
  check("admin /me is admin", (await admin.get("/me")).data?.role === "admin");
  const fatima = await signedIn("fatima.noor@hotmail.com");
  check("student on admin route → 403", (await fatima.get("/admin/stats")).status === 403);

  // ------------------------------------------------------------ throttling
  console.log("\nLogin throttling");
  const t = new Client();
  for (let i = 0; i < 5; i++) await t.login("usman.tariq@gmail.com", `wrong-${i}`);
  const blocked = await t.login("usman.tariq@gmail.com", PW);
  check("6th try after 5 failures → 429 even with the right password", blocked.status === 429 && blocked.data?.error === "too_many_attempts", blocked);
  check("other accounts unaffected", (await new Client().login("ahmed.raza@gmail.com")).status === 200);
  const ok = new Client();
  for (let i = 0; i < 4; i++) await ok.login("zainab.akhtar@gmail.com", `wrong-${i}`);
  check("4 failures then the right password → 200", (await ok.login("zainab.akhtar@gmail.com")).status === 200);
  for (let i = 0; i < 4; i++) await ok.login("zainab.akhtar@gmail.com", `wrong-${i}`);
  check("a successful sign-in resets the count", (await ok.login("zainab.akhtar@gmail.com")).status === 200);

  // ------------------------------------------------------------ sign-up
  console.log("\nSelf sign-up");
  const newbie = new Client();
  const su = await newbie.post("/auth/signup", { name: "Sana Malik", email: "Sana.Malik@example.com", phone: "03111234567", password: "sana-password" });
  check("student signs up and is signed in", su.status === 200 && su.data?.role === "student" && su.data?.email === "sana.malik@example.com", su);
  const me = await newbie.get("/me");
  check("/me after sign-up: student with a password", me.data?.id === su.data?.id && me.data?.hasPassword === true && me.data?.hasGoogle === false, me.data);
  check("new student has no enrollments", Array.isArray((await newbie.get("/me/enrollments")).data) && (await newbie.get("/me/enrollments")).data.length === 0);
  check("new student cannot reach admin routes → 403", (await newbie.get("/admin/students")).status === 403);
  check("signs in again with email + password", (await new Client().login("sana.malik@example.com", "sana-password")).status === 200);
  const dupSignup = await new Client().post("/auth/signup", { name: "Someone", email: "ahmed.raza@gmail.com", phone: "03111234567", password: "whatever-123" });
  check("sign-up with a taken email → 409 email_taken", dupSignup.status === 409 && dupSignup.data?.error === "email_taken", dupSignup);
  check("sign-up with a short password → 400", (await new Client().post("/auth/signup", { name: "Some One", email: "a1@example.com", phone: "03111234567", password: "short" })).status === 400);
  check("sign-up with a bad email → 400", (await new Client().post("/auth/signup", { name: "Some One", email: "not-an-email", phone: "03111234567", password: "long-enough-1" })).status === 400);
  check("sign-up cannot choose its role", (await new Client().post("/auth/signup", { name: "Sneaky", email: "sneaky@example.com", phone: "03111234567", password: "long-enough-1", role: "admin" })).data?.role === "student");
  const ipHdr = { "X-Forwarded-For": `203.0.113.${Math.floor(Math.random() * 200) + 1}` };
  let lastStatus = 0;
  for (let i = 0; i < 11; i++)
    lastStatus = (await new Client().req("POST", "/auth/signup", { name: "Bulk User", email: `bulk${i}-${Date.now()}@example.com`, phone: "03111234567", password: "long-enough-1" }, ipHdr)).status;
  check("11th sign-up from one IP within an hour → 429", lastStatus === 429, lastStatus);
  const providers = await anon.get("/auth/providers");
  check("providers endpoint answers", typeof providers.data?.google === "boolean", providers.data);
  if (!providers.data?.google) check("Google start → 404 while not configured", (await anon.get("/auth/google")).status === 404);

  // --------------------------------------------------------- student admin
  console.log("\nStudents");
  const created = await admin.post("/admin/students", { name: "Test Student", email: "test.student@example.com", phone: "03001234567", password: "starting-pw-1" });
  check("admin adds a student", created.status === 200 && created.data?.role === "student", created);
  const sid = created.data?.id as string;
  check("short starting password → 400", (await admin.post("/admin/students", { name: "X Y", email: "x@example.com", phone: "03001234567", password: "short" })).status === 400);
  const student = await signedIn("test.student@example.com", "starting-pw-1");
  check("new student can sign in", (await student.get("/me")).data?.id === sid);

  const dup = await admin.patch(`/admin/students/${sid}`, { name: "Test Student", email: "ahmed.raza@gmail.com", phone: "03001234567" });
  check("edit to a taken email → 409 email_taken", dup.status === 409 && dup.data?.error === "email_taken", dup);
  const edited = await admin.patch(`/admin/students/${sid}`, { name: "Tested Student", email: "test.student@example.com", phone: "03007654321", city: "Murree" });
  check("admin edits a student", edited.status === 200 && edited.data?.name === "Tested Student" && edited.data?.city === "Murree", edited);
  check("student cannot edit students → 403", (await student.patch(`/admin/students/${sid}`, { name: "Hacker", email: "h@example.com", phone: "03001234567" })).status === 403);
  check("cannot edit an admin through the student route → 404", (await admin.patch("/admin/students/u-admin-1", { name: "A", email: "a@example.com", phone: "03001234567" })).status === 404);

  // ------------------------------------------------------------- passwords
  console.log("\nPasswords");
  const second = await signedIn("test.student@example.com", "starting-pw-1"); // another device
  const wrong = await student.post("/me/password", { currentPassword: "not-it-at-all", newPassword: "brand-new-pw" });
  check("change with wrong current password → 400 wrong_password", wrong.status === 400 && wrong.data?.error === "wrong_password", wrong);
  const weak = await student.post("/me/password", { currentPassword: "starting-pw-1", newPassword: "short" });
  check("too-short new password → 400 invalid_newPassword", weak.data?.error === "invalid_newPassword", weak);
  check("change own password → 204", (await student.post("/me/password", { currentPassword: "starting-pw-1", newPassword: "brand-new-pw" })).status === 204);
  check("this device stays signed in", (await student.get("/me")).status === 200);
  check("other devices are signed out", (await second.get("/me")).status === 401);
  check("old password no longer works", (await new Client().login("test.student@example.com", "starting-pw-1")).status === 401);
  check("new password works", (await new Client().login("test.student@example.com", "brand-new-pw")).status === 200);

  check("admin resets the password → 204", (await admin.post(`/admin/students/${sid}/password`, { password: "admin-set-pw" })).status === 204);
  check("reset signs the student out", (await student.get("/me")).status === 401);
  check("student signs in with the reset password", (await new Client().login("test.student@example.com", "admin-set-pw")).status === 200);
  check("student cannot reset passwords → 403", (await fatima.post(`/admin/students/${sid}/password`, { password: "whatever-123" })).status === 403);

  // ----------------------------------------------------------- enrollments
  console.log("\nEnrollments");
  const stu = await signedIn("test.student@example.com", "admin-set-pw");
  const course = (await admin.get("/courses/c-1")).data;
  const en = await admin.post("/admin/enrollments", { userId: sid, courseId: "c-1" });
  check("enroll the student", en.status === 200, en);
  const full = await stu.get(`/courses/slug/${course.slug}`);
  check("enrolled student sees lesson content", full.data?.modules?.[0]?.lessons?.some((l: { youtubeId?: string }) => l.youtubeId), full.status);
  check("unenroll → 204", (await admin.del(`/admin/enrollments/${en.data.id}`)).status === 204);
  check("unenroll again → 404", (await admin.del(`/admin/enrollments/${en.data.id}`)).status === 404);
  const outline = await stu.get(`/courses/slug/${course.slug}`);
  check("after unenroll: outline only", outline.status === 200 && !outline.data.modules.some((m: { lessons: { youtubeId?: string }[] }) => m.lessons.some((l) => l.youtubeId)));
  check("student cannot unenroll → 403", (await fatima.del("/admin/enrollments/e-1")).status === 403);

  // ---------------------------------------------------------- certificates
  console.log("\nCertificates");
  check("student cannot revoke → 403", (await fatima.patch("/certificates/cert-2", { status: "revoked" })).status === 403);
  check("bad status → 400", (await admin.patch("/certificates/cert-2", { status: "deleted" })).status === 400);
  const rev = await admin.patch("/certificates/cert-2", { status: "revoked" });
  check("admin revokes", rev.status === 200 && rev.data?.status === "revoked", rev);
  const v1 = await anon.get("/verify?number=AIMMS-2026-0002");
  check("verify shows revoked", v1.data?.valid === false && v1.data?.reason === "revoked", v1.data);
  check("admin restores", (await admin.patch("/certificates/cert-2", { status: "valid" })).data?.status === "valid");
  check("verify valid again", (await anon.get("/verify?number=AIMMS-2026-0002")).data?.valid === true);
  check("unknown certificate → 404", (await admin.patch("/certificates/nope", { status: "revoked" })).status === 404);

  // ------------------------------------------------------- delete student
  console.log("\nDelete student");
  check("delete a student with a certificate (Usman) → 204", (await admin.del("/admin/students/u-5")).status === 204);
  check("deleted student is gone", !(await admin.get("/admin/students")).data.some((s: { id: string }) => s.id === "u-5"));
  check("their certificate still verifies", (await anon.get("/verify?number=AIMMS-2026-0001")).data?.valid === true);
  check("delete unknown student → 404", (await admin.del("/admin/students/u-5")).status === 404);
  check("cannot delete an admin through the student route → 404", (await admin.del("/admin/students/u-admin-1")).status === 404);

  // --------------------------------------------------------- quiz builder
  console.log("\nQuiz builder");
  const quiz = {
    courseId: "c-1",
    title: "Builder test quiz",
    passPercent: 50,
    questions: [
      { text: "2 + 2 = ?", options: ["3", "4"], correctIndex: 1, explanation: "Basic sums." },
      { text: "Capital of Pakistan?", options: ["Lahore", "Karachi", "Islamabad"], correctIndex: 2 },
    ],
  };
  check("one option → 400", (await admin.post("/admin/quizzes", { ...quiz, questions: [{ text: "Q", options: ["only"], correctIndex: 0 }] })).status === 400);
  check("correctIndex out of range → 400", (await admin.post("/admin/quizzes", { ...quiz, questions: [{ text: "Q", options: ["a", "b"], correctIndex: 2 }] })).status === 400);
  check("no questions → 400", (await admin.post("/admin/quizzes", { ...quiz, questions: [] })).status === 400);
  check("unknown course → 404", (await admin.post("/admin/quizzes", { ...quiz, courseId: "c-404" })).status === 404);
  check("student cannot create → 403", (await fatima.post("/admin/quizzes", quiz)).status === 403);
  const qz = await admin.post("/admin/quizzes", quiz);
  check("admin creates a quiz", qz.status === 200 && qz.data?.questions?.length === 2 && qz.data.questions[1].correctIndex === 2, qz);
  const qid = qz.data?.id as string;
  const list = await admin.get("/admin/quizzes?courseId=c-1");
  const summary = list.data?.find((z: { id: string }) => z.id === qid);
  check("course quiz list has counts", summary?.questionCount === 2 && summary?.lessonCount === 0, summary);
  check("student cannot read the answer key → 403", (await fatima.get(`/admin/quizzes/${qid}`)).status === 403);

  const upd = await admin.patch(`/admin/quizzes/${qid}`, { title: "Builder test quiz v2", passPercent: 100, questions: [...quiz.questions, { text: "Sky colour?", options: ["Blue", "Green"], correctIndex: 0 }] });
  check("admin edits the quiz", upd.status === 200 && upd.data?.title === "Builder test quiz v2" && upd.data?.questions?.length === 3, upd);

  const moduleId = course.modules[0].id as string;
  const lesson = await admin.post(`/modules/${moduleId}/lessons`, { title: "Builder quiz", type: "quiz", description: "", quizId: qid, durationMinutes: 5 });
  check("attach the quiz to a lesson", lesson.status === 200, lesson);
  const pub = await fatima.get(`/quizzes/${qid}`);
  check("enrolled student gets the quiz without answers", pub.status === 200 && pub.data.questions.length === 3 && pub.data.questions.every((q: object) => !("correctIndex" in q)), pub.data);
  const failRes = await fatima.post(`/quizzes/${qid}/attempts`, { answers: [1, 2, 1] });
  check("2/3 with a 100% pass mark → fail", failRes.data?.passed === false && failRes.data?.score === 2, failRes.data);
  const passRes = await fatima.post(`/quizzes/${qid}/attempts`, { answers: [1, 2, 0] });
  check("all correct → pass, graded with the edited questions", passRes.data?.passed === true && passRes.data?.percent === 100, passRes.data);
  check("passing completed the quiz lesson", (await fatima.get("/me/progress")).data?.includes(lesson.data.id));

  const inUse = await admin.del(`/admin/quizzes/${qid}`);
  check("delete a quiz in use → 409 quiz_in_use", inUse.status === 409 && inUse.data?.error === "quiz_in_use", inUse);
  await admin.del(`/lessons/${lesson.data.id}`);
  check("delete after removing the lesson → 204", (await admin.del(`/admin/quizzes/${qid}`)).status === 204);
  check("deleted quiz → 404", (await admin.get(`/admin/quizzes/${qid}`)).status === 404);

  // Leave the database as the demo data set.
  await new Client().post("/dev/reset");

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log("\nFailures:\n" + failures.map((f) => ` - ${f}`).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
