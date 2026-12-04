import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/worker.mjs";
import { routeData } from "../src/routes.mjs";
const taxonomy = { domains: [{ id: "agents", name: "\u667A\u80FD\u4F53\u4E0E\u81EA\u52A8\u5316", discussion_enabled: 1, discussion_order: 20, discussion_label: "\u81EA\u52A8\u5316\u65B9\u6848", description: "\u5DE5\u5177\u8C03\u7528" }], nodes: [{ id: "mcp", name: "MCP \u5DE5\u5177\u4E0E\u63A5\u5165", scope: "both", discussion_label: "MCP \u4E0E\u8F6F\u4EF6\u8FDE\u63A5", description: "MCP \u63A5\u5165\u65B9\u6CD5" }], tags: [], domain_nodes: [{ domain_id: "agents", node_id: "mcp" }], domain_tags: [], discussion_domains: ["agents"], counts: { topics: 1, listed_resources: 2, tutorials: 1 } };
const env = { COMMUNITY: { async fetch(request) {
  const u = new URL(request.url);
  const body = u.pathname === "/v1/taxonomy" ? taxonomy
    : u.pathname === "/v1/site-pages" ? { pages: [] }
    : u.pathname === "/v1/feed" ? { items: [], nextPage: null }
    : u.pathname === "/v1/sidebar" ? { todayHot: [], waitingCount: 0 }
    : u.pathname === "/v1/topics" ? { items: [], nextCursor: null }
    : u.pathname === "/v1/resources" ? { items: [{ id: "res-1", name: "Claude Code", repo_full_name: "anthropics/claude-code", primary_provider: "github", summary: "终端 AI 编程代理", kind: "tool", node_id: "mcp", node_ids: ["mcp"], tags: [], language: "TypeScript", code_license: "MIT", forks_count: 1400, stars: 12500, star_delta_7d: 320, discussion_reference_count: 3, comment_count: 2 }], nextPage: null }
    : u.pathname === "/v1/resources/res-1" ? { id: "res-1", name: "Claude Code", repo_full_name: "anthropics/claude-code", primary_provider: "github", summary: "终端 AI 编程代理", kind: "tool", domain_id: "agents", node_id: "mcp", node_ids: ["mcp"], tags: [], language: "TypeScript", code_license: "MIT", forks_count: 1400, stars: 12500, star_delta_7d: 320, stars_source_url: "https://github.com/anthropics/claude-code", stars_observed_at: 1796000000, discussion_reference_count: 3, comment_count: 2, bookmark_count: 15, published_at: 1790000000, updated_at: 1796000000, sources: [{ provider: "github", canonical_url: "https://github.com/anthropics/claude-code", is_primary: 1, stars: 12500, metadata: {} }], star_history: [{ observed_at: 1795400000, stars: 12180 }, { observed_at: 1796000000, stars: 12500 }], comments: [] }
    : u.pathname === "/v1/tutorials" ? { items: [{ id: "tut-1", name: "Claude 教程", repo_full_name: "example/claude-tutorial", primary_provider: "github", summary: "入门指南", kind: "library", node_id: "agents-tutorials", node_ids: ["agents-tutorials"], tags: [{ domain_id: "agents", tag_id: "t1", name: "实战教程" }], language: "Python", stars: 1200 }], nextPage: null }
    : u.pathname === "/v1/users/linyuan" ? { id: "u1", handle: "linyuan", display_name: "\u6797\u8FDC", bio: "\u5B9E\u8DF5\u8005", created_at: 1790000000, topic_count: 1, resource_count: 2, reply_count: 3, helpful_received: 5, top_nodes: [{ id: "mcp", name: "MCP", discussion_label: "MCP \u4E0E\u8F6F\u4EF6\u8FDE\u63A5" }] }
    : /^\/v1\/users\/linyuan\/(topics|resources|replies)$/.test(u.pathname) ? { items: [], nextPage: null }
    : u.pathname === "/v1/search" ? { topics: [], resources: [] } : null;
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
  for (const path of ["/", "/domains", "/domain/agents", "/node/mcp", "/node/mcp?view=resources", "/topics", "/resources", "/tutorials", "/u/linyuan", "/search?q=MCP", "/publish", "/publish-resource", "/me", "/settings", "/guide", "/login"]) {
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

test("v3.1 home removes tool-biased slogan, renders V2EX node nav, tutorials and practitioner profile", async () => {
  const home = await (await worker.fetch(new Request("https://www.cnmcp.com/"), env)).text();
  assert.ok(!home.includes("从一个工具，走到一个方案"));
  assert.match(home, /v2ex-nav-box/);
  assert.match(home, /href="\/tutorials"/);
  assert.match(home, /href="\/resources"/);

  const tutorials = await (await worker.fetch(new Request("https://www.cnmcp.com/tutorials"), env)).text();
  assert.match(tutorials, /实战教程/);
  assert.match(tutorials, /Claude 教程/);
  assert.match(tutorials, /1\.2k/);
  assert.match(tutorials, /Python/);

  const resources = await (await worker.fetch(new Request("https://www.cnmcp.com/resources"), env)).text();
  assert.match(resources, /anthropics\/claude-code/);
  assert.match(resources, /12\.5k/);
  assert.match(resources, /TypeScript/);
  assert.match(resources, /GitHub/);
  assert.match(resources, /Hugging Face/);

  const detail = await (await worker.fetch(new Request("https://www.cnmcp.com/resource/res-1"), env)).text();
  assert.match(detail, /访问 GitHub 仓库/);
  assert.match(detail, /12,500/);
  assert.match(detail, /hg-metrics-strip/);
  assert.match(detail, /区间净增/);

  const profile = await (await worker.fetch(new Request("https://www.cnmcp.com/u/linyuan"), env)).text();
  assert.match(profile, /林远/);
  assert.match(profile, /@linyuan/);
  assert.match(profile, /获得有帮助/);
});
test("invalid routes and missing hashed assets have proper HTTP statuses", async () => {
  for (const path of ["/missing", "/node/absent", "/assets/missing.js", "/resource/extra/segment"]) assert.equal((await worker.fetch(new Request("https://www.cnmcp.com" + path), env)).status, 404, path);
});
test('topic list and details display the original publication date while replies keep their actual dates', async () => {
  const published = Date.parse('2023-05-02T00:00:00+08:00') / 1000;
  const created = Date.parse('2026-12-01T12:00:00+08:00') / 1000;
  const topic = { id:'historical',title:'历史方案的独立总结',body:'正文',author:'小林',author_id:'u',content_type:'discovery',
    domain_id:'agents',node_id:'mcp',published_at:published,created_at:created,updated_at:created,reply_count:1,
    resources:[],replies:[{id:'reply',body:'现在的回复',author:'其他读者',created_at:created}] };
  const historyEnv = { COMMUNITY: { async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/v1/topics/historical') return Response.json(topic);
    if (path === '/v1/topics') return Response.json({items:[topic],nextCursor:null});
    return env.COMMUNITY.fetch(request);
  } } };
  for (const path of ['/topics','/topic/historical']) {
    const r = await worker.fetch(new Request('https://www.cnmcp.com'+path),historyEnv);
    assert.equal(r.status,200);
    const html = await r.text();
    assert.match(html,/<time dateTime="2023-05-01T16:00:00.000Z">2023\/5\/2<\/time>/);
    if (path.startsWith('/topic/')) assert.match(html,/<time dateTime="2026-12-01T04:00:00.000Z">2026\/12\/1<\/time>/);
  }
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

test('Markdown renders headings, nested lists, GFM tables, images and code safely', async () => {
  const topic={ id:'markdown',title:'Markdown 排版测试',author:'测试作者',author_id:'u',content_type:'tutorial',node_id:'mcp',
    body:['## 小标题','正文 **加粗**、*斜体*、~~删除线~~ &amp; &#x4E2D;。','- 一级\n  - 二级','- [x] 完成','| 名称 | 说明 |\n| --- | --- |\n| R2 | 图片存储 |','![截图](https://images.example.com/test.png)','```js\nconst x = "<script>";\n```','> 引用段落','[危险](javascript:alert%281%29)','![危险图片](data:image/svg+xml;base64,PHN2Zz4=)','<script>alert(1)</script>'].join('\n\n'),
    reply_count:0,resources:[],replies:[] };
  const e={COMMUNITY:{async fetch(r){return new URL(r.url).pathname==='/v1/topics/markdown'?Response.json(topic):env.COMMUNITY.fetch(r);}}};
  const response=await worker.fetch(new Request('https://www.cnmcp.com/topic/markdown'),e);
  assert.equal(response.status,200);
  const html=await response.text();
  const rendered=html.slice(0,html.indexOf('<script id="cnmcp-page"'));
  assert.match(rendered,/<h2><span>小标题<\/span><\/h2>/);
  assert.match(rendered,/<strong><span>加粗<\/span><\/strong>/);
  assert.match(rendered,/<em><span>斜体<\/span><\/em>/);
  assert.match(rendered,/<del><span>删除线<\/span><\/del>/);
  assert.match(rendered,/&amp; 中/);
  assert.match(rendered,/<table>/); assert.match(rendered,/<blockquote>/);
  assert.match(rendered,/<ul><li><p><span>一级/);
  assert.match(rendered,/type="checkbox"/);
  assert.match(rendered,/<img[^>]+loading="lazy"/);
  assert.match(rendered,/class="language-js"/);
  assert.doesNotMatch(rendered,/href="javascript:|src="data:|<script>alert/);
});

test('image proxy accepts binary uploads and preserves public cache validators', async()=>{
  const key='01234567-0123-0123-0123-012345678901.png';
  const e={COMMUNITY:{async fetch(r){
    assert.match(new URL(r.url).pathname,/^\/v1\/media\/images/);
    if(r.method==='POST') { assert.equal(r.headers.get('content-type'),'image/png'); assert.equal((await r.arrayBuffer()).byteLength,400000); return Response.json({url:'/image'},{status:201}); }
    if(r.headers.has('if-none-match')) return new Response(null,{status:304,headers:{etag:'"image"','cache-control':'public,max-age=31536000,immutable'}});
    return new Response(r.method==='HEAD'?null:new Uint8Array([1,2]),{headers:{'content-type':'image/png','content-length':'2',etag:'"image"','cache-control':'public,max-age=31536000,immutable'}});
  }}};
  assert.equal((await worker.fetch(new Request('https://www.cnmcp.com/api/v1/media/images',{method:'POST',headers:{'content-type':'image/png'},body:new Uint8Array(400000)}),e)).status,201);
  const url='https://www.cnmcp.com/api/v1/media/images/'+key;
  const r=await worker.fetch(new Request(url),e);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/immutable/);
  assert.equal((await worker.fetch(new Request(url,{method:'HEAD'}),e)).body,null);
  assert.equal((await worker.fetch(new Request(url,{headers:{'if-none-match':'"image"'}}),e)).status,304);
});

test('unified navigation, breadcrumbs, single taxonomy naming, SSR discussions, CJK autolinks, and styled 404 work', async () => {
  const customEnv = {
    COMMUNITY: {
      async fetch(request) {
        const u = new URL(request.url);
        if (u.pathname === '/v1/resources/res-1/discussions') {
          return Response.json({
            items: [{
              id: 'sol-1', title: '企业内部数据库接入 MCP 实战', excerpt: '完整配置步骤',
              content_type: 'solution', domain_id: 'agents', node_id: 'mcp',
              author: '林远', handle: 'linyuan', published_at: 1796000000, reply_count: 2, resources: []
            }]
          });
        }
        if (u.pathname === '/v1/topics/sol-1') {
          return Response.json({
            id: 'sol-1', title: '企业内部数据库接入 MCP 实战',
            body: '文档：https://google.github.io/agentmesh/docs/。后续测试文字',
            content_type: 'solution', domain_id: 'agents', node_id: 'mcp',
            author: '林远', author_id: 'u1', handle: 'linyuan',
            published_at: 1796000000, created_at: 1796000000, updated_at: 1796000000,
            reply_count: 0, resources: [], replies: []
          });
        }
        return env.COMMUNITY.fetch(request);
      }
    }
  };

  // 1. Node page: unified taxonomy label everywhere (no split between discussion_label and raw name), breadcrumbs, active '节点导航'
  const nodeHtml = await (await worker.fetch(new Request('https://www.cnmcp.com/node/mcp'), customEnv)).text();
  const nodeRendered = nodeHtml.slice(0, nodeHtml.indexOf('<script id="cnmcp-page"'));
  assert.match(nodeRendered, /aria-label="面包屑导航"/);
  assert.match(nodeRendered, /MCP 与软件连接/);
  assert.doesNotMatch(nodeRendered, /MCP 工具与接入/);
  assert.match(nodeRendered, /href="\/domains"[^>]*class="active"/);
  assert.match(nodeHtml, /"hasSession":false/);

  // 2. Session cookie presence sets hasSession: true
  const authedHtml = await (await worker.fetch(new Request('https://www.cnmcp.com/', {
    headers: { cookie: '__Host-cnmcp_session=' + 'a'.repeat(64) }
  }), customEnv)).text();
  assert.match(authedHtml, /"hasSession":true/);

  // 3. Resource detail page: breadcrumbs, active '资源库', SSR-preloaded related discussions (no loading spinner), Fork label
  const resHtml = await (await worker.fetch(new Request('https://www.cnmcp.com/resource/res-1'), customEnv)).text();
  const resRendered = resHtml.slice(0, resHtml.indexOf('<script id="cnmcp-page"'));
  assert.match(resRendered, /href="\/resources"[^>]*class="active"/);
  assert.match(resRendered, /aria-label="面包屑导航"/);
  assert.match(resRendered, /自动化方案/);
  assert.match(resRendered, /MCP 与软件连接/);
  assert.match(resRendered, /企业内部数据库接入 MCP 实战/);
  assert.doesNotMatch(resRendered, /正在加载关联方案/);

  // 4. Topic detail page: breadcrumbs, active '方案讨论', CJK punctuation split out of bare autolink href
  const topicHtml = await (await worker.fetch(new Request('https://www.cnmcp.com/topic/sol-1'), customEnv)).text();
  const topicRendered = topicHtml.slice(0, topicHtml.indexOf('<script id="cnmcp-page"'));
  assert.match(topicRendered, /href="\/topics"[^>]*class="active"/);
  assert.match(topicRendered, /href="https:\/\/google\.github\.io\/agentmesh\/docs\/"/);
  assert.doesNotMatch(topicRendered, /href="https:\/\/google\.github\.io\/agentmesh\/docs\/。/);

  // 5. Guest publish page shows template preview and 1-click GitHub login
  const pubHtml = await (await worker.fetch(new Request('https://www.cnmcp.com/publish?type=question'), customEnv)).text();
  const pubRendered = pubHtml.slice(0, pubHtml.indexOf('<script id="cnmcp-page"'));
  assert.match(pubRendered, /「求助」写作骨架预览/);
  assert.match(pubRendered, /href="\/auth\/github\/start\?return=/);

  // 6. 404 page renders styled app header, search form, and navigation links
  const res404 = await worker.fetch(new Request('https://www.cnmcp.com/this-does-not-exist'), customEnv);
  assert.equal(res404.status, 404);
  const html404 = await res404.text();
  assert.match(html404, /rel="stylesheet" href="\/assets\//);
  assert.match(html404, /class="error-state-card"/);
  assert.match(html404, /浏览资源库/);
});
