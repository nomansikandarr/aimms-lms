import { createStudent, listStudents } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";

// GET /api/admin/students -> StudentRow[]
export const GET = route(async () => {
  await requireAdmin();
  return listStudents();
});

// POST /api/admin/students  { name, email, phone, cnic?, city?, password } -> User
export const POST = route(async (req) => {
  await requireAdmin();
  return createStudent(await body(req));
});
