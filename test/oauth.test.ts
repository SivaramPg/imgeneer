import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { authUrl, createPkce, listenForCode } from "../src/oauth.ts";

test("the login URL carries a matching S256 challenge and never the verifier", () => {
  const { verifier, challenge } = createPkce();
  assert.equal(createHash("sha256").update(verifier).digest("base64url"), challenge);
  const url = new URL(authUrl(challenge, { url: "http://127.0.0.1:1/callback", state: "s" }));
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("callback_url"), "http://127.0.0.1:1/callback");
  assert(!url.href.includes(verifier));
  assert(!authUrl(challenge).includes("callback_url"));
});

test("the callback ignores a wrong state and accepts the right one", async () => {
  const listener = await listenForCode("good");
  try {
    assert.equal((await fetch(`${listener.url}?code=evil&state=bad`)).status, 400);
    assert.equal((await fetch(`${listener.url}?code=abc&state=good`)).status, 200);
    assert.equal(await listener.code, "abc");
  } finally {
    listener.close();
  }
});

test("login fails on a missing code or a timeout", async () => {
  const denied = await listenForCode("s");
  await fetch(`${denied.url}?state=s`);
  await assert.rejects(denied.code, /did not return/);
  denied.close();
  const slow = await listenForCode("s", 10);
  await assert.rejects(slow.code, /timed out/);
  slow.close();
});
