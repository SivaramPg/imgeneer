// The domain's DNS record and certificate are created on deploy.
export default {
  worker: {
    name: "imgeneer-website",
    compatibilityDate: "2026-12-23",
    domains: ["imgeneer.sivaram.dev"],
    // Only the homepage and missing pages reach worker.js. Every other file is served for free, without it.
    assets: { notFoundHandling: "none", runWorkerFirst: ["/"] },
    env: { ASSETS: { type: "assets" } },
  },
};
