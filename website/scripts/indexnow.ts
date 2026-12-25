// Tells IndexNow (Bing, Yandex, Naver and others, but not Google) which pages changed. Runs after each deploy.
import { readFileSync } from "node:fs";

/** Proves we own the domain. Public by design: the same value is served from public/<key>.txt. */
export const KEY = "c1efb85645259a500de8733f54783413";
const DAYS = 7;

/** The pages in a sitemap that changed in the last few days. IndexNow asks sites not to resend unchanged ones. */
export function recentPages(sitemap: string, now = Date.now()) {
  return [...sitemap.matchAll(/<loc>(.+?)<\/loc><lastmod>(.+?)<\/lastmod>/g)]
    .filter(([, , date]) => now - Date.parse(date!) < DAYS * 86_400_000)
    .map(([, url]) => url!);
}

async function send() {
  const urlList = recentPages(readFileSync(`${import.meta.dirname}/../dist/sitemap.xml`, "utf8"));
  if (!urlList.length) return console.log(`IndexNow: no page changed in the last ${DAYS} days.`);
  const { origin, host } = new URL(urlList[0]!);
  const keyLocation = `${origin}/${KEY}.txt`;
  // A new deployment takes a few seconds to reach everywhere.
  for (let tries = 0; ; tries++) {
    const res = await fetch(keyLocation, { signal: AbortSignal.timeout(10_000) });
    if (res.ok && (await res.text()).trim() === KEY) break;
    if (tries === 5) throw new Error(`${keyLocation} isn't live`);
    await new Promise((done) => setTimeout(done, 3000));
  }
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: KEY, keyLocation, urlList }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  console.log(`IndexNow: sent ${urlList.length} pages (HTTP ${res.status}).\n${urlList.join("\n")}`);
}

// The site is already live by now, so a failure here is only a warning.
if (process.argv[1] === import.meta.filename) await send().catch((error) => console.warn(`IndexNow: not sent. ${error.message}`));
