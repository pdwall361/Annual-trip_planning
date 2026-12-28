import { clean8, summarize } from "./model.js";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHmac,
} from "node:crypto";
const keys = ["guys", "parents", "family"];
export const DATE_KEYS = {
  guys: ["aug13-16", "aug20-23", "aug27-30", "sep10-13", "sep17-20", "other"],
  parents: [
    "aug13-16",
    "aug20-23",
    "aug27-30",
    "sep10-13",
    "sep17-20",
    "other",
  ],
  family: [
    "aug15-19",
    "aug20-27",
    "aug21-28",
    "aug22-26",
    "aug22-29",
    "aug28-sep4",
    "aug29-sep2",
    "other",
  ],
};
export const IDEAS = {
  guys: [
    "shenandoah",
    "new-river",
    "smokies",
    "hocking",
    "pinehurst",
    "fishing",
  ],
  parents: [
    "charlottesville",
    "st-michaels",
    "asheville",
    "mackinac",
    "finger-lakes",
    "chicago",
  ],
  family: [
    "obx",
    "montfair",
    "pine-haven",
    "mariners",
    "cacapon",
    "hocking",
    "traverse",
    "mackinac",
    "deep-creek",
    "poconos",
  ],
};
const clean = (x, n = 200) =>
  typeof x === "string" ? x.trim().slice(0, n) : "";
function eq(a, b) {
  const x = Buffer.from(String(a ?? "")),
    y = Buffer.from(String(b ?? ""));
  return x.length === y.length && timingSafeEqual(x, y);
}
export function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function checkPassword(password, digest) {
  if (!digest || typeof password !== "string" || password.length > 200)
    return false;
  const [salt, hash] = digest.split(":");
  return (
    !!salt && !!hash && eq(scryptSync(password, salt, 64).toString("hex"), hash)
  );
}
export function normalize(body) {
  let o = {
    city: clean(body?.city, 80),
    tripPriority: keys.includes(body?.tripPriority)
      ? body.tripPriority
      : "flexible",
    trips: {},
  };
  for (const k of keys) {
    let t = body?.trips?.[k] ?? {};
    let interest = ["yes", "maybe", "no"].includes(t.interest)
      ? t.interest
      : "unanswered";
    let dates = {};
    for (const d of DATE_KEYS[k])
      dates[d] = ["yes", "maybe", "no"].includes(t.dates?.[d])
        ? t.dates[d]
        : "unanswered";
    let ideas = [
      ...new Set(
        Array.isArray(t.ideas)
          ? t.ideas.filter((x) => IDEAS[k].includes(x))
          : [],
      ),
    ].slice(0, 3);
    let adults =
      k === "guys"
        ? 1
        : k === "parents"
          ? 2
          : Math.max(1, Math.min(6, Math.trunc(Number(t.adults) || 2)));
    let kids =
      k === "family"
        ? Math.max(0, Math.min(10, Math.trunc(Number(t.kids) || 0)))
        : 0;
    o.trips[k] = {
      interest,
      dates,
      ideas,
      adults,
      kids,
      budget: clean(t.budget, 40),
      duration: clean(t.duration, 40),
      distance: clean(t.distance, 40),
      lodging: clean(t.lodging, 80),
      notes: clean(t.notes, 1000),
    };
  }
  return o;
}
const usernameOf = (x) => clean(x, 40).toLowerCase();
const cookieName = "draft_session";
function signature(p, secret) {
  return createHmac("sha256", secret).update(p).digest("base64url");
}
function signSession(user, secret) {
  const p = Buffer.from(
    JSON.stringify({
      sub: user.username,
      role: user.role || "friend",
      exp: Math.floor(Date.now() / 1000) + 86400 * 30,
    }),
  ).toString("base64url");
  return p + "." + signature(p, secret);
}
function readSession(req, secret) {
  try {
    const v = (req.headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1);
    if (!v) return null;
    const [p, s] = v.split(".");
    if (!p || !s || !eq(signature(p, secret), s)) return null;
    const data = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    return data.exp > Math.floor(Date.now() / 1000) ? data : null;
  } catch {
    return null;
  }
}
function cookie(token, local, maxAge = 2592000) {
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${local ? "" : "; Secure"}`;
}
function reply(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}
export function createHandler(store, env) {
  return async (req, res) => {
    let method = req.method;
    let op = new URL(req.url, "http://localhost").searchParams.get("op");
    if (!env.SESSION_SECRET || !env.JOIN_CODE || !env.ADMIN_KEY)
      return reply(res, 503, {
        error:
          "Planner setup incomplete. Set the environment variables on Vercel.",
      });
    if (method !== "GET" && method !== "POST")
      return reply(res, 405, { error: "Method not allowed" });
    try {
      let b =
        typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      if (method === "POST" && req.headers.origin) {
        let origin = new URL(req.headers.origin);
        if (origin.host !== req.headers.host)
          return reply(res, 403, { error: "Origin not allowed" });
      }
      if (op === "logout" && method === "POST") {
        res.setHeader("Set-Cookie", cookie("", env.LOCAL_DEV, 0));
        return reply(res, 200, { ok: true });
      }
      if (op === "register" && method === "POST") {
        let username = usernameOf(b.username),
          name = clean(b.name, 60),
          password = b.password;
        if (!eq(b.invite, env.JOIN_CODE))
          return reply(res, 403, { error: "Incorrect invite code" });
        if (
          !/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username) ||
          !name ||
          typeof password !== "string" ||
          password.length < 8 ||
          password.length > 200
        )
          return reply(res, 400, {
            error:
              "Use a name, a 3–40 character username and password of 8+ characters.",
          });
        let u = {
          username,
          name,
          password_hash: hashPassword(password),
          role: "friend",
        };
        if (!(await store.register(u)))
          return reply(res, 409, {
            error: "That username already exists. Sign in or choose another.",
          });
        res.setHeader(
          "Set-Cookie",
          cookie(signSession(u, env.SESSION_SECRET), env.LOCAL_DEV),
        );
        return reply(res, 201, {
          user: { username, name, role: "friend" },
          response: null,
        });
      }
      if (op === "login" && method === "POST") {
        let username = usernameOf(b.username);
        let u = await store.getUser(username);
        if (!u || !checkPassword(b.password, u.password_hash))
          return reply(res, 401, { error: "Incorrect username or password" });
        res.setHeader(
          "Set-Cookie",
          cookie(signSession(u, env.SESSION_SECRET), env.LOCAL_DEV),
        );
        return reply(res, 200, {
          user: { username: u.username, name: u.name, role: u.role },
          response: await store.getResponse(username),
        });
      }
      if (op === "admin-login" && method === "POST") {
        if (!eq(b.key, env.ADMIN_KEY))
          return reply(res, 401, { error: "Incorrect organizer key" });
        res.setHeader(
          "Set-Cookie",
          cookie(
            signSession(
              { username: "__organizer__", role: "admin" },
              env.SESSION_SECRET,
            ),
            env.LOCAL_DEV,
          ),
        );
        return reply(res, 200, {
          user: { username: "__organizer__", name: "Organizer", role: "admin" },
        });
      }
      const session = readSession(req, env.SESSION_SECRET);
      if (!session) return reply(res, 401, { error: "Please sign in" });
      if (op === "me" && method === "GET") {
        if (session.role === "admin")
          return reply(res, 200, {
            user: { username: session.sub, name: "Organizer", role: "admin" },
          });
        let u = await store.getUser(session.sub);
        if (!u) return reply(res, 401, { error: "Account unavailable" });
        return reply(res, 200, {
          user: { username: u.username, name: u.name, role: "friend" },
          response: await store.getResponse(u.username),
        });
      }
      if (
        op === "poll" &&
        method === "GET" &&
        ["friend", "admin"].includes(session.role)
      ) {
        const poll = await store.poll();
        if (!poll) return reply(res, 200, { choices: [] });
        const votes = await store.votes(poll.id);
        return reply(res, 200, {
          ...poll,
          counts: poll.choices.map(
            (_, i) => votes.filter((v) => v.choice === i).length,
          ),
          mine: votes.find((v) => v.username === session.sub)?.choice ?? null,
        });
      }
      if (op === "publish" && method === "POST" && session.role === "admin") {
        const choices = b.choices;
        if (
          !Array.isArray(choices) ||
          choices.length < 2 ||
          choices.length > 5 ||
          !choices.every(
            (c) => typeof c === "string" && c.trim() && c.length <= 200,
          ) ||
          new Set(choices).size !== choices.length
        )
          return reply(res, 400, {
            error:
              "Enter two to five different options, up to 200 characters each.",
          });
        await store.publish(randomBytes(16).toString("hex"), choices);
        return reply(res, 200, { ok: true });
      }
      if (op === "vote" && method === "POST" && session.role === "friend") {
        const poll = await store.poll();
        if (
          !poll ||
          b.id !== poll.id ||
          !Number.isInteger(b.choice) ||
          !poll.choices[b.choice]
        )
          return reply(res, 409, {
            error: "Refresh Trip Ideas to see current options.",
          });
        await store.vote(poll.id, session.sub, b.choice);
        return reply(res, 200, { ok: true });
      }
      if (op === "group" && method === "GET" && session.role === "friend") {
        const rows = await store.listResponses();
        return reply(res, 200, summarize(rows));
      }
      if (op === "survey" && method === "POST" && session.role === "friend") {
        if (b.version === 8) {
          if (JSON.stringify(b).length > 30000)
            return reply(res, 400, { error: "Response too long" });
          const data = clean8(b);
          if ([0, 1, 2].some((i) => !data["interest" + i]))
            return reply(res, 400, {
              error: "Please answer all three interest questions.",
            });
          const old = await store.getResponse(session.sub);
          if (old) data.previous = old.version === 8 ? old.previous : old;
          await store.saveResponse(session.sub, data);
          return reply(res, 200, { ok: true });
        }
        if ((await store.getResponse(session.sub))?.version === 8)
          return reply(res, 409, {
            error: "Reload your planner to edit your V8 answers.",
          });
        const { answers, map } = b;
        if (
          !Array.isArray(answers) ||
          answers.length !== 4 ||
          JSON.stringify(b).length > 50000 ||
          !answers.every(
            (a) =>
              Array.isArray(a) &&
              a.every(
                (pair) =>
                  Array.isArray(pair) &&
                  pair.length === 2 &&
                  pair.every((x) => typeof x === "string"),
              ),
          ) ||
          typeof map?.city !== "string" ||
          !map.city.trim() ||
          map.city.length > 80 ||
          !Array.isArray(map.point) ||
          map.point.length !== 2 ||
          !map.point.every(Number.isFinite) ||
          map.point[0] < 24 ||
          map.point[0] > 50 ||
          map.point[1] < -125 ||
          map.point[1] > -66 ||
          !Array.isArray(map.hours) ||
          map.hours.length !== 3 ||
          !map.hours.every(
            (v) => v === "" || (Number.isFinite(v) && v >= 0 && v <= 48),
          )
        )
          return reply(res, 400, {
            error: "Check your city, hours and response length.",
          });
        await store.saveResponse(session.sub, {
          answers,
          map: { city: map.city, point: map.point, hours: map.hours },
        });
        return reply(res, 200, { ok: true });
      }
      if (op === "save" && method === "POST" && session.role === "friend") {
        if ((await store.getResponse(session.sub))?.version === 8)
          return reply(res, 409, {
            error: "Reload your planner to edit your V8 answers.",
          });
        let data = normalize(b);
        await store.saveResponse(session.sub, data);
        return reply(res, 200, { ok: true, response: data });
      }
      if (op === "results" && method === "GET" && session.role === "admin")
        return reply(res, 200, { rows: await store.listResponses() });
      if (op === "remove" && method === "POST" && session.role === "admin") {
        await store.deleteResponse(usernameOf(b.username));
        return reply(res, 200, { ok: true });
      }
      return reply(res, 403, { error: "Not authorized" });
    } catch (err) {
      return reply(res, 500, {
        error: "Could not save or load data. Retry or check deployment setup.",
      });
    }
  };
}
