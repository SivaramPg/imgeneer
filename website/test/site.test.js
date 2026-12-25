// Runs against the built site in dist, so `npm test` builds first.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { KEY, recentPages } from "../scripts/indexnow.ts";
import worker, { wantsMarkdown } from "../worker.js";

const read = (path) => readFileSync(`dist/${path}`, "utf8");
const fileFor = (path) => (path.endsWith("/") ? `${path}index.html` : path).slice(1);

// Stands in for Cloudflare's static files, which answer a missing path with an empty 404.
const ASSETS = {
  async fetch(input) {
    const { pathname } = new URL(input.url ?? input);
    const file = pathname === "/404" ? "404.html" : fileFor(pathname);
    if (!existsSync(`dist/${file}`)) return new Response(null, { status: 404 });
    return new Response(read(file), { headers: { "content-type": file.endsWith(".md") ? "text/markdown; charset=utf-8" : "text/html", etag: '"x"' } });
  },
};
const get = (path, accept) => worker.fetch(new Request(`https://imgeneer.sivaram.dev${path}`, { headers: accept ? { accept } : {} }), { ASSETS });

test("only clients that ask for Markdown get it", () => {
  const chrome = "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";
  for (const accept of [null, "*/*", "text/html", chrome, "text/markdown;q=0", "text/html, text/markdown;q=0.5"]) assert.equal(wantsMarkdown(accept), false, String(accept));
  for (const accept of ["text/markdown", "text/markdown, text/html", "TEXT/MARKDOWN; q=0.9, */*;q=0.1"]) assert.equal(wantsMarkdown(accept), true, accept);
});

test("the homepage comes as Markdown or HTML", async () => {
  for (const [accept, type, start] of [["text/markdown", /^text\/markdown/, "# imgeneer"], ["text/html", /^text\/html/, "<!DOCTYPE html>"], [undefined, /^text\/html/, "<!DOCTYPE html>"]]) {
    const res = await get("/", accept);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), type);
    assert.equal(res.headers.get("vary"), "Accept");
    assert((await res.text()).startsWith(start));
  }
});

test("a missing page is a 404 in both formats", async () => {
  const markdown = await get("/nope", "text/markdown");
  assert.equal(markdown.status, 404);
  assert.match(markdown.headers.get("content-type"), /^text\/markdown/);
  assert.equal(markdown.headers.get("etag"), null);
  assert.match(await markdown.text(), /llms\.txt/);
  const html = await get("/nope", "text/html");
  assert.equal(html.status, 404);
  assert.match(html.headers.get("content-type"), /^text\/html/);
  assert.match(await html.text(), /There's no page here/);
});

test("the sitemap lists every page once", () => {
  const paths = [...read("sitemap.xml").matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
  assert.equal(new Set(paths).size, paths.length);
  assert.deepEqual(paths.toSorted(), ["/", "/about/", "/docs/agents/", "/docs/models/", "/docs/settings/", "/docs/start/"]);
  for (const path of paths) assert(existsSync(`dist/${fileFor(path)}`), path);
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/imgeneer\.sivaram\.dev\/sitemap\.xml$/m);
});

test("the homepage describes the tool as JSON-LD", () => {
  const data = JSON.parse(read("index.html").match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
  assert.equal(data["@type"], "SoftwareApplication");
  assert.equal(data.url, "https://imgeneer.sivaram.dev/");
  for (const field of ["name", "description", "offers", "sameAs", "author"]) assert(data[field], field);
});

test("agents are told when to use it, and every link to this site works", () => {
  for (const file of ["llms.txt", "index.md"]) {
    const text = read(file);
    assert.match(text, /^## When to use imgeneer$/m);
    for (const [, path] of text.matchAll(/https:\/\/imgeneer\.sivaram\.dev(\/[^)\s]*)/g)) assert(existsSync(`dist/${fileFor(path)}`), path);
  }
});

test("IndexNow gets its key and only pages that changed lately", () => {
  assert.equal(read(`${KEY}.txt`), KEY);
  const entry = (path, date) => `<url><loc>https://x.test${path}</loc>${date && `<lastmod>${date}</lastmod>`}</url>`;
  const sitemap = [entry("/new", "2026-12-24"), entry("/old", "2026-12-01"), entry("/undated", "")].join("\n");
  assert.deepEqual(recentPages(sitemap, Date.parse("2026-12-25")), ["https://x.test/new"]);
});

test("every page loads the production analytics once, and About names it", () => {
  for (const file of ["index.html", "404.html", "about/index.html", "docs/start/index.html", "docs/models/index.html"]) {
    const html = read(file);
    assert.equal(html.split("/scripts/gojo.js").length, 2, file);
    assert(!html.includes("sukuna.js"), file);
  }
  assert.match(read("about/index.html"), /Varam Analytics/);
  assert.match(read("about/index.html"), /Cloudflare Web Analytics/);
});
