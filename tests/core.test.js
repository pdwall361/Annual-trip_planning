import test from "node:test";
import assert from "node:assert/strict";
import {
  createHandler,
  normalize,
  hashPassword,
  checkPassword,
} from "../lib/core.js";
import { createMemory } from "../lib/memory.js";
const env = {
  SESSION_SECRET: "test-secret",
  JOIN_CODE: "invite-test",
  ADMIN_KEY: "admin-test",
  LOCAL_DEV: true,
};
function harness() {
  const handler = createHandler(createMemory(), env);
  return async (op, body, cookie = "") => {
    let result,
      headers = {};
    const req = {
      method: body === undefined ? "GET" : "POST",
      url: "/api/planner?op=" + op,
      body: body || {},
      headers: { cookie, host: "localhost" },
    };
    const res = {
      statusCode: 0,
      setHeader(k, v) {
        headers[k] = v;
      },
      end(x) {
        result = JSON.parse(x);
      },
    };
    await handler(req, res);
    return {
      status: res.statusCode,
      data: result,
      cookie: headers["Set-Cookie"]?.split(";")[0],
    };
  };
}
test("password hashing and input normalization", () => {
  let h = hashPassword("password-one");
  assert.ok(checkPassword("password-one", h));
  assert.ok(!checkPassword("wrong", h));
  let x = normalize({
    trips: {
      family: {
        adults: 20,
        kids: -3,
        ideas: ["obx", "hocking", "deep-creek", "cacapon", "invalid"],
        dates: { "aug22-26": "yes", fake: "yes" },
      },
    },
  });
  assert.equal(x.trips.family.adults, 6);
  assert.equal(x.trips.family.kids, 0);
  assert.equal(x.trips.family.ideas.length, 3);
  assert.ok(!("fake" in x.trips.family.dates));
});
test("two friend logins, independent responses, organizer results", async () => {
  const call = harness();
  assert.equal((await call("results")).status, 401);
  const reg = await call("register", {
    username: "alex",
    name: "Alex",
    password: "password-1",
    invite: "invite-test",
  });
  const reg2 = await call("register", {
    username: "jamie",
    name: "Jamie",
    password: "password-2",
    invite: "invite-test",
  });
  assert.equal(reg.status, 201);
  assert.equal(reg2.status, 201);
  assert.equal(
    (
      await call("register", {
        username: "alex",
        name: "Duplicate",
        password: "password-1",
        invite: "invite-test",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await call("register", {
        username: "third",
        name: "Third",
        password: "password-1",
        invite: "incorrect",
      })
    ).status,
    403,
  );
  assert.equal((await call("results", undefined, reg.cookie)).status, 403);
  let a = await call(
    "save",
    {
      city: "DC",
      trips: {
        guys: {
          interest: "yes",
          dates: { "aug20-23": "yes" },
          ideas: ["shenandoah"],
        },
        family: {
          interest: "yes",
          adults: 2,
          kids: 3,
          ideas: ["obx"],
          dates: { "aug22-26": "yes" },
        },
      },
    },
    reg.cookie,
  );
  assert.equal(a.status, 200);
  await call(
    "save",
    {
      city: "Chicago",
      trips: {
        parents: {
          interest: "maybe",
          dates: { "aug20-23": "maybe" },
          ideas: ["charlottesville"],
        },
      },
    },
    reg2.cookie,
  );
  let me = await call("me", undefined, reg.cookie);
  assert.equal(me.data.response.city, "DC");
  assert.equal(me.data.response.trips.family.kids, 3);
  let b = await call("me", undefined, reg2.cookie);
  assert.equal(b.data.response.city, "Chicago");
  let org = await call("admin-login", { key: "admin-test" });
  assert.equal(org.status, 200);
  let result = await call("results", undefined, org.cookie);
  assert.equal(result.data.rows.length, 2);
  assert.equal(result.data.rows[0].body.trips.guys.interest, "yes");
  assert.equal((await call("save", {}, org.cookie)).status, 403);
  let back = await call("login", { username: "alex", password: "password-1" });
  assert.equal(back.status, 200);
  assert.equal(back.data.response.city, "DC");
  assert.equal(
    (await call("login", { username: "alex", password: "wrong" })).status,
    401,
  );
  await call(
    "save",
    { city: "Detroit", trips: { family: { interest: "maybe", kids: 1 } } },
    back.cookie,
  );
  assert.equal(
    (await call("me", undefined, back.cookie)).data.response.city,
    "Detroit",
  );
});
import { clean8, upgrade, summarize } from "../lib/model.js";
test("all eight paths retain only selected trips and hide private data", () => {
  for (let m = 0; m < 8; m++) {
    const b = { city: "Detroit", notes: "private text", airport: "DTW" };
    for (let i = 0; i < 3; i++) {
      b["interest" + i] = m & (1 << i) ? "Maybe" : "Probably out";
      b["drive" + i] = "5–7 h";
      b["extra" + i] = "+2 hours";
    }
    const d = clean8(b),
      r = summarize([{ name: "tester", body: d }]);
    for (let i = 0; i < 3; i++)
      assert.equal(!!d["drive" + i], !!(m & (1 << i)));
    assert.equal(r.map.length, m ? 1 : 0);
    assert.doesNotMatch(JSON.stringify(r), /private text|DTW/);
  }
});
test("V8 user isolation, private results, previous answers and one editable vote", async () => {
  const req = harness();
  const join = async (name) =>
    (
      await req("register", {
        name,
        username: name,
        password: "abcdefghijk",
        invite: "invite-test",
      })
    ).cookie;
  const a = await join("ann"),
    b = await join("ben"),
    admin = (await req("admin-login", { key: env.ADMIN_KEY })).cookie;
  for (const op of ["group", "results", "poll"])
    assert.equal((await req(op)).status, 401);
  let q = {
    version: 8,
    interest0: "Maybe",
    interest1: "Probably out",
    interest2: "Definitely",
    notes: "privatenote",
    city: "Detroit",
    drive2: "5–7 h",
    extra2: "+2 hours",
  };
  await req(
    "survey",
    {
      answers: [[["Trip selections", "Family Trip"]], [], [], []],
      map: { city: "Detroit", point: [42, -83], hours: ["", "", 6] },
    },
    a,
  );
  assert.equal(
    upgrade((await req("me", undefined, a)).data.response).interest2,
    "Maybe",
  );
  assert.equal((await req("survey", q, a)).status, 200);
  await req("survey", { ...q, notes: "edited" }, a);
  let x = (await req("me", undefined, a)).data.response;
  assert.equal(x.notes, "edited");
  assert(x.previous.answers);
  assert.equal((await req("me", undefined, b)).data.response, null);
  const stats = (await req("group", undefined, b)).data;
  assert.equal(stats.responses, 1);
  assert.deepEqual(stats.map[0].ranges[2], [7, 9]);
  assert.doesNotMatch(JSON.stringify(stats), /edited|privatenote/);
  assert.equal((await req("results", undefined, b)).status, 403);
  const choices = ["A", "B"];
  assert.equal((await req("publish", { choices }, a)).status, 403);
  assert.equal((await req("publish", { choices }, admin)).status, 200);
  const id = (await req("poll", undefined, a)).data.id;
  for (const choice of [0, 1])
    assert.equal((await req("vote", { id, choice }, a)).status, 200);
  assert.deepEqual((await req("poll", undefined, b)).data.counts, [0, 1]);
  assert.equal((await req("vote", { id: "stale", choice: 0 }, b)).status, 409);
});
