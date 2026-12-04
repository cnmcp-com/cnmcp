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
    const hasSession = (request.headers.get("cookie") || "").split(";").some((c) => c.trim().startsWith("__Host-cnmcp_session="));
    const page = { ...(await routeData(url, load)), hasSession }, html = renderToString(<App page={page} />);
    const privatePage = ["me", "notifications", "settings", "publish", "publish-resource", "search", "login"].includes(page.section);
    const text = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>' + escape(page.title) + ' \xB7 CNMCP</title><meta name="description" content="' + escape(page.description) + '"/><link rel="canonical" href="https://www.cnmcp.com' + escape(path) + '"/><meta name="robots" content="' + (privatePage ? "noindex,follow" : "index,follow") + '"/><link rel="icon" type="image/svg+xml" href="/cnmcp-icon.svg"/><link rel="stylesheet" href="' + assets.stylesheet + '"/></head><body><div id="root">' + html + '</div><script id="cnmcp-page" type="application/json">' + safeJson(page) + '<\/script><script src="' + assets.client + '" defer><\/script></body></html>';
    return new Response(request.method === "HEAD" ? null : text, { headers: { ...baseHeaders, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    const status = [400, 404].includes(e.status) ? e.status : 503;
    const titles = { 400: "筛选条件无效", 404: "页面不存在", 503: "社区暂时无法加载" };
    const descriptions = {
      400: "当前链接包含不支持的筛选或分页参数，请返回对应栏目重新选择。",
      404: "你访问的链接可能已变更或输入有误。可以直接搜索项目与方案，或从下方入口继续浏览。",
      503: "社区服务正在响应中，请稍后刷新重试，或返回首页继续浏览。"
    };
    const errorHtml = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="robots" content="noindex"/><title>' + titles[status] + ' \xB7 CNMCP</title><link rel="icon" type="image/svg+xml" href="/cnmcp-icon.svg"/><link rel="stylesheet" href="' + assets.stylesheet + '"/></head><body><header class="header"><div class="header-inner"><div class="header-left"><a class="brand" href="/"><img src="/cnmcp-icon.svg" width="30" height="30" alt=""/><strong>CNMCP</strong></a><form class="global-search" action="/search" role="search"><input name="q" aria-label="搜索方案、开源项目或教程" placeholder="搜索方案、开源项目或教程…" maxlength="150"/></form></div><nav class="top-nav" aria-label="主导航"><a href="/">首页</a><a href="/topics">方案讨论</a><a href="/resources">资源库</a><a href="/tutorials">教程</a><a href="/domains">节点导航</a></nav><div class="header-actions"><a class="header-login" href="/login">登录</a><a class="button primary publish-top" href="/publish"><span>发主题</span></a></div></div></header><div class="app-shell"><main class="workspace"><section class="error-state-card"><span class="error-code">' + status + '</span><h1>' + titles[status] + '</h1><p>' + descriptions[status] + '</p><form class="search-page-form" action="/search" role="search"><input name="q" aria-label="搜索关键词" placeholder="输入项目名称、MCP、RAG、工作流…" maxlength="150"/><button class="button primary">搜索</button></form><div class="error-actions"><a class="button primary" href="/">返回首页</a><a class="button" href="/resources">浏览资源库</a><a class="button" href="/domains">节点导航</a></div></section></main></div></body></html>';
    return new Response(request.method === "HEAD" ? null : errorHtml, { status, headers: { ...baseHeaders, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
} };
export {
  stdin_default as default
};
