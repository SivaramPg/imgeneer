// Runs for the homepage and for paths with no file. Everything else is served as a static file without it.
const docs = "https://imgeneer.sivaram.dev";
const notFound = `# Page not found

There is nothing at this address. The link may be old or mistyped. Try one of these:

- [llms.txt](${docs}/llms.txt): what imgeneer is, when to use it, and every docs page as Markdown
- [Get started](${docs}/docs/start.md)
- [Sitemap](${docs}/sitemap.xml)
`;

/** True when the client names text/markdown and doesn't rank HTML above it. Browsers never name it. */
export function wantsMarkdown(accept) {
  const quality = {};
  for (const part of (accept ?? "").toLowerCase().split(",")) {
    const [type, ...params] = part.split(";").map((s) => s.trim());
    const q = params.find((p) => p.startsWith("q="));
    quality[type] = q ? Number(q.slice(2)) || 0 : 1;
  }
  const markdown = quality["text/markdown"] ?? 0;
  return markdown > 0 && markdown >= (quality["text/html"] ?? 0);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const markdown = wantsMarkdown(request.headers.get("accept"));
    if (markdown && url.pathname === "/") url.pathname = "/index.md";
    let response = await env.ASSETS.fetch(new Request(url, request));
    if (response.status === 404) {
      // Cloudflare can serve 404.html by itself, but then it never asks this script.
      const page = await env.ASSETS.fetch(new URL("/404", url));
      response = new Response(markdown ? notFound : page.body, { status: 404, headers: page.headers });
      if (markdown) response.headers.set("content-type", "text/markdown; charset=utf-8");
      for (const name of ["content-length", "etag"]) response.headers.delete(name);
    } else {
      response = new Response(response.body, response);
    }
    // Tells caches that this address has two versions.
    response.headers.append("vary", "Accept");
    return response;
  },
};
