import { queryPath } from "@cnmcp/contracts";
const names = {
  home: "首页",
  domains: "节点导航",
  domain: "领域",
  node: "节点",
  topics: "方案讨论",
  resources: "资源库",
  tutorials: "实战教程",
  topic: "方案讨论",
  resource: "开源资源",
  u: "实践者主页",
  search: "搜索",
  publish: "发布与提问",
  "publish-resource": "推荐资源",
  me: "个人中心",
  notifications: "通知",
  settings: "账号设置",
  guide: "社区指南",
  login: "登录"
};
const detail = /* @__PURE__ */ new Set(["topic", "resource", "domain", "node", "u"]);

function context(url) {
  const segments = url.pathname.split("/").filter(Boolean), section = segments[0] || "home", id = segments[1];
  if (!names[section] || segments.length !== (detail.has(section) ? 2 : section === "home" ? 0 : 1) || id && !/^[\w-]{1,100}$/.test(id)) {
    throw Object.assign(new Error("页面不存在"), { status: 404 });
  }
  return { section, id, params: Object.fromEntries(url.searchParams), pathname: url.pathname };
}

async function loadOptional(load, path, fallback) {
  try { return await load(path); } catch { return fallback; }
}

async function routeData(url, load) {
  const c = context(url), { section, id, params: p } = c, taxonomy = await load("/v1/taxonomy");
  let data = null;

  if (section === "topic") {
    data = await load(queryPath("/v1/topics/" + id, { page: p.page }));
  }
  if (section === "resource") {
    const [detailData, related] = await Promise.all([
      load(queryPath("/v1/resources/" + id, { page: p.page })),
      loadOptional(load, "/v1/resources/" + id + "/discussions", null)
    ]);
    data = related ? { ...detailData, related_discussions: related.items || [] } : detailData;
  }
  if (section === "topics") {
    data = await load(queryPath("/v1/topics", { domain: p.domain, node: p.node, type: p.type, sort: p.sort, cursor: p.cursor }));
  }
  if (section === "resources") {
    data = await load(queryPath("/v1/resources", { domain: p.domain, node: p.node, tag: p.tag, kind: p.kind, provider: p.provider, has_solutions: p.has_solutions, sort: p.sort || "stars", page: p.page }));
  }
  if (section === "tutorials") {
    data = await load(queryPath("/v1/tutorials", { domain: p.domain, provider: p.provider, sort: p.sort || "stars", page: p.page }));
  }
  if (section === "u") {
    const profile = await load("/v1/users/" + id);
    const tab = ["topics", "resources", "replies"].includes(p.tab) ? p.tab : "topics";
    const list = await loadOptional(load, queryPath("/v1/users/" + id + "/" + tab, { page: p.page }), { items: [], nextPage: null });
    data = { profile, tab, list };
  }
  if (section === "search") {
    data = await load(queryPath("/v1/search", { query: p.q, domain: p.domain, kind: p.kind }));
  }
  if (["home", "domain", "node"].includes(section)) {
    const node = section === "node" ? taxonomy.nodes.find((n) => n.id === id) : null;
    if (node?.id.endsWith("-tutorials") && !p.view) p.view = "resources";
    const domain = section === "domain" ? id : node ? taxonomy.domain_nodes.find((n) => n.node_id === node.id)?.domain_id : p.domain;
    if (section === "node" && !node || section === "domain" && !taxonomy.domains.some((d) => d.id === id)) {
      throw Object.assign(new Error("分类不存在"), { status: 404 });
    }
    const mode = p.mode || "all";
    const [topics, resources, pages, sidebar, feed] = await Promise.all([
      load(queryPath("/v1/topics", { domain, node: node?.id, sort: p.sort, limit: section === "home" ? 12 : 20 })),
      load(queryPath("/v1/resources", { domain, node: node?.id, kind: p.kind, sort: p.sort === "new" ? "new" : (section === "home" ? "star_growth" : "recommended"), limit: p.view === "resources" ? 18 : (section === "home" ? 6 : 10), page: p.page })),
      load("/v1/site-pages"),
      loadOptional(load, queryPath("/v1/sidebar", { domain }), { todayHot: [], waitingCount: 0 }),
      section === "home" ? loadOptional(load, queryPath("/v1/feed", { mode, domain, node: p.node, sort: p.sort === "hot" ? "hot" : "latest", page: p.page, limit: 20 }), null) : Promise.resolve(null)
    ]);
    data = { topics, resources, pages: pages.pages, sidebar, feed, domain, node: node?.id || p.node || "" };
  }
  if (section === "guide") data = await load("/v1/site-pages");

  const item = section === "u"
    ? { title: data.profile.display_name, description: data.profile.bio }
    : ["domain", "node"].includes(section)
      ? taxonomy[section === "domain" ? "domains" : "nodes"].find((x) => x.id === id)
      : data;

  return {
    ...c,
    taxonomy,
    data,
    title: item?.title || item?.discussion_label || item?.name || names[section],
    description: (item?.description || item?.summary || item?.excerpt || item?.body || "CNMCP — AI 实战方案、开源项目与同行讨论社区。").slice(0, 160)
  };
}

export {
  context,
  routeData
};
