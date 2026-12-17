import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { createHash } from "node:crypto";

const [file, output = "evidence.html"] = process.argv.slice(2);
if (!file || !output.endsWith(".html"))
  throw Error("Usage: node scripts/run.mjs suite.json evidence.html");
if (existsSync(output)) throw Error("Choose a new output file before running requests");
const suite = JSON.parse(readFileSync(file, "utf8"));
const origin = new URL(process.env.API_ORIGIN || suite.origin);
const token = process.env.API_TOKEN || "";
if (
  origin.username ||
  origin.password ||
  origin.href !== origin.origin + "/" ||
  !(
    origin.protocol === "https:" ||
    (origin.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(origin.hostname))
  )
)
  throw Error("Use an HTTPS origin or local demo server");
if (suite.auth && !token) throw Error("Set API_TOKEN");
const hidden = "[hidden]";
const privateKeys = new Set((suite.hide || []).map((k) => k.toLowerCase()));
function clean(value) {
  return JSON.parse(
    JSON.stringify(value, (key, v) => {
      if (
        /token|secret|password|cookie|authorization|api[-_]?key|signature|email|phone/i.test(
          key,
        ) ||
        privateKeys.has(key.toLowerCase())
      )
        return hidden;
      if (typeof v !== "string") return v;
      if (token) v = v.replaceAll(token, hidden);
      return v
        .replace(/Bearer\s+[^\s"]+|eyJ[\w-]+\.[\w-]+\.[\w-]+/gi, hidden)
        .replace(/(https?:\/\/[^\s?#"]+)[?#][^\s"]*/gi, "$1?[hidden]");
    }),
  );
}
const get = (obj, path) => path.split(".").reduce((x, k) => x?.[k], obj);
const results = [];
async function run(test, result) {
  if (test.blocked) {
    result.reason = test.blocked;
    return;
  }
  if (!test.steps?.length) throw Error();
  const vars = new Map();
  const expand = (s) =>
    s.replace(/{{([a-zA-Z0-9_]+)}}/g, (_, key) => {
      if (!vars.has(key)) throw Error();
      return vars.get(key);
    });
  for (const step of test.steps) {
    const method = step.method || "GET";
    const url = new URL(expand(step.path), origin);
    const external = url.origin !== origin.origin;
    if (
      url.username ||
      url.password ||
      (external &&
        !(
          step.file &&
          method === "GET" &&
          url.protocol === "https:" &&
          suite.downloadOrigins?.includes(url.origin)
        ))
    )
      throw Error();
    const headers = step.file ? {} : { ...suite.headers };
    const auth = !step.file && (step.auth ?? suite.auth);
    if (auth && !token) throw Error();
    if (auth) headers.Authorization = "Bearer " + token;
    const body =
      step.body === undefined
        ? undefined
        : JSON.parse(JSON.stringify(step.body), (_, v) =>
            typeof v === "string" ? expand(v) : v,
          );
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const expected = {
      status: step.status,
      fields: step.fields || {},
      file: step.file,
    };
    if (!Number.isInteger(step.status) || (step.poll && method !== "GET"))
      throw Error();
    const max = step.poll ? Math.min(60, step.poll.attempts ?? 10) : 1;
    if (!Number.isInteger(max) || max < 1) throw Error();
    for (let i = 1; i <= max; i++) {
      const start = Date.now();
      const row = {
        name: step.name,
        time: new Date(start).toISOString(),
        method,
        url: url.href,
        headers: step.file ? {} : suite.headers,
        auth,
        body,
        expected,
      };
      result.rows.push(row);
      const response = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(body),
        redirect: "manual",
        signal: AbortSignal.timeout(30000),
      });
      row.status = response.status;
      const bytes = Buffer.from(await response.arrayBuffer());
      row.ms = Date.now() - start;
      if (step.file) {
        const magic = { pdf: "255044462d", xlsx: "504b0304" }[step.file];
        if (!magic) throw Error();
        row.response = {
          bytes: bytes.length,
          type: response.headers.get("content-type"),
          magicMatches:
            bytes.subarray(0, magic.length / 2).toString("hex") === magic,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        };
      } else {
        const text = bytes.toString();
        try {
          row.response = JSON.parse(text);
        } catch {
          row.response = text;
        }
      }
      const errors = [];
      if (row.status !== step.status)
        errors.push("HTTP " + row.status + " ≠ " + step.status);
      if (step.file && !row.response.magicMatches)
        errors.push("File signature");
      for (const [path, value] of Object.entries(expected.fields)) {
        const wanted = typeof value === "string" ? expand(value) : value;
        if (get(row.response, path) !== wanted) errors.push(path);
      }
      if (
        step.poll &&
        row.status === step.status &&
        step.poll.pending.includes(get(row.response, step.poll.field))
      ) {
        if (i < max) {
          row.note = "Waiting";
          await sleep(Math.max(250, step.poll.ms ?? 2000));
          continue;
        }
        errors.push("Polling limit");
      }
      if (errors.length) {
        result.verdict = "FAIL";
        result.reason = row.note = errors.join(", ");
        return;
      }
      for (const [name, path] of Object.entries(step.save || {})) {
        const v = get(row.response, path);
        if (!["number", "string"].includes(typeof v) || v === "") {
          result.verdict = "FAIL";
          result.reason = "Missing " + path;
          return;
        }
        vars.set(name, String(v));
      }
      break;
    }
  }
  result.verdict = "PASS";
}
for (const test of suite.cases) {
  const result = { id: test.id, name: test.name, verdict: "BLOCKED", rows: [] };
  results.push(result);
  try {
    await run(test, result);
  } catch {
    result.reason =
      "Check configuration, connection, timeout or missing variables";
  }
  console.log(results.length, result.verdict);
}
const html = readFileSync(
  new URL("../assets/report.html", import.meta.url),
  "utf8",
);
const payload = JSON.stringify(
  clean({ title: suite.title, results }),
).replaceAll("<", "\\u003c");
writeFileSync(
  output,
  html.replace("/*DATA*/", () => payload),
  { mode: 0o600, flag: "wx" },
);
if (results.some((x) => x.verdict === "FAIL")) process.exitCode = 1;
else if (results.some((x) => x.verdict === "BLOCKED")) process.exitCode = 2;
