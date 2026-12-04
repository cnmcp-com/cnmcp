"use client";
import { useRouter } from "../lib/navigation.jsx";
import {
  Link, Icon, Breadcrumbs, TopicRow, ResourceRow, Resources, Empty, Markdown,
  allOrderedDomains, contentTypes, resourceKinds, resourceProviders, formatStars, useCommunity,
  discussionDomainsFor, discussionNodesFor, orderedNodesFor, labelOf, nameOf,
  domainIcons, queryPath, useRemote
} from "./shared.jsx";
import { api } from "../lib/client.mjs";

function SectionTitle({ children, href, action = "查看全部" }) {
  return <div className="section-title"><h2>{children}</h2>{href && <Link href={href}>{action}<Icon name="arrow" size={14} /></Link>}</div>;
}

function FollowNode({ node }) {
  const c = useCommunity();
  const state = useRemote("/me/node-state/" + node, !!c.member);
  return <button className={"button small follow" + (state.data?.followed ? " selected" : "")} onClick={async () => {
    if (!c.requireLogin()) return;
    try {
      await api("/me/followed-nodes/" + node, { method: state.data?.followed ? "DELETE" : "PUT" });
      state.reload();
    } catch (e) {
      c.toast(e.message);
    }
  }}>{state.data?.followed ? "已关注节点" : "关注节点"}</button>;
}

function V2exNodeBar({ domain, node, section }) {
  const { taxonomy } = useCommunity();
  const focusDomains = discussionDomainsFor(taxonomy);
  const subNodes = domain
    ? discussionNodesFor(taxonomy, domain)
    : focusDomains.flatMap((d) => discussionNodesFor(taxonomy, d.id));

  return <section className="v2ex-nav-box" aria-label="领域与节点导航">
    <div className="v2ex-domain-tabs">
      <Link href="/" className={"v2ex-tab" + (!domain && section === "home" ? " active" : "")}>全部</Link>
      {focusDomains.map((d) => <Link key={d.id} href={"/domain/" + d.id} className={"v2ex-tab" + (domain === d.id ? " active" : "")}>{labelOf(d)}</Link>)}
      <Link href="/domains" className="v2ex-tab subtle-link">全部 {taxonomy.domains.length} 大领域 / {taxonomy.nodes.length} 节点 →</Link>
    </div>
    <div className="v2ex-subnode-strip">
      <div className="v2ex-subnode-list">
        {subNodes.map((n) => <Link key={n.id} href={"/node/" + n.id} className={"v2ex-subnode" + (node === n.id ? " active" : "")}>{labelOf(n)}</Link>)}
      </div>
      {node && <FollowNode node={node} />}
    </div>
  </section>;
}

function DomainNodesBar({ domain, node }) {
  const { taxonomy } = useCommunity();
  if (!domain) return null;
  const siblingNodes = orderedNodesFor(taxonomy, domain);
  return <nav className="domain-nodes-bar" aria-label="本领域全部节点">
    <Link href={"/domain/" + domain} className={"domain-node-pill" + (!node ? " active" : "")} aria-current={!node ? "page" : void 0}>全部节点</Link>
    {siblingNodes.map((n) => {
      const total = (n.topic_count || 0) + (n.resource_count || 0);
      const active = node === n.id;
      return <Link key={n.id} href={"/node/" + n.id} className={"domain-node-pill" + (active ? " active" : "")} aria-current={active ? "page" : void 0}>
        <span>{labelOf(n)}</span>
        {total > 0 && <small>{total}</small>}
      </Link>;
    })}
  </nav>;
}

function Rail({ home, domain, node, sidebar, topics, resources }) {
  const { taxonomy, member, directGithubLogin, login } = useCommunity();
  const hot = sidebar?.todayHot || [];
  const featuredTopics = hot.length ? hot : (topics?.items || []).slice(0, 4);
  const counts = taxonomy?.counts;
  return <aside className="right-rail">
    <section className="rail-card">
      {member ? <>
        <h3>{member.display_name}</h3>
        <p className="muted">@{member.handle}</p>
        <div className="rail-actions">
          <Link className="button primary small" href={queryPath("/publish", { domain, node })}>发方案 / 提问</Link>
          <Link className="button small" href={queryPath("/publish-resource", { domain, node })}>推荐资源</Link>
        </div>
      </> : <>
        <h3>CNMCP</h3>
        <p>AI 实战方案、开源项目与同行讨论社区。把好用的资源、教程和真实落地经验放在一起交流。</p>
        <div className="rail-actions">
          <a className="button primary small" href={directGithubLogin || login}>GitHub 登录</a>
          <Link className="button small" href="/tutorials">看实战教程</Link>
        </div>
      </>}
    </section>

    {featuredTopics.length > 0 && <section className="rail-card">
      <div className="rail-head">
        <h3>{hot.length ? "今日热议" : "精选方案与讨论"}</h3>
        <Link href={queryPath("/topics", { domain })}>更多</Link>
      </div>
      <div className="rail-list">
        {featuredTopics.map((t) => <Link className="rail-link" key={t.id} href={"/topic/" + t.id}>{t.title}</Link>)}
      </div>
    </section>}

    {resources?.items?.length > 0 && <section className="rail-card">
      <div className="rail-head">
        <h3>{home ? "近期飙升项目" : "常用开源资源"}</h3>
        <Link href={queryPath("/resources", { domain, node, sort: home ? "star_growth" : null })}>资源库</Link>
      </div>
      <div className="rail-list">
        {resources.items.slice(0, 5).map((r) => <Link className="rail-res-item" key={r.id} href={"/resource/" + r.id}>
          <strong>{r.name}</strong>
          <span>
            {r.star_delta_7d > 0 ? <em className="rail-delta">+{formatStars(r.star_delta_7d)}</em> : null}
            {r.stars != null ? " ★ " + formatStars(r.stars) : r.primary_provider === "huggingface" ? "HF" : resourceKinds[r.kind]}
          </span>
        </Link>)}
      </div>
    </section>}

    {counts && <section className="rail-card stats-card">
      <h3>社区收录概览</h3>
      <dl>
        <div><dt>开源项目</dt><dd>{counts.listed_resources}</dd></div>
        <div><dt>精选教程</dt><dd>{counts.tutorials}</dd></div>
        <div><dt>主题节点</dt><dd>{taxonomy.nodes.length}</dd></div>
        <div><dt>方案与讨论</dt><dd>{counts.topics}</dd></div>
      </dl>
    </section>}
  </aside>;
}

function Explore({ section, id, data }) {
  const { taxonomy, params } = useCommunity();
  const home = section === "home", domain = data.domain, node = data.node;
  const domainObj = taxonomy.domains.find((d) => d.id === domain);
  const nodeObj = node ? taxonomy.nodes.find((n) => n.id === node) : null;
  const current = nodeObj || domainObj;
  const base = home ? "/" : "/" + section + "/" + id;
  const view = params.view || "topics";
  const mode = params.mode || "all";

  const feedItems = home
    ? (data.feed?.items || [
      ...(data.topics?.items || []).map((t) => ({ ...t, entry_kind: "topic" })),
      ...(data.resources?.items || []).map((r) => ({ ...r, entry_kind: "resource" }))
    ])
    : [];

  const topicCount = nodeObj ? nodeObj.topic_count : data.topics?.items?.length;
  const resourceCount = nodeObj ? nodeObj.resource_count : data.resources?.items?.length;

  return <div className="page-grid">
    <div className="main-column">
      {home ? <V2exNodeBar domain={domain} node={node} section={section} /> : <>
        <Breadcrumbs items={[
          { label: "首页", href: "/" },
          { label: "节点导航", href: "/domains" },
          domainObj && { label: labelOf(domainObj), href: nodeObj ? "/domain/" + domainObj.id : null, current: !nodeObj },
          nodeObj && { label: labelOf(nodeObj), current: true }
        ]} />
        {current && <div className="subject-heading">
          <div>
            <h1>{labelOf(current)}</h1>
            <p>{current.description}</p>
          </div>
          <div className="subject-actions">
            {node && <FollowNode node={node} />}
            <Link className="button small" href={queryPath("/publish-resource", { domain, node })}>推荐资源</Link>
            <Link className="button primary small" href={queryPath("/publish", { domain, node })}>发布 / 提问</Link>
          </div>
        </div>}
        <DomainNodesBar domain={domain} node={node} />
      </>}

      {home && data.pages?.filter((p) => p.slug === "notice").map((p) => <div className="article-note" key={p.slug}><strong>{p.title}</strong><Markdown text={p.body} /></div>)}

      {home ? <>
        <div className="stream-toolbar">
          <div className="stream-modes" role="tablist" aria-label="动态筛选">
            {[
              ["all", "全部动态"],
              ["topics", "实战方案"],
              ["questions", "待解求助"],
              ["resources", "新收项目"],
              ["tutorials", "开源教程"]
            ].map(([k, label]) => <Link key={k} href={queryPath("/", { mode: k === "all" ? null : k, sort: params.sort })} className={"seg-btn" + (mode === k ? " active" : "")}>{label}</Link>)}
          </div>
          <div className="stream-sort">
            <Link href={queryPath("/", { mode: mode === "all" ? null : mode })} className={!params.sort || params.sort === "latest" ? "active" : ""}>最新</Link>
            <span>/</span>
            <Link href={queryPath("/", { mode: mode === "all" ? null : mode, sort: "hot" })} className={params.sort === "hot" ? "active" : ""}>热门</Link>
          </div>
        </div>
        <div className="feed-list">
          {feedItems.length
            ? feedItems.map((item) => item.entry_kind === "resource" ? <ResourceRow key={"r:" + item.id} item={item} /> : <TopicRow key={"t:" + item.id} item={item} />)
            : mode === "questions"
              ? <Empty title="当前还没有待解求助" text="在接入 MCP、调试 Agent 或选型开源工具时遇到卡点？写清环境与报错现象，让同行一起参谋。" href="/publish?type=question" action="发起第一个求助" />
              : <Empty title="社区内容正在积累" text="分享你的第一个实战方案，或推荐一个好用的开源项目。" href="/publish" />}
        </div>
        {data.feed?.nextPage && <div className="pagination"><Link className="button" href={queryPath("/", { mode: mode === "all" ? null : mode, sort: params.sort, page: data.feed.nextPage })}>下一页<Icon name="arrow" size={14} /></Link></div>}
      </> : <>
        <nav className="tabs" aria-label="内容类型">
          <Link className={view === "topics" ? "selected" : ""} href={node?.endsWith("-tutorials") ? base + "?view=topics" : base}>
            方案讨论{topicCount != null ? ` (${topicCount})` : ""}
          </Link>
          <Link className={view === "resources" ? "selected" : ""} href={base + "?view=resources"}>
            {node?.endsWith("-tutorials") ? "教程与学习资源" : "开源资源"}{resourceCount != null ? ` (${resourceCount})` : ""}
          </Link>
        </nav>
        {view === "topics" ? <>
          {data.topics.items.length > 0 ? <div className="feed-list">
            {data.topics.items.map((t) => <TopicRow key={t.id} item={t} />)}
          </div> : data.resources.items.length > 0 ? <div className="inline-empty-banner">
            <span>该节点暂无方案讨论，欢迎结合下方开源项目分享实测经验或提问。</span>
            <Link className="button small" href={queryPath("/publish", { domain, node })}>发第一篇</Link>
          </div> : <Empty href={queryPath("/publish", { domain, node })} title="这里还没有讨论" text="从一个具体问题或一次真实落地实践开始。" />}

          <SectionTitle href={queryPath("/resources", { domain, node })} action="去资源库筛选全部">{node ? "节点收录的开源资源" : "领域常用开源资源"}</SectionTitle>
          {data.resources.items.length
            ? <Resources items={data.resources.items} list />
            : <Empty title="资源正在积累" text="推荐一个与本节点实践有关的 GitHub 或 Hugging Face 项目。" href={queryPath("/publish-resource", { domain, node })} action="推荐资源" />}
        </> : <>
          <SectionTitle href={queryPath(node?.endsWith("-tutorials") ? "/tutorials" : "/resources", { domain, node: node?.endsWith("-tutorials") ? null : node })} action="在资源库中高级筛选">{node?.endsWith("-tutorials") ? "教程与学习资源" : "节点下的开源资源"}</SectionTitle>
          <form className="list-filter-bar" action={base}>
            <input type="hidden" name="view" value="resources" />
            <select aria-label="资源类型" name="kind" defaultValue={params.kind || "all"} onChange={(e) => e.currentTarget.form.requestSubmit()}>
              <option value="all">全部类型</option>
              {Object.entries(resourceKinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </form>
          {data.resources.items.length
            ? <Resources items={data.resources.items} list />
            : <Empty href={queryPath("/publish-resource", { domain, node })} title="这个节点还没有资源" action="推荐资源" />}
          {data.resources.nextPage && <Link className="button load-more" href={queryPath(base, { ...params, page: data.resources.nextPage })}>下一页</Link>}
        </>}
      </>}
    </div>
    <Rail home={home} domain={domain} node={node} sidebar={data.sidebar} topics={data.topics} resources={data.resources} />
  </div>;
}

function Directory() {
  const { taxonomy } = useCommunity();
  const domains = allOrderedDomains(taxonomy);
  return <div className="directory-page">
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "节点导航", current: true }]} />
    <div className="page-intro">
      <div>
        <h1>节点导航</h1>
        <p>共 {taxonomy.domains.length} 大技术领域、{taxonomy.nodes.length} 个细分主题节点，统一连接实战方案、求助讨论、开源项目与教程。</p>
      </div>
      <Link className="button primary small" href="/publish">发布 / 提问</Link>
    </div>

    <section className="directory-section">
      <div className="v2ex-directory-table">
        {domains.map((d) => <div className="v2ex-dir-row" key={d.id}>
          <div className="v2ex-dir-domain">
            <div className="dir-domain-head">
              <Link href={"/domain/" + d.id}><Icon name={domainIcons[d.id]} size={17} /><strong>{labelOf(d)}</strong></Link>
              {d.discussion_enabled === 1 && <span className="pill kind-solution">主力讨论</span>}
            </div>
            <p>{d.description}</p>
          </div>
          <div className="v2ex-dir-nodes">
            {orderedNodesFor(taxonomy, d.id).map((n) => {
              const count = (n.topic_count || 0) + (n.resource_count || 0);
              const isTut = n.scope === "tutorial" || n.id.endsWith("-tutorials");
              return <Link className={"dir-node-chip" + (n.scope === "both" ? " core" : isTut ? " tutorial" : "")} key={n.id} href={"/node/" + n.id}>
                <span>{labelOf(n)}</span>
                {count > 0 && <small>{count}</small>}
              </Link>;
            })}
          </div>
        </div>)}
      </div>
    </section>
  </div>;
}

function Lists({ section, data, params }) {
  const { taxonomy } = useCommunity(), resource = section === "resources", router = useRouter();
  const domains = resource ? allOrderedDomains(taxonomy) : discussionDomainsFor(taxonomy);
  const set = (patch) => router.push(queryPath("/" + section, { ...params, ...patch, page: null, cursor: null }));
  const nodeOptions = params.domain ? (resource ? orderedNodesFor(taxonomy, params.domain) : discussionNodesFor(taxonomy, params.domain)) : [];
  const defaultSort = resource ? "stars" : "new";
  const currentSort = params.sort || defaultSort;
  const activeDomain = params.domain ? taxonomy.domains.find((d) => d.id === params.domain) : null;
  const activeNode = params.node ? taxonomy.nodes.find((n) => n.id === params.node) : null;

  const resourceSortTabs = [
    ["stars", "最多 Star"],
    ["star_growth", "7日飙升"],
    ["activity", "社区热议"],
    ["new", "最新收录"],
    ["recommended", "编辑推荐"]
  ];

  return <div className="list-page">
    <Breadcrumbs items={[
      { label: "首页", href: "/" },
      { label: resource ? "资源库" : "方案讨论", href: activeDomain || activeNode ? "/" + section : null, current: !activeDomain && !activeNode },
      activeDomain && { label: labelOf(activeDomain), href: activeNode ? queryPath("/" + section, { domain: activeDomain.id }) : null, current: !activeNode },
      activeNode && { label: labelOf(activeNode), current: true }
    ]} />

    <div className="page-intro">
      <div>
        <h1>{resource ? "资源库" : "方案讨论"}</h1>
        <p>{resource ? "精选 GitHub 与 Hugging Face 开源项目、模型与工具，提供中文简评、Star 趋势与社区实战方案。" : "聚焦高频实践场景，分享可复现方案、对比评测或带着具体卡点发求助。"}</p>
      </div>
      <Link className="button primary" href={queryPath(resource ? "/publish-resource" : "/publish", { domain: params.domain, node: params.node })}>
        <Icon name="plus" size={15} />{resource ? "推荐项目" : "发布 / 提问"}
      </Link>
    </div>

    <div className="catalog-filters hg-filters">
      <div className="filter-line">
        <span>领域</span>
        <button className={"filter-chip" + (!params.domain ? " selected" : "")} onClick={() => set({ domain: null, node: null })}>全部</button>
        {domains.map((d) => <button key={d.id} className={"filter-chip" + (params.domain === d.id ? " selected" : "")} onClick={() => set({ domain: d.id, node: null })}>{labelOf(d)}</button>)}
      </div>
      {params.domain && nodeOptions.length > 0 && <div className="filter-line">
        <span>节点</span>
        <button className={"filter-chip" + (!params.node ? " selected" : "")} onClick={() => set({ node: null })}>全部</button>
        {nodeOptions.map((n) => <button className={"filter-chip" + (params.node === n.id ? " selected" : "")} key={n.id} onClick={() => set({ node: n.id })}>{labelOf(n)}</button>)}
      </div>}
      {resource && <div className="filter-line">
        <span>来源</span>
        <button className={"filter-chip" + (!params.provider || params.provider === "all" ? " selected" : "")} onClick={() => set({ provider: null })}>全部来源</button>
        {Object.entries(resourceProviders).map(([k, label]) => <button key={k} className={"filter-chip" + (params.provider === k ? " selected" : "")} onClick={() => set({ provider: k })}>{label}</button>)}
        <span className="filter-divider">类型</span>
        {Object.entries({ all: "全部", ...resourceKinds }).map(([key, label]) => <button className={"filter-chip" + ((params.kind || "all") === key ? " selected" : "")} key={key} onClick={() => set({ kind: key === "all" ? null : key })}>{label}</button>)}
      </div>}
    </div>

    {resource ? <div className="hg-sort-bar">
      <div className="hg-sort-tabs">
        {resourceSortTabs.map(([k, label]) => <button key={k} className={"hg-sort-tab" + (currentSort === k ? " active" : "")} onClick={() => set({ sort: k })}>{label}</button>)}
      </div>
      <div className="hg-sort-extra">
        <button className={"filter-chip" + (params.has_solutions === "1" ? " selected" : "")} onClick={() => set({ has_solutions: params.has_solutions === "1" ? null : "1" })}>仅看已有实战方案</button>
        {params.tag && <button className="filter-chip selected" onClick={() => set({ tag: null })}>标签: #{nameOf(taxonomy.tags, params.tag)} ×</button>}
      </div>
    </div> : <div className="list-filter-bar">
      <div className="type-options">
        {Object.entries({ "": "全部内容", ...contentTypes }).map(([key, label]) => <button className={"filter-chip" + ((params.type || "") === key ? " selected" : "")} key={key} onClick={() => set({ type: key || null })}>{label}</button>)}
      </div>
      <select aria-label="排序" value={currentSort} onChange={(e) => set({ sort: e.target.value })}>
        <option value="recommended">推荐</option>
        <option value="new">最新发布</option>
        <option value="active">最近活跃</option>
      </select>
    </div>}

    {data.items.length
      ? <div className={resource ? "feed-list hg-list" : "feed-list"}>{resource ? data.items.map((r) => <ResourceRow key={r.id} item={r} />) : data.items.map((t) => <TopicRow key={t.id} item={t} />)}</div>
      : <Empty title="没有符合条件的内容" text={params.type === "question" ? "目前还没有该分类下的求助帖，欢迎直接描述你的问题与报错。" : "试试清除部分筛选条件，或分享新的实战内容。"} href={queryPath(resource ? "/publish-resource" : "/publish", { domain: params.domain, node: params.node, type: params.type || null })} action={resource ? "推荐项目" : params.type === "question" ? "发起求助" : "发布内容"} />}

    <nav className="pagination" aria-label="分页">
      {params.page && Number(params.page) > 1 && <Link className="button" href={queryPath("/" + section, { ...params, page: Number(params.page) - 1 })}>上一页</Link>}
      {params.cursor && <Link className="button" href={queryPath("/topics", { ...params, cursor: null })}>返回第一页</Link>}
      {(data.nextPage || data.nextCursor) && <Link className="button" href={queryPath("/" + section, { ...params, page: data.nextPage, cursor: data.nextCursor })}>下一页<Icon name="arrow" size={14} /></Link>}
    </nav>
  </div>;
}

function Tutorials({ data, params }) {
  const { taxonomy } = useCommunity(), router = useRouter();
  const domains = allOrderedDomains(taxonomy);
  const set = (patch) => router.push(queryPath("/tutorials", { ...params, ...patch, page: null }));
  const currentSort = params.sort || "stars";
  const activeDomain = params.domain ? taxonomy.domains.find((d) => d.id === params.domain) : null;
  const sortTabs = [
    ["stars", "最多 Star"],
    ["star_growth", "7日飙升"],
    ["recommended", "社区推荐"],
    ["new", "最新收录"]
  ];
  return <div className="list-page">
    <Breadcrumbs items={[
      { label: "首页", href: "/" },
      { label: "实战教程", href: activeDomain ? "/tutorials" : null, current: !activeDomain },
      activeDomain && { label: labelOf(activeDomain), current: true }
    ]} />
    <div className="page-intro">
      <div>
        <h1>实战教程</h1>
        <p>汇集各领域开源课程、入门手册与工程实践指南；也可前往「方案讨论」浏览站内图文教程。</p>
      </div>
      <Link className="button primary" href={queryPath("/publish-resource", { domain: params.domain })}><Icon name="plus" size={15} />推荐开源教程</Link>
    </div>

    <div className="catalog-filters hg-filters">
      <div className="filter-line">
        <span>领域</span>
        <button className={"filter-chip" + (!params.domain ? " selected" : "")} onClick={() => set({ domain: null })}>全部领域</button>
        {domains.map((d) => <button key={d.id} className={"filter-chip" + (params.domain === d.id ? " selected" : "")} onClick={() => set({ domain: d.id })}>{labelOf(d)}</button>)}
      </div>
      <div className="filter-line">
        <span>来源</span>
        <button className={"filter-chip" + (!params.provider || params.provider === "all" ? " selected" : "")} onClick={() => set({ provider: null })}>全部来源</button>
        {Object.entries(resourceProviders).map(([k, label]) => <button key={k} className={"filter-chip" + (params.provider === k ? " selected" : "")} onClick={() => set({ provider: k })}>{label}</button>)}
      </div>
    </div>

    <div className="hg-sort-bar">
      <div className="hg-sort-tabs">
        {sortTabs.map(([k, label]) => <button key={k} className={"hg-sort-tab" + (currentSort === k ? " active" : "")} onClick={() => set({ sort: k })}>{label}</button>)}
      </div>
      <div className="hg-sort-extra">
        <Link className="filter-chip" href={queryPath("/topics", { domain: params.domain, type: "tutorial" })}>查看站内教程帖 →</Link>
      </div>
    </div>

    {data.items.length
      ? <div className="feed-list hg-list">{data.items.map((r) => <ResourceRow key={r.id} item={r} />)}</div>
      : <Empty title="该分类下暂无教程" text="可以推荐一个 GitHub 或 Hugging Face 上的高质量开源课程或中文指南。" href="/publish-resource" action="推荐教程" />}

    <nav className="pagination" aria-label="分页">
      {params.page && Number(params.page) > 1 && <Link className="button" href={queryPath("/tutorials", { ...params, page: Number(params.page) - 1 })}>上一页</Link>}
      {data.nextPage && <Link className="button" href={queryPath("/tutorials", { ...params, page: data.nextPage })}>下一页<Icon name="arrow" size={14} /></Link>}
    </nav>
  </div>;
}

function SearchPage({ data, params }) {
  const topics = data?.topics || [];
  const resources = data?.resources || [];
  const total = topics.length + resources.length;
  const kind = params.kind || "all";
  const suggestedKeywords = ["MCP", "Claude Code", "知识库", "工作流", "Ollama"];

  return <div className="list-page">
    <Breadcrumbs items={[
      { label: "首页", href: "/" },
      { label: "搜索", href: params.q ? "/search" : null, current: !params.q },
      params.q && { label: "“" + params.q + "”", current: true }
    ]} />
    <div className="page-intro">
      <div>
        <h1>搜索</h1>
        <p>{params.q ? `“${params.q}” 共找到 ${total} 条相关结果` : "输入工具名称、技术节点或你想解决的具体问题。"}</p>
      </div>
    </div>
    <form className="search-page-form" action="/search">
      {kind !== "all" && <input type="hidden" name="kind" value={kind} />}
      <Icon name="search" />
      <input name="q" aria-label="搜索关键词" defaultValue={params.q || ""} maxLength={150} placeholder="搜索 MCP、Claude Code、知识库、工作流…" />
      <button className="button primary">搜索</button>
    </form>
    <nav className="tabs" aria-label="搜索结果分类">
      <Link className={kind === "all" ? "selected" : ""} href={queryPath("/search", { q: params.q })}>全部{params.q ? ` (${total})` : ""}</Link>
      <Link className={kind === "resource" ? "selected" : ""} href={queryPath("/search", { q: params.q, kind: "resource" })}>开源资源{params.q ? ` (${resources.length})` : ""}</Link>
      <Link className={kind === "topic" ? "selected" : ""} href={queryPath("/search", { q: params.q, kind: "topic" })}>方案讨论{params.q ? ` (${topics.length})` : ""}</Link>
    </nav>
    {!total ? <div className="search-empty-wrap">
      <Empty
        title={params.q ? `未找到与“${params.q}”直接匹配的内容` : "你想找到什么？"}
        text={params.q ? "可以换个英文名/简称试试，或者直接把你的需求发出来向同行求助。" : "支持按项目名称、仓库名、节点名称或实战用途检索。"}
        href={params.q ? "/publish?type=question" : null}
        action="发起求助提问"
      />
      <div className="search-suggestions">
        <span>热门检索：</span>
        {suggestedKeywords.map((kw) => <Link key={kw} className="filter-chip" href={queryPath("/search", { q: kw })}>{kw}</Link>)}
      </div>
    </div> : <>
      {kind !== "topic" && resources.length > 0 && <>
        <SectionTitle href={kind === "all" && resources.length > 6 ? queryPath("/search", { q: params.q, kind: "resource" }) : null}>相关开源资源 ({resources.length})</SectionTitle>
        <div className="feed-list hg-list">{resources.map((r) => <ResourceRow key={r.id} item={r} />)}</div>
      </>}
      {kind !== "resource" && topics.length > 0 && <>
        <SectionTitle href={kind === "all" && topics.length > 6 ? queryPath("/search", { q: params.q, kind: "topic" }) : null}>相关方案与讨论 ({topics.length})</SectionTitle>
        <div className="feed-list">{topics.map((t) => <TopicRow key={t.id} item={t} />)}</div>
      </>}
    </>}
  </div>;
}

function Guide({ pages = [] }) {
  const page = pages.find((p) => p.slug === "guide");
  return <article className="article guide-article">
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "社区指南", current: true }]} />
    <h1>{page?.title || "关于 CNMCP"}</h1>
    {page ? <Markdown text={page.body} /> : <div className="article-body">
      <p>CNMCP 是一个把 AI 实战方案、开源资源与同行讨论放在一起的社区。</p>
      <h2>聚焦高频实践，广纳优质资源</h2>
      <p>方案讨论聚焦实践者最常遇到的真实工程卡点，资源库收录高质量 GitHub 与 Hugging Face 开源项目，实战教程帮助开发者快速跑通闭环。</p>
      <h2>说明条件，分享真实经验</h2>
      <p>写清适用场景、环境与成本边界。没有实际验证的数据请注明来源，尊重原项目许可和作者贡献。</p>
    </div>}
    <Link className="button" href="/domains">浏览全部节点<Icon name="arrow" size={14} /></Link>
  </article>;
}

export {
  Directory,
  Explore,
  Guide,
  Lists,
  SearchPage,
  Tutorials
};
