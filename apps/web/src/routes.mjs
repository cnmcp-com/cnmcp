import { queryPath } from "@cnmcp/contracts";
const names = { home: "\u53D1\u73B0", domains: "\u9886\u57DF\u4E0E\u8282\u70B9", domain: "\u9886\u57DF", node: "\u8282\u70B9", topics: "\u65B9\u6848\u4E0E\u8BA8\u8BBA", resources: "\u8D44\u6E90\u5E93", topic: "\u4E3B\u9898\u8BE6\u60C5", resource: "\u8D44\u6E90\u8BE6\u60C5", search: "\u641C\u7D22", publish: "\u53D1\u5E03\u4E3B\u9898", "publish-resource": "\u63A8\u8350\u8D44\u6E90", me: "\u6211\u7684\u5185\u5BB9", notifications: "\u901A\u77E5", settings: "\u8BBE\u7F6E", guide: "\u793E\u533A\u6307\u5357", login: "\u767B\u5F55" };
const detail = /* @__PURE__ */ new Set(["topic", "resource", "domain", "node"]);
function context(url) {
  const segments = url.pathname.split("/").filter(Boolean), section = segments[0] || "home", id = segments[1];
  if (!names[section] || segments.length !== (detail.has(section) ? 2 : section === "home" ? 0 : 1) || id && !/^[\w-]{1,100}$/.test(id)) throw Object.assign(new Error("\u9875\u9762\u4E0D\u5B58\u5728"), { status: 404 });
  return { section, id, params: Object.fromEntries(url.searchParams), pathname: url.pathname };
}
async function routeData(url, load) {
  const c = context(url), { section, id, params: p } = c, taxonomy = await load("/v1/taxonomy");
  let data = null;
  if (["topic", "resource"].includes(section)) data = await load(queryPath("/v1/" + section + "s/" + id, { page: p.page }));
  if (section === "topics") data = await load(queryPath("/v1/topics", { domain: p.domain, node: p.node, type: p.type, sort: p.sort, cursor: p.cursor }));
  if (section === "resources") data = await load(queryPath("/v1/resources", { domain: p.domain, node: p.node, tag: p.tag, kind: p.kind, sort: p.sort, page: p.page }));
  if (section === "search") data = await load(queryPath("/v1/search", { query: p.q, domain: p.domain, kind: p.kind }));
  if (["home", "domain", "node"].includes(section)) {
    const node = section === "node" ? taxonomy.nodes.find((n) => n.id === id) : null;
    if (node?.id.endsWith("-tutorials") && !p.view) p.view = "resources";
    const domain = section === "domain" ? id : node ? taxonomy.domain_nodes.find((n) => n.node_id === node.id)?.domain_id : p.domain;
    if (section === "node" && !node || section === "domain" && !taxonomy.domains.some((d) => d.id === id)) throw Object.assign(new Error("\u5206\u7C7B\u4E0D\u5B58\u5728"), { status: 404 });
    const [topics, resources, pages] = await Promise.all([
      load(queryPath("/v1/topics", { domain, node: node?.id, sort: p.sort, limit: section === "home" ? 3 : 20 })),
      load(queryPath("/v1/resources", { domain, node: node?.id, kind: p.kind, sort: p.sort === "new" ? "new" : "recommended", limit: p.view === "resources" ? 18 : 3, page: p.page })),
      load("/v1/site-pages")
    ]);
    data = { topics, resources, pages: pages.pages, domain, node: node?.id };
  }
  if (section === "guide") data = await load("/v1/site-pages");
  const item = ["domain", "node"].includes(section) ? taxonomy[section === "domain" ? "domains" : "nodes"].find((x) => x.id === id) : data;
  return { ...c, taxonomy, data, title: item?.title || item?.name || names[section], description: (item?.description || item?.summary || item?.body || "\u53D1\u73B0 AI \u5DE5\u5177\uFF0C\u4EA4\u6D41\u65B9\u6CD5\u3001\u65B9\u6848\u4E0E\u5B9E\u8DF5\u7ECF\u9A8C\uFF0C\u4ECE\u4E00\u4E2A\u5DE5\u5177\u8D70\u5230\u4E00\u4E2A\u53EF\u7528\u7684\u65B9\u6848\u3002").slice(0, 160) };
}
export {
  context,
  routeData
};
