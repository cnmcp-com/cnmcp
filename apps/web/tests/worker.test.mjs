import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/worker.mjs";
import { routeData } from "../src/routes.mjs";
const taxonomy = { domains: [{ id: "agents", name: "\u667A\u80FD\u4F53\u4E0E\u81EA\u52A8\u5316", description: "\u5DE5\u5177\u8C03\u7528" }], nodes: [{ id: "mcp", name: "MCP \u5DE5\u5177\u4E0E\u63A5\u5165", description: "MCP \u63A5\u5165\u65B9\u6CD5" }], tags: [], domain_nodes: [{ domain_id: "agents", node_id: "mcp" }], domain_tags: [] };
const env = { COMMUNITY: { async fetch(request) {
  const u = new URL(request.url);
  const body = u.pathname === "/v1/taxonomy" ? taxonomy : u.pathname === "/v1/site-pages" ? { pages: [] } : u.pathname === "/v1/topics" ? { items: [], nextCursor: null } : u.pathname === "/v1/resources" ? { items: [], nextPage: null } : u.pathname === "/v1/search" ? { topics: [], resources: [] } : null;
  if (body) return Response.json(body);
  return Response.json({ error: { message: "\u4E0D\u5B58\u5728" } }, { status: 404 });
} } };
test("tutorial nodes open resources first while discussion and regular-node defaults remain accessible", async () => {
  const node = { id: 'agents-tutorials', name: '智能体与自动化教程' };
  const calls = [];
  const load = async path => {
    calls.push(path);
    if (path === '/v1/taxonomy') return { ...taxonomy, nodes: [...taxonomy.nodes, node], domain_nodes: [...taxonomy.domain_nodes, { domain_id: 'agents', node_id: node.id }] };
    return path === '/v1/site-pages' ? { pages: [] } : { items: [] };
  };
  const initial = await routeData(new URL('https://www.cnmcp.com/node/agents-tutorials'), load);
  assert.equal(initial.params.view, 'resources');
  assert.ok(calls.some(path => path.startsWith('/v1/resources?') && new URL(path, 'https://test').searchParams.get('limit') === '18'));
  assert.equal((await routeData(new URL('https://www.cnmcp.com/node/agents-tutorials?view=topics'), load)).params.view, 'topics');
  assert.equal((await routeData(new URL('https://www.cnmcp.com/node/mcp'), load)).params.view, undefined);
});
test("SSR delivers real route content and content-hashed browser assets", async () => {
  for (const path of ["/", "/domains", "/domain/agents", "/node/mcp", "/node/mcp?view=resources", "/topics", "/resources", "/search?q=MCP", "/publish", "/publish-resource", "/me", "/settings", "/guide", "/login"]) {
    const r = await worker.fetch(new Request("https://www.cnmcp.com" + path), env);
    assert.equal(r.status, 200, path);
    const html = await r.text();
    assert.match(html, /id="cnmcp-page"/);
    assert.ok(!html.includes("\u539F\u578B\u9884\u89C8"));
    const assets = [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
    assert.equal(assets.length, 2);
    for (const asset of assets) {
      const a = await worker.fetch(new Request("https://www.cnmcp.com" + asset), env);
      assert.equal(a.status, 200);
      assert.match(a.headers.get("cache-control"), /immutable/);
    }
  }
});
test("invalid routes and missing hashed assets have proper HTTP statuses", async () => {
  for (const path of ["/missing", "/node/absent", "/assets/missing.js", "/resource/extra/segment"]) assert.equal((await worker.fetch(new Request("https://www.cnmcp.com" + path), env)).status, 404, path);
});
test("SSR serialization escapes injected HTML and applies privacy metadata", async () => {
  const r = await worker.fetch(new Request("https://www.cnmcp.com/search?q=%3C%2Fscript%3E%3Cscript%3Ealert(1)"), env);
  const html = await r.text();
  assert.ok(!html.includes("<\/script><script>alert(1)"));
  assert.match(html, /noindex,follow/);
  assert.equal(r.headers.get("cache-control"), "no-store");
});
test("API proxy keeps upstream authorization boundaries and rejects oversized bodies", async () => {
  const r = await worker.fetch(new Request("https://www.cnmcp.com/api/v1/topics", { method: "POST", headers: { "content-length": "300001" }, body: "x" }), env);
  assert.equal(r.status, 413);
  assert.equal((await worker.fetch(new Request("https://www.cnmcp.com/assets/no.js", { method: "POST" }), env)).status, 405);
});
