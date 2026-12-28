import { createHandler } from "../lib/core.js";
import { createPostgres } from "../lib/postgres.js";
let handler;
export default async function (req, res) {
  if (!process.env.DATABASE_URL) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(
      JSON.stringify({
        error: "Connect Neon Postgres to this Vercel project and redeploy.",
      }),
    );
  }
  handler ??= createHandler(
    createPostgres(process.env.DATABASE_URL),
    process.env,
  );
  return handler(req, res);
}
