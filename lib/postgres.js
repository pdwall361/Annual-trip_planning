import { neon } from "@neondatabase/serverless";
export function createPostgres(url) {
  if (!url) throw new Error("Missing DATABASE_URL");
  const sql = neon(url);
  let setup;
  const ready = () =>
    (setup ??= (async () => {
      await sql`CREATE TABLE IF NOT EXISTS draft_users (username TEXT PRIMARY KEY, name TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'friend')`;
      await sql`CREATE TABLE IF NOT EXISTS draft_responses (username TEXT PRIMARY KEY REFERENCES draft_users(username) ON DELETE CASCADE, body JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
      await sql`CREATE TABLE IF NOT EXISTS draft_poll (slot INT PRIMARY KEY, id TEXT NOT NULL, choices JSONB NOT NULL)`;
      await sql`CREATE TABLE IF NOT EXISTS draft_votes (id TEXT, username TEXT REFERENCES draft_users(username) ON DELETE CASCADE, choice INT NOT NULL, PRIMARY KEY(id,username))`;
    })().catch((e) => {
      setup = undefined;
      throw e;
    }));
  return {
    async poll() {
      await ready();
      return (await sql`SELECT id, choices FROM draft_poll WHERE slot=1`)[0];
    },
    async publish(id, choices) {
      await ready();
      await sql`INSERT INTO draft_poll(slot,id,choices) VALUES(1,${id},${JSON.stringify(choices)}::jsonb) ON CONFLICT(slot) DO UPDATE SET id=excluded.id,choices=excluded.choices`;
    },
    async votes(id) {
      await ready();
      return await sql`SELECT username,choice FROM draft_votes WHERE id=${id}`;
    },
    async vote(id, user, choice) {
      await ready();
      await sql`INSERT INTO draft_votes(id,username,choice) VALUES(${id},${user},${choice}) ON CONFLICT(id,username) DO UPDATE SET choice=excluded.choice`;
    },
    async register(u) {
      await ready();
      let a =
        await sql`INSERT INTO draft_users(username,name,password_hash,role) VALUES(${u.username},${u.name},${u.password_hash},${u.role}) ON CONFLICT DO NOTHING RETURNING username`;
      return a.length === 1;
    },
    async getUser(name) {
      await ready();
      return (
        (
          await sql`SELECT username,name,password_hash,role FROM draft_users WHERE username=${name}`
        )[0] ?? null
      );
    },
    async getResponse(name) {
      await ready();
      return (
        (await sql`SELECT body FROM draft_responses WHERE username=${name}`)[0]
          ?.body ?? null
      );
    },
    async saveResponse(name, data) {
      await ready();
      await sql`INSERT INTO draft_responses(username,body) VALUES(${name},${JSON.stringify(data)}::jsonb) ON CONFLICT(username) DO UPDATE SET body=EXCLUDED.body,updated_at=now()`;
    },
    async listResponses() {
      await ready();
      return await sql`SELECT u.username,u.name,r.body,r.updated_at FROM draft_users u LEFT JOIN draft_responses r USING(username) WHERE u.role='friend' ORDER BY u.name`;
    },
    async deleteResponse(name) {
      await ready();
      await sql`DELETE FROM draft_responses WHERE username=${name}`;
    },
  };
}
