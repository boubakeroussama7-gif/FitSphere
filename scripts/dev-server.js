// Local API server: runs the same handler Vercel runs, on http://localhost:8080.
// `vite` proxies /api/* to it during development (see vite.config.js).
import http from "node:http";
import { loadEnv } from "./load-env.js";

loadEnv();
const { default: handler } = await import("../api/index.js");

const port = Number(process.env.PORT || 8080);
http
  .createServer((req, res) => {
    handler(req, res).catch((err) => {
      console.error(err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end('{"error":"INTERNAL_SERVER_ERROR","message":"Unexpected error"}');
      }
    });
  })
  .listen(port, () => {
    console.log(`FitSphere API listening on http://localhost:${port}/api`);
  });
