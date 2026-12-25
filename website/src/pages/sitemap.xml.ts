import { execFileSync } from "node:child_process";
import type { APIRoute } from "astro";
import { DOCS } from "../nav.ts";

// Each page with the files its content comes from, so lastmod is the day that content last changed.
const pages: [path: string, ...sources: string[]][] = [
  ["/", "src/pages/index.astro", "../src/models.ts"],
  ["/about/", "src/pages/about.astro"],
  ...DOCS.map(({ slug }): [string, ...string[]] => [`/docs/${slug}/`, ...(slug === "models" ? ["src/models-page.ts", "../src/models.ts"] : [`src/content/docs/${slug}.md`])]),
];
const changed = (sources: string[]) => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cs", "--", ...sources], { encoding: "utf8" }).trim();
  } catch {
    return ""; // Not a git checkout. lastmod is optional.
  }
};

export const GET: APIRoute = ({ site }) => {
  const urls = pages.map(([path, ...sources]) => {
    const date = changed(sources);
    return `  <url><loc>${new URL(path, site)}</loc>${date && `<lastmod>${date}</lastmod>`}</url>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8" } });
};
