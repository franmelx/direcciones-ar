import * as http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";
import { createHandler } from "./http";
// Secrets may come from a file (Docker/Swarm secret) instead of the environment.
const secret = (name: string) => {
  const file = process.env[`${name}_FILE`];
  if (file) return fs.readFileSync(file, "utf8").trim() || undefined;
  return process.env[name]?.trim() || undefined;
};
const handler = createHandler({
  googleKey: secret("GOOGLE_MAPS_API_KEY"),
  googleDailyLimit: process.env.GOOGLE_DAILY_LIMIT
    ? Number(process.env.GOOGLE_DAILY_LIMIT)
    : undefined,
  peliasUrl: process.env.PELIAS_URL || undefined,
  peliasKey: process.env.PELIAS_API_KEY || undefined,
  maptilerKey: process.env.MAPTILER_API_KEY || undefined,
  geoapifyKey: process.env.GEOAPIFY_API_KEY || undefined,
  georefUrl: process.env.GEOREF_URL || undefined,
  usigUrl:
    process.env.USIG_URL === "disabled"
      ? false
      : process.env.USIG_URL || undefined,
  photonUrl: process.env.PHOTON_URL,
  // Behind a single trusted caller (e.g. a storefront backend) raise the
  // per-IP limit; public deployments keep the conservative default.
  requestsPerMinute: process.env.REQUESTS_PER_MINUTE
    ? Number(process.env.REQUESTS_PER_MINUTE)
    : undefined,
  allowedOrigins: (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .filter(Boolean),
});
const assets: Record<string, [string, string]> = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/demo.js": ["demo.js", "text/javascript; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
};
const server = http.createServer((req, res) => {
  const asset = assets[new URL(req.url || "/", "http://localhost").pathname];
  if (asset && req.method === "GET") {
    res.setHeader("Content-Type", asset[1]);
    fs.createReadStream(
      path.join(
        __dirname,
        asset[0] === "demo.js" ? "demo" : "../demo",
        asset[0],
      ),
    ).pipe(res);
    return;
  }
  handler(req, res);
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(
  Number(process.env.PORT || 3030),
  process.env.HOST || "127.0.0.1",
  () => console.log("Direcciones AR listo"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => server.close());
