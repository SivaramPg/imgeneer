import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, beforeEach, test } from "node:test";

// `CLI=dist/cli.mjs npm test` runs the same suite against the built file.
const CLI = resolve(process.env.CLI ?? "src/cli.ts");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const KEY = "sk-or-v1-0123456789abcdef0123";

type Reply = { status: number; body: unknown; headers?: Record<string, string> };
const ok = (count = 1, bytes = PNG): Reply => ({
  status: 200, headers: { "x-generation-id": "gen-1" },
  body: { created: 1, data: Array.from({ length: count }, () => ({ b64_json: bytes.toString("base64") })), usage: { cost: 0.04 } },
});
const failure = (status: number, message: string, metadata?: object): Reply => ({ status, body: { error: { code: status, message, metadata } } });

let server: Server;
let dir: string;
let replies: Reply[] = [];
let requests: { path?: string; auth?: string; body: any }[] = [];

before(async () => {
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk)).on("end", () => {
      requests.push({ path: req.url, auth: req.headers.authorization, body: raw ? JSON.parse(raw) : undefined });
      const reply = replies.shift() ?? ok();
      res.writeHead(reply.status, { "content-type": "application/json", ...reply.headers }).end(JSON.stringify(reply.body));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
});
after(() => server.close());
beforeEach((t) => {
  dir = mkdtempSync(join(tmpdir(), "imgeneer-"));
  replies = [];
  requests = [];
  const mine = dir;
  (t as { after?: (fn: () => void) => void }).after?.(() => rmSync(mine, { recursive: true, force: true }));
});

function cli(args: string[], { stdin = "", key = KEY }: { stdin?: string; key?: string } = {}) {
  return new Promise<{ code: number | null; out: string; err: string }>((done) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd: dir,
      env: {
        PATH: process.env.PATH, HOME: dir, IMGENEER_CONFIG_DIR: join(dir, "cfg"), OPENROUTER_API_KEY: key,
        IMGENEER_TEST_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      },
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (c) => (out += c));
    child.stderr.on("data", (c) => (err += c));
    child.on("close", (code) => done({ code, out, err }));
    child.stdin.end(stdin);
  });
}

test("stdout is only the path, and the request is complete", async () => {
  const r = await cli(["gen", "a fox", "-o", "art/fox.png", "-r", "16:9", "-s", "2k", "--background", "transparent", "--complexity", "low"]);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out.trim(), join("art", "fox.png"));
  assert.deepEqual(readFileSync(join(dir, "art/fox.png")), PNG);
  assert.equal(requests[0]!.auth, `Bearer ${KEY}`);
  assert.deepEqual(requests[0]!.body, {
    model: "openai/gpt-image-2.6-flare", prompt: "a fox", size: "2048x1152", quality: "medium",
    output_format: "png", background: "transparent", provider: { options: { openai: { complexity: "low" } } },
  });
});

test("shell characters in a stdin prompt arrive unchanged", async () => {
  const prompt = "a \"sign\" saying $5 `off` !now \\n 'yes' 狐";
  await cli(["gen", "-"], { stdin: prompt });
  assert.equal(requests[0]!.body.prompt, prompt);
});

test("JSON input is strict, and flags override it", async () => {
  const input = JSON.stringify({ prompt: "x", model: "nano", size: "4k", ratio: "8:1" });
  const r = await cli(["gen", "--input", "-", "-s", "2k", "--json"], { stdin: input });
  const result = JSON.parse(r.out);
  assert.equal(r.out.trim().split("\n").length, 1, "piped JSON stays on one line");
  assert.deepEqual([result.model, result.cost, result.id, result.files.length], ["nano", 0.04, "gen-1", 1]);
  assert.deepEqual(requests[0]!.body, { model: "google/gemini-nano-banana-3", prompt: "x", resolution: "2K", aspect_ratio: "8:1" });
  const bad = await cli(["gen", "--input", "-"], { stdin: '{"prompt":"x","sise":"2k"}' });
  assert.equal(bad.code, 2);
  assert.match(bad.err, /sise/);
  assert.equal(requests.length, 1);
});

test("mistakes cost nothing", async () => {
  writeFileSync(join(dir, "taken.png"), "keep");
  writeFileSync(join(dir, "notes.txt"), "text");
  for (const args of [
    ["gen"], ["gen", "a", "fox"], ["gen", "x", "--qualty", "high"], ["gen", "x", "-n", "two"], ["gen", "x", "-o", "taken.png"],
    ["gen", "x", "--ref", "missing.png"], ["gen", "x", "--ref", "notes.txt"], ["generate", "x"],
  ]) {
    const r = await cli(args);
    assert.equal(r.code, 2, `${args.join(" ")}: ${r.err}`);
    assert.equal(r.out, "");
  }
  assert.equal(requests.length, 0);
  assert.equal(readFileSync(join(dir, "taken.png"), "utf8"), "keep");
  assert.equal((await cli(["gen", "x", "-o", "taken.png", "--force"])).code, 0);
  assert.deepEqual(readFileSync(join(dir, "taken.png")), PNG);
});

test("dry run sends nothing, writes nothing and needs no key", async () => {
  writeFileSync(join(dir, "ref.png"), PNG);
  const r = await cli(["gen", "x", "--ref", "ref.png", "-o", "new/a.png", "--dry-run"], { key: "" });
  assert.equal(r.code, 0, r.err);
  assert.match(JSON.parse(r.out).request.input_references[0].image_url.url, /^data:image\/png;base64/);
  assert.equal(requests.length, 0);
  assert(!existsSync(join(dir, "new")));
});

test("several images are numbered", async () => {
  replies = [ok(3)];
  const r = await cli(["gen", "x", "-n", "3", "-o", "m.png"]);
  assert.deepEqual(r.out.trim().split("\n"), ["m-1.png", "m-2.png", "m-3.png"]);
  assert.equal(requests[0]!.body.n, 3);
});

test("the extension follows the real bytes without overwriting", async () => {
  replies = [ok(1, Buffer.from([0xff, 0xd8, 0xff, 0xe0]))];
  writeFileSync(join(dir, "a.jpg"), "keep");
  const r = await cli(["gen", "x", "-m", "nano", "-o", "a.png", "--force"]);
  assert.match(r.out, /^a-[0-9a-f]{6}\.jpg\n$/);
  assert.equal(readFileSync(join(dir, "a.jpg"), "utf8"), "keep");
});

test("API errors map to exit codes", async () => {
  const cases: [Reply, number][] = [
    [failure(401, "User not found"), 3],
    [failure(402, "Insufficient credits"), 4],
    [failure(403, "Key limit exceeded", { limit_source: "openrouter_key_limit" }), 4],
    [failure(403, "Flagged", { reasons: ["violence"], flagged_input: "x" }), 5],
    [failure(400, "Rejected by the safety system"), 5],
    [failure(502, "Provider down \u001b[31m"), 1],
    [{ status: 200, body: { data: [] } }, 1],
  ];
  for (const [reply, code] of cases) {
    replies = [reply];
    const r = await cli(["gen", "x", "--json"]);
    assert.equal(r.code, code, r.err);
    assert(JSON.parse(r.err).error.message);
    assert(!r.err.includes("\u001b"));
    assert(!r.err.includes(KEY));
  }
  assert.equal(requests.length, cases.length, "none of these may be retried");
});

test("only rate limits are retried", async () => {
  replies = [{ ...failure(429, "Slow down"), headers: { "retry-after": "1" } }, ok()];
  assert.equal((await cli(["gen", "x"])).code, 0);
  assert.equal(requests.length, 2);
});

test("without a key it exits instead of prompting", async () => {
  const r = await cli(["gen", "x"], { key: "" });
  assert.equal(r.code, 3);
  assert.match(r.err, /imgeneer auth login/);
  assert.equal((await cli(["auth", "login"], { key: "" })).code, 3);
});

test("keys: checked, stored privately, deleted", async () => {
  replies = [failure(401, "bad key"), { status: 200, body: { data: { label: "k", limit_remaining: 12.5 } } }];
  assert.equal((await cli(["auth", "login", "--key", "-"], { key: "", stdin: "nope" })).code, 3);
  assert.equal(requests.length, 0);
  assert.equal((await cli(["auth", "login", "--key", "-"], { key: "", stdin: KEY })).code, 3);
  assert.equal((await cli(["auth", "login", "--key", "-"], { key: "", stdin: `${KEY}\n` })).code, 0);
  const file = join(dir, "cfg/auth.json");
  if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal((await cli(["gen", "x"], { key: "" })).code, 0);
  await cli(["auth", "logout"], { key: "" });
  assert(!existsSync(file));
  assert.equal((await cli(["auth", "login", "--key", KEY])).code, 2);
});

test("config is validated and applied", async () => {
  assert.equal((await cli(["config", "set", "model", "sunburst"])).code, 0);
  assert.equal((await cli(["config", "set", "dir", "out"])).code, 0);
  assert.equal((await cli(["config", "set", "size", "9k"])).code, 2);
  assert.equal((await cli(["config", "set", "colour", "red"])).code, 2);
  const r = await cli(["gen", "a red fox"]);
  assert.match(r.out, /^out[/\\]a-red-fox-[0-9a-f]{6}\.png\n$/);
  assert.equal(requests[0]!.body.model, "openai/gpt-image-2.6-sunburst");
  mkdirSync(join(dir, "cfg"), { recursive: true });
  writeFileSync(join(dir, "cfg/config.json"), "{ broken");
  const broken = await cli(["gen", "x"]);
  assert.equal(broken.code, 2);
  assert.match(broken.err, /not valid JSON/);
});
