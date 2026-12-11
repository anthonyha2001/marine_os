// Vercel build (Vercel runs "vercel-build" instead of "build" when it exists).
//
// On a production deploy the pending database migrations are applied first, then the app is built.
// Every migration on this branch is additive (new columns and tables only), so the site that is live
// keeps working while they apply. If a migration fails, this script exits with an error: the deploy
// stops and the site that is live stays as it was. Preview deploys never touch the database.
import { spawnSync } from "node:child_process";

const run = (cmd, args, env = process.env) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32", env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.env.VERCEL_ENV === "production") {
  const env = { ...process.env };
  if (!env.DATABASE_URL) {
    console.error("vercel-build: DATABASE_URL is not set; cannot apply migrations.");
    process.exit(1);
  }
  if (!env.DIRECT_URL) {
    // Migrations need a direct (session) connection. Supabase's transaction pooler (port 6543)
    // has a session pooler on port 5432 at the same address.
    const u = new URL(env.DATABASE_URL);
    if (u.port === "6543") u.port = "5432";
    u.searchParams.delete("pgbouncer");
    env.DIRECT_URL = u.toString();
    console.log("vercel-build: DIRECT_URL not set; using the session connection of DATABASE_URL for migrations.");
  }
  console.log("vercel-build: applying database migrations");
  run("npx", ["prisma", "migrate", "deploy"], env);
}

run("npx", ["next", "build"]);
