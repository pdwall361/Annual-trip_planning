import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHandler } from "./lib/core.js";
import { createMemory } from "./lib/memory.js";
const env = {
  SESSION_SECRET: "local-test-secret",
  JOIN_CODE: "draft-test",
  ADMIN_KEY: "admin-test",
  LOCAL_DEV: true,
};
const handler = createHandler(createMemory(), env);
createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) {
    let data = "";
    for await (const c of req) data += c;
    try {
      req.body = data ? JSON.parse(data) : {};
    } catch {
      req.body = {};
    }
    return handler(req, res);
  }
  try {
    const u = new URL(req.url, "http://localhost");
    const file = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
    if (!["index.html", "app.js", "styles.css"].includes(file))
      throw Error("not found");
    res.setHeader(
      "Content-Type",
      file.endsWith(".html")
        ? "text/html"
        : file.endsWith(".js")
          ? "application/javascript"
          : "text/css",
    );
    res.end(await readFile(new URL("./public/" + file, import.meta.url)));
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(process.env.PORT || 3000, () =>
  console.log(
    "Dev mode uses temporary memory. Join code draft-test; organizer key admin-test.",
  ),
);
