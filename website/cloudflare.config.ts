// Read by `cf deploy`. The domain's DNS record and certificate are created on deploy.
export default {
  worker: {
    name: "imgeneer-website",
    compatibilityDate: "2026-12-23",
    domains: ["imgeneer.sivaram.dev"],
    assets: { notFoundHandling: "404-page" },
  },
};
