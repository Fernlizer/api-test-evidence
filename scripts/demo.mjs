import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const path = (name) => fileURLToPath(new URL(name, import.meta.url));
const output = process.argv[2] || "demo.html";
let polls = 0;
const server = createServer(async (req, res) => {
  const send = (status, obj) =>
    res
      .writeHead(status, { "Content-Type": "application/json" })
      .end(JSON.stringify(obj));
  if (req.url === "/exports" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    if (body.includes("csv")) return send(422, { error: { code: "FORMAT" } });
    return send(202, {
      id: "demo-1",
      state: "queued",
      owner: "private-demo-user",
    });
  }
  if (req.url === "/exports/demo-1") {
    if (!polls++) return send(200, { id: "demo-1", state: "running" });
    return send(200, {
      id: "demo-1",
      state: "ready",
      url: process.env.API_ORIGIN + "/sample?key=demo-private",
    });
  }
  if (req.url === "/sample?key=demo-private" && !req.headers.authorization) {
    return res
      .writeHead(200, { "Content-Type": "application/pdf" })
      .end("%PDF-1.4\n% signature fixture only\n%%EOF");
  }
  send(404, { error: { code: "MISSING" } });
});
server.listen(0, "127.0.0.1", async () => {
  try {
    process.env.API_ORIGIN = "http://127.0.0.1:" + server.address().port;
    delete process.env.API_TOKEN;
    process.argv = [
      process.execPath,
      path("run.mjs"),
      path("../examples/demo.json"),
      output,
    ];
    await import("./run.mjs");
    const html = readFileSync(output, "utf8");
    assert(
      !html.includes("demo-private") && !html.includes("private-demo-user"),
    );
    assert.equal(polls, 2);
    assert(html.includes('"magicMatches":true'));
  } finally {
    server.close();
  }
});
