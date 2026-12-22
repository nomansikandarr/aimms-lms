# AIMMS LMS

Learning management system for **Abaseen Institute of Medical & Modern Sciences, Islamabad**.
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · MySQL / MariaDB · lucide-react · sonner. English only.
Branding: logo and crest from lms.aimms.edu.pk; palette and fonts follow aimms.edu.pk.

The pages are client components that call Route Handlers under `app/api`; those talk to MySQL.
Sessions are a signed, httpOnly cookie. Quizzes are graded on the server.

## Run it locally

Requires Node.js 20.9+ and a MySQL 8 or MariaDB 10.6+ database.

```bash
npm install
cp .env.example .env.local   # then fill in the DB_* values and AUTH_SECRET
npm run db:migrate           # create the tables (safe to re-run)
npm run db:seed              # load the demo data (6 courses, 8 students, 13 enrollments, 2 quizzes, 3 certificates)
npm run dev
```

No MySQL installed? Run one in Docker:

```bash
docker run -d --name aimms-mysql -p 3306:3306 -e MYSQL_ROOT_PASSWORD=root \
  -e MYSQL_DATABASE=aimms_lms -e MYSQL_USER=aimms -e MYSQL_PASSWORD=aimmspw mysql:8.4
```

(With MySQL 8 and no SSL, also set `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=1` in `.env.local`.)

Open http://localhost:3000 → **Continue as Student** or **Continue as Admin**.
Every **demo** account signs in with password `aimms123` (e.g. `ahmed.raza@gmail.com`, `admin@aimms.edu.pk`).
This password exists only in the demo data: the live database never gets it (see Deploying).
In development a **Preview as Student / Admin** switcher and a **Reset demo data** button (↺) sit in the top bar.

### Database commands

| Command | What it does |
|---|---|
| `npm run db:migrate` | Creates any missing tables from `db/schema.sql` and adds columns introduced later. Never deletes data. Re-run it after pulling changes. |
| `npm run db:seed` | **Deletes everything** and loads the demo data. Refuses if real (non-demo) users exist; add `-- --force` to override. |
| `npm run db:admin -- <email> <password> [name]` | Creates an admin account, or resets an existing account's password and makes it admin. |
| `npm run test:api` | Runs the API checks against a running dev server (`BASE_URL`, default `http://localhost:3000`). **Resets the database to the demo data**: never point it at the live site. |

## Pages

| Public | Student | Admin |
|---|---|---|
| `/login`, `/signup` | `/dashboard` | `/admin` |
| `/verify` (`?cert=AIMMS-2026-0001`) | `/courses`, `/courses/[slug]` | `/admin/courses` |
| | `/learn/[courseSlug]/[lessonId]` | `/admin/courses/[id]/builder` |
| | `/quiz/[quizId]` | `/admin/students` |
| | `/certificates`, `/certificates/[id]` (print → PDF) | `/admin/enrollments`, `/admin/certificates` |

## Deploying to Hostinger

Needs a plan that runs **Node.js apps** (check hPanel for "Node.js" / "Web apps"); plain PHP shared hosting can't run Next.js.

1. **Database.** hPanel → Databases → create a MySQL database and user. Open phpMyAdmin and import
   `db/schema.sql` (or run `npm run db:migrate` with the production DB_* values).
2. **First admin.** From a machine that can reach the database (Hostinger SSH, or your PC with Remote MySQL
   enabled for your IP): `npm run db:admin -- you@aimms.edu.pk 'a-strong-password' "Your Name"`.
   Don't run `db:seed` on the live database.
3. **Environment variables** (hPanel → Node.js app → environment): `DB_HOST`, `DB_PORT`, `DB_USER`,
   `DB_PASSWORD`, `DB_NAME`, `AUTH_SECRET` (32+ random characters; see `.env.example`), optionally `DB_POOL_SIZE`.
   For "Continue with Google" also `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `APP_URL`
   (e.g. `https://lms.aimms.edu.pk`); `.env.example` has the Google Cloud steps. Without them the button is hidden.
   Leave `NEXT_PUBLIC_DEMO` unset: in production it would let anyone sign in as admin and wipe the data.
4. **Build and start.** Build command `npm run build`, start command `npm start` (Node 20.9+).
   The build produces a self-contained server in `.next/standalone` and copies `public/` and the static assets
   into it; `npm start` runs `node .next/standalone/server.js` (it honours `PORT` and `HOSTNAME`).
5. Serve the site over **HTTPS**: in production the session cookie is `Secure` and browsers won't send it over HTTP.

## API

All under `/api`. Admin routes return 403 for students; student routes return 401 without a session.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/signup`, `POST /auth/logout`, `GET /auth/providers`, `GET /auth/google` → Google → `GET /auth/google/callback`, `GET /me`, `POST /me/password`, `POST /auth/demo` (dev/demo only) |
| Courses (admin) | `GET/POST /courses`, `GET/PATCH/DELETE /courses/{id}`, `POST /courses/{id}/modules` |
| Builder (admin) | `PATCH/DELETE /modules/{id}`, `POST /modules/{id}/move`, `POST /modules/{id}/lessons`, `PATCH/DELETE /lessons/{id}`, `POST /lessons/{id}/move` |
| Student | `GET /me/enrollments`, `/me/continue`, `/me/stats`, `/me/progress`, `/me/certificates`, `GET /courses/slug/{slug}`, `POST /me/lessons/{id}/complete`, `POST /me/courses/{id}/last-lesson` |
| Quizzes | `GET /quizzes` (admin), `GET /quizzes/{id}` (no answers), `POST /quizzes/{id}/attempts` (graded server-side) |
| Quiz builder (admin) | `GET/POST /admin/quizzes` (`?courseId=`), `GET/PATCH/DELETE /admin/quizzes/{id}` (GET includes the answer key) |
| Certificates | `GET /certificates` (admin), `GET /certificates/{id}` (owner or admin), `PATCH /certificates/{id}` (admin: revoke/restore), `GET /verify?number=&cnic=` (public) |
| Admin | `GET/POST /admin/students`, `PATCH/DELETE /admin/students/{id}`, `POST /admin/students/{id}/password`, `GET/POST /admin/enrollments`, `DELETE /admin/enrollments/{id}`, `GET /admin/stats` |
| Dev | `POST /dev/reset` (dev/demo only) |

Errors are `{ "error": "<code>" }` with a matching HTTP status (e.g. `409 slug_taken`, `409 email_taken`, `409 already_enrolled`,
`409 quiz_in_use`, `400 wrong_password`, `429 too_many_attempts`).

## Structure

```
app/
  (student)/  layout = AppShell role="student"
  (admin)/    layout = AppShell role="admin"
  login/  verify/
  api/        Route Handlers (one folder per endpoint)
components/
  ui/ (Button, Card, Badge, Field, Input, Select, Dialog, Skeleton, PageHeader)
  layout/Sidebar.tsx (AppShell: desktop sidebar + mobile bottom nav, role guard)
  admin/ (CourseForm, LessonForm, StudentForms)
  CourseCard, CourseThumb, ProgressBar, LessonRow, StatCard, DataTable, EmptyState, SearchInput, Logo
lib/
  types.ts        ← API contract shared by pages and server
  api.ts          ← browser-side: one fetch wrapper per endpoint
  hooks.ts        ← useQuery (refetches after any write), useCourseProgress
  auth-context.tsx, i18n.tsx (English UI strings), utils.ts
  server/         ← server-only: db pool, auth/session, validation, data access
db/
  schema.sql      ← tables (MySQL 8 / MariaDB 10.6+)
  seed-data.ts, seed.ts, config.ts
scripts/
  db.ts (migrate / seed / admin), postbuild.mjs
```

## Data rules worth knowing

- **Progress** is counted from completed lessons on every read, so it stays right when lessons are added or removed.
- **Certificates** are issued automatically when the last lesson is completed. Numbers are `AIMMS-YYYY-NNNN`,
  restart at 0001 each year and are never reused. A certificate keeps the student name, CNIC and course title as
  issued, so it still verifies after the course or student is deleted.
- **Quizzes**: students never receive the answer key until they submit; passing completes the quiz lesson.
  Quiz lessons can't be ticked off by hand.
- **Draft courses** are hidden from students, even enrolled ones.
- Students who aren't enrolled in a course see only its outline (no videos, handouts or quizzes).
- **Quizzes** are built per course in the course builder (Quizzes section), then attached to a quiz lesson.
  Editing a quiz replaces its questions; past attempts keep their score and students who passed stay passed.
  A quiz used by a lesson can't be deleted.
- **Removing an enrollment** keeps the student's lesson progress, so enrolling them again restores it.
  **Deleting a student** removes their enrollments, progress and attempts; their certificates stay valid
  (revoke them on the Certificates page if needed). Editing a student doesn't change certificates already issued.
- **Passwords.** Anyone can change their own password (key icon next to Sign out); admins can reset a
  student's password. Either way the user's other sessions are signed out. There is no emailed
  "forgot password" link: the login page tells students to ask the office, and an admin resets it.
- **Sign-in limits.** After 5 failed sign-ins for one email, or 30 from one IP address, within 15 minutes,
  sign-in is refused for the rest of that window (`429`). Note this lets someone who knows a student's email
  lock that student out for 15 minutes by guessing wrong on purpose.
- **Sign-up.** Students create their own account at `/signup` with email + password, or with Google
  (when configured). New accounts are students with no enrollments: the office still enrolls them.
  Sign-ups are limited to 10 per IP address per hour. Admins can still add students themselves.
- **Google sign-in** signs into the account already linked to that Google account, else the account with
  the same email (and links it), else creates a new student without a password. Google-only users can
  set a password later (key icon → Set a password). Emails typed at sign-up aren't verified (no mail is
  sent), so when a Google user's email matches a self sign-up, the sign-up's password is removed and its
  sessions ended: whoever chose it may not own that email.

## Notes
- Sample videos are public-domain Blender films; replace them with AIMMS's unlisted YouTube IDs in the course builder.
- Course thumbnails default to a branded pattern; paste an image URL in the course form to override.
- The logo is the AIMMS LMS wordmark from lms.aimms.edu.pk (`public/aimms-lms-logo.png`, 400×89), and the crest
  and browser icons are that site's favicon (`public/aimms-lms-crest.png`, `app/icon.png`, `app/apple-icon.png`,
  `app/favicon.ico`). Both are rendered by `components/Logo.tsx`; on dark backgrounds the wordmark sits on a white panel.
- Fonts (Plus Jakarta Sans, DM Serif Display, as on aimms.edu.pk) load from Google Fonts at runtime.
