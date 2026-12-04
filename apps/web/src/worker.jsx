import React from "react";
import { renderToString } from "react-dom/server.edge";
import App from "./app.jsx";
import { routeData } from "./routes.mjs";
import { upstreamHeaders, browserResponse, targetPath } from "../lib/gateway.mjs";
import { oauthNavigationResponse } from "../lib/login.mjs";
import { assets } from "./generated-assets.mjs";
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const baseHeaders = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY", "Permissions-Policy": "camera=(), microphone=(), geolocation=()" };
async function proxy(request, env) {
  const url = new URL(request.url), path = targetPath(url.pathname, request.method);
  if (!path) return new Response(null, { status: 404 });
  const size = path === "/v1/media/images" && request.method === "POST" ? 5 * 1024 * 1024 : 3e5;
  let body;
  if (!["GET", "HEAD"].includes(request.method)) {
    if (Number(request.headers.get("content-length")) > size) return new Response(null, { status: 413 });
    const reader = request.body?.getReader(), parts = [];
    let bytes = 0;
    if (reader) {
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        bytes += r.value.byteLength;
        if (bytes > size) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        parts.push(r.value);
      }
      body = await new Blob(parts).arrayBuffer();
    }
  }
  try {
    const upstream = await env.COMMUNITY.fetch(new Request("https://community.internal" + path + url.search, { method: request.method, headers: upstreamHeaders(request.headers), body, redirect: "manual" }));
    const response = browserResponse(upstream);
    if (/^\/v1\/media\/images\//.test(path) && [200,304].includes(response.status)) response.headers.set("Cache-Control", upstream.headers.get("cache-control") || "no-store");
    return oauthNavigationResponse(request, response);
  } catch {
    return Response.json({ error: { code: "BACKEND_UNAVAILABLE", message: "\u793E\u533A\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" } }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
var stdin_default = { async fetch(request, env) {
  const url = new URL(request.url), path = url.pathname;
  if (path.startsWith("/api/") || path.startsWith("/auth/") || path === "/health") return proxy(request, env);
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const asset = assets[path];
  if (asset) return new Response(request.method === "HEAD" ? null : asset.body, { headers: { ...baseHeaders, "Content-Type": asset.type, "Cache-Control": path.startsWith("/assets/") ? "public,max-age=31536000,immutable" : "public,max-age=3600" } });
  if (path.startsWith("/assets/")) return new Response(null, { status: 404 });
  if (path === "/robots.txt") return new Response("User-agent: *\nAllow: /\nDisallow: /me\nDisallow: /notifications\nDisallow: /publish\nDisallow: /publish-resource\nDisallow: /settings\nDisallow: /api/\nDisallow: /auth/\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const load = async (path2) => {
    const r = await env.COMMUNITY.fetch(new Request("https://community.internal" + path2));
    if (!r.ok) throw Object.assign(new Error("\u793E\u533A\u670D\u52A1\u8FD4\u56DE " + r.status), { status: r.status });
    return r.json();
  };
  try {
    const page = await routeData(url, load), html = renderToString(<App page={page} />);
    const privatePage = ["me", "notifications", "settings", "publish", "publish-resource", "search", "login"].includes(page.section);
    const text = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>' + escape(page.title) + ' \xB7 CNMCP</title><meta name="description" content="' + escape(page.description) + '"/><link rel="canonical" href="https://www.cnmcp.com' + escape(path) + '"/><meta name="robots" content="' + (privatePage ? "noindex,follow" : "index,follow") + '"/><link rel="icon" type="image/svg+xml" href="/cnmcp-icon.svg"/><link rel="stylesheet" href="' + assets.stylesheet + '"/></head><body><div id="root">' + html + '</div><script id="cnmcp-page" type="application/json">' + safeJson(page) + '<\/script><script src="' + assets.client + '" defer><\/script></body></html>';
    return new Response(request.method === "HEAD" ? null : text, { headers: { ...baseHeaders, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    const status = [400, 404].includes(e.status) ? e.status : 503;
    return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>CNMCP</title><main style="max-width:640px;margin:15vh auto;font-family:sans-serif;padding:24px"><h1>' + { 400: "\u7B5B\u9009\u6761\u4EF6\u65E0\u6548", 404: "\u9875\u9762\u4E0D\u5B58\u5728", 503: "\u793E\u533A\u6682\u65F6\u65E0\u6CD5\u52A0\u8F7D" }[status] + '</h1><p>\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u8FD4\u56DE\u9996\u9875\u7EE7\u7EED\u6D4F\u89C8\u3002</p><a href="/">\u8FD4\u56DE\u9996\u9875</a></main></html>', { status, headers: { ...baseHeaders, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
} };
export {
  stdin_default as default
};
