// After `next build` with output: "standalone": copy the files the standalone
// server doesn't include by default, so `npm start` serves images, fonts and CSS.
import { cpSync, existsSync, rmSync } from "node:fs";

const out = ".next/standalone";
if (!existsSync(out)) {
  console.error("postbuild: .next/standalone not found (is output: 'standalone' set in next.config.ts?)");
  process.exit(1);
}
cpSync("public", `${out}/public`, { recursive: true });
cpSync(".next/static", `${out}/.next/static`, { recursive: true });
// Never ship local env files with the build; set variables in the hosting panel instead.
for (const f of [".env", ".env.production"]) rmSync(`${out}/${f}`, { force: true });
console.log("postbuild: copied public/ and .next/static into .next/standalone");
