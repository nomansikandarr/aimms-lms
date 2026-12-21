# AIMMS LMS — Frontend

Learning management system frontend for **Abaseen Institute of Medical & Modern Sciences, Islamabad**.
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · lucide-react · sonner. English only.
Branding (crest, palette, fonts) follows aimms.edu.pk.

> Frontend only. All data comes from `lib/mock-data.ts` through `lib/api.ts`, persisted in the browser's
> localStorage so the demo feels real. Use **Reset demo data** (↺ in the top bar, dev mode) to start fresh.

## Run it

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 → **Continue as Student** or **Continue as Admin**.
Any seeded account also signs in with password `aimms123` (e.g. `ahmed.raza@gmail.com`, `admin@aimms.edu.pk`).

In dev mode a **Preview as Student / Admin** switcher sits in the top bar. To show it in a production
build too, set `NEXT_PUBLIC_DEMO=1`.

## Pages

| Public | Student | Admin |
|---|---|---|
| `/login` | `/dashboard` | `/admin` |
| `/verify` (`?cert=AIMMS-2026-0001`) | `/courses`, `/courses/[slug]` | `/admin/courses` |
| | `/learn/[courseSlug]/[lessonId]` | `/admin/courses/[id]/builder` |
| | `/quiz/[quizId]` | `/admin/students` |
| | `/certificates`, `/certificates/[id]` (print → PDF) | `/admin/enrollments`, `/admin/certificates` |

## Structure

```
app/
  (student)/  layout = AppShell role="student"
  (admin)/    layout = AppShell role="admin"
  login/  verify/
components/
  ui/ (Button, Card, Badge, Field, Input, Select, Dialog, Skeleton, PageHeader)
  layout/Sidebar.tsx (AppShell: desktop sidebar + mobile bottom nav, role guard)
  admin/ (CourseForm, LessonForm, StudentForms)
  CourseCard, CourseThumb, ProgressBar, LessonRow, StatCard, DataTable, EmptyState, SearchInput, Logo
lib/
  types.ts        ← API contract (mirror these in FastAPI Pydantic models)
  mock-data.ts    ← 6 courses, 8 students, 13 enrollments, 2 quizzes, 3 certificates
  api.ts          ← every data call; each function notes its future REST endpoint
  hooks.ts        ← useQuery (refetches live when data changes), useCourseProgress
  auth-context.tsx, i18n.tsx (English UI strings), utils.ts
```

## How "live" progress works

`api.ts` keeps a store and notifies subscribers on every write. `useQuery` re-runs on each change, so marking a
lesson complete (or passing a quiz) instantly updates the player sidebar, course page, dashboard and admin
tables. Completing every lesson in a course auto-issues a certificate (`AIMMS-YYYY-NNNN`).

## Moving to the FastAPI backend

Replace function bodies in `lib/api.ts` one at a time with `fetch()` calls to the endpoint in each comment.
Keep the signatures. Then:
- `auth-context.tsx`: store the JWT from `POST /auth/login`, load the user from `GET /me`.
- `hooks.ts`: drop `subscribe` (or switch to TanStack Query and invalidate after mutations).
- `GET /quizzes/{id}` must **not** return `correctIndex`; grade server-side in `POST /quizzes/{id}/attempts`.

## Notes
- Sample videos are public-domain Blender films; replace them with AIMMS's unlisted YouTube IDs in the course builder.
- Course thumbnails default to a branded pattern; paste an image URL in the course form to override.
- The crest is the official AIMMS crest (`public/aimms-crest.webp`, 88×88), rendered by `components/Logo.tsx`.
- Fonts (Plus Jakarta Sans, DM Serif Display, as on aimms.edu.pk) load from Google Fonts at runtime.
