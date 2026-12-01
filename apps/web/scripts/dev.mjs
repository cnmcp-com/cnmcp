import { createServer } from "node:http";
import { Readable } from "node:stream";
import { spawnSync } from "node:child_process";
const build = spawnSync(process.execPath, ["scripts/build.mjs"], { stdio: "inherit" });
if (build.status) process.exit(build.status);
const { default: worker } = await import("../dist/worker.mjs");
const apiOrigin = process.env.CNMCP_LOCAL_API_URL || "http://127.0.0.1:8787";
const env = { COMMUNITY: { fetch(request) {
  const url = new URL(request.url);
  return fetch(apiOrigin + url.pathname + url.search, { method: request.method, headers: request.headers, body: request.body, duplex: "half", redirect: "manual" });
} } };
const port = Number(process.env.CNMCP_WEB_PORT || 3e3);
createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const request = new Request("http://localhost:" + port + incoming.url, { method, headers: incoming.headers, ...!["GET", "HEAD"].includes(method) ? { body: Readable.toWeb(incoming), duplex: "half" } : {} });
    const response = await worker.fetch(request, env);
    const headers = Object.fromEntries(response.headers);
    if (response.headers.getSetCookie().length) headers["set-cookie"] = response.headers.getSetCookie();
    outgoing.writeHead(response.status, headers);
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    outgoing.writeHead(503);
    outgoing.end("Community unavailable");
  }
}).listen(port, "127.0.0.1", () => console.log("CNMCP web: http://localhost:" + port));
