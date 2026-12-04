"use client";
import { useRouter } from "../lib/navigation.jsx";
import {
  Link, Icon, TopicRow, ResourceRow, Resources, Empty, Markdown,
  contentTypes, resourceKinds, resourceProviders, formatStars, useCommunity,
  discussionDomainsFor, discussionNodesFor, nodesFor, nameOf, rawNameOf,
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
      {focusDomains.map((d) => <Link key={d.id} href={"/domain/" + d.id} className={"v2ex-tab" + (domain === d.id ? " active" : "")}>{d.discussion_label || d.name}</Link>)}
      <Link href="/domains" className="v2ex-tab subtle-link">全部节点</Link>
    </div>
    <div className="v2ex-subnode-strip">
      <div className="v2ex-subnode-list">
        {subNodes.map((n) => <Link key={n.id} href={"/node/" + n.id} className={"v2ex-subnode" + (node === n.id ? " active" : "")}>{n.discussion_label || n.name}</Link>)}
      </div>
      {node && <FollowNode node={node} />}
    </div>
  </section>;
}

function Rail({ domain, node, sidebar, resources }) {
  const { taxonomy, member, login } = useCommunity();
  const hot = sidebar?.todayHot || [];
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
          <Link className="button primary small" href={login}>GitHub 登录</Link>
          <Link className="button small" href="/tutorials">看实战教程</Link>
        </div>
      </>}
    </section>

    <section className="rail-card">
      <div className="rail-head"><h3>今日热议</h3><Link href="/topics">更多</Link></div>
      {hot.length ? <div className="rail-list">{hot.map((t) => <Link className="rail-link" key={t.id} href={"/topic/" + t.id}>{t.title}</Link>)}</div> : <p className="muted">讨论从具体问题开始，欢迎发起今天第一个话题。</p>}
    </section>

    {resources?.items?.length > 0 && <section className="rail-card">
      <div className="rail-head"><h3>热门开源资源</h3><Link href="/resources">资源库</Link></div>
      <div className="rail-list">
        {resources.items.slice(0, 4).map((r) => <Link className="rail-res-item" key={r.id} href={"/resource/" + r.id}>
          <strong>{r.name}</strong>
          <span>{r.stars != null ? "★ " + formatStars(r.stars) : r.primary_provider === "huggingface" ? "HF" : resourceKinds[r.kind]}</span>
        </Link>)}
      </div>
    </section>}

    {counts && <section className="rail-card stats-card">
      <h3>社区运行状况</h3>
      <dl>
        <div><dt>方案与讨论</dt><dd>{counts.topics}</dd></div>
        <div><dt>开源资源</dt><dd>{counts.listed_resources}</dd></div>
        <div><dt>精选教程</dt><dd>{counts.tutorials}</dd></div>
      </dl>
    </section>}
  </aside>;
}

function Explore({ section, id, data }) {
  const { taxonomy, params } = useCommunity();
  const home = section === "home", domain = data.domain, node = data.node;
  const current = (node ? taxonomy.nodes : taxonomy.domains).find((n) => n.id === (node || domain));
  const base = home ? "/" : "/" + section + "/" + id;
  const view = params.view || "topics";
  const mode = params.mode || "all";

  // Build unified stream for home (from /v1/feed if available, otherwise merge topics + resources)
  const feedItems = home
    ? (data.feed?.items || [
      ...(data.topics?.items || []).map((t) => ({ ...t, entry_kind: "topic" })),
      ...(data.resources?.items || []).map((r) => ({ ...r, entry_kind: "resource" }))
    ])
    : [];

  return <div className="page-grid">
    <div className="main-column">
      <V2exNodeBar domain={domain} node={node} section={section} />

      {home && data.pages?.filter((p) => p.slug === "notice").map((p) => <div className="article-note" key={p.slug}><strong>{p.title}</strong><Markdown text={p.body} /></div>)}

      {!home && current && <div className="subject-heading">
        <div>
          <h1>{current.discussion_label || current.name}</h1>
          <p>{current.description}</p>
        </div>
        <Link className="button primary small" href={queryPath("/publish", { domain, node })}>在此发布</Link>
      </div>}

      {home ? <>
        <div className="stream-toolbar">
          <div className="stream-modes">
            {[["all", "全部动态"], ["topics", "方案讨论"], ["resources", "开源资源"], ["tutorials", "教程"], ["questions", "待解求助"]].map(([k, label]) => <Link key={k} href={queryPath("/", { mode: k === "all" ? null : k, sort: params.sort })} className={"seg-btn" + (mode === k ? " active" : "")}>{label}</Link>)}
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
            : <Empty title="社区内容正在积累" text="分享你的第一个实战方案，或推荐一个好用的开源项目。" href="/publish" />}
        </div>
        {data.feed?.nextPage && <div className="pagination"><Link className="button" href={queryPath("/", { mode: mode === "all" ? null : mode, sort: params.sort, page: data.feed.nextPage })}>下一页<Icon name="arrow" size={14} /></Link></div>}
      </> : <>
        <nav className="tabs" aria-label="内容类型">
          <Link className={view === "topics" ? "selected" : ""} href={node?.endsWith("-tutorials") ? base + "?view=topics" : base}>方案与讨论</Link>
          <Link className={view === "resources" ? "selected" : ""} href={base + "?view=resources"}>{node?.endsWith("-tutorials") ? "教程与学习资源" : "相关资源"}</Link>
        </nav>
        {view === "topics" ? <>
          <div className="feed-list">
            {data.topics.items.length
              ? data.topics.items.map((t) => <TopicRow key={t.id} item={t} />)
              : <Empty href={queryPath("/publish", { domain, node })} title="这里还没有讨论" />}
          </div>
          <SectionTitle href={queryPath("/resources", { domain, node })}>{node ? "这个节点的常用资源" : "这个领域的常用资源"}</SectionTitle>
          {data.resources.items.length
            ? <Resources items={data.resources.items} list />
            : <Empty title="资源正在积累" text="推荐一个与实践有关的开源工具或项目。" href={queryPath("/publish-resource", { domain, node })} action="推荐资源" />}
        </> : <>
          <SectionTitle href={queryPath("/resources", { domain, node })} action="去资源库查看全部">{node?.endsWith("-tutorials") ? "教程与学习资源" : "节点下的开源资源"}</SectionTitle>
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
    <Rail domain={domain} node={node} sidebar={data.sidebar} resources={data.resources} />
  </div>;
}

function Directory() {
  const { taxonomy } = useCommunity();
  const focusDomains = discussionDomainsFor(taxonomy);
  const wideDomains = taxonomy.domains.filter((d) => !focusDomains.some((f) => f.id === d.id));
  return <div className="directory-page">
    <div className="page-intro">
      <div>
        <h1>节点导航</h1>
        <p>讨论聚焦 {focusDomains.length} 个高频领域；资源库与教程开放全部 {taxonomy.domains.length} 个领域。</p>
      </div>
      <Link className="button primary small" href="/publish">发布内容</Link>
    </div>

    <section className="directory-section">
      <h2>方案讨论 · 聚焦主力节点</h2>
      <div className="v2ex-directory-table">
        {focusDomains.map((d) => <div className="v2ex-dir-row" key={d.id}>
          <div className="v2ex-dir-domain">
            <Link href={"/domain/" + d.id}><Icon name={domainIcons[d.id]} size={17} /><strong>{d.discussion_label || d.name}</strong></Link>
            <p>{d.description}</p>
          </div>
          <div className="v2ex-dir-nodes">
            {discussionNodesFor(taxonomy, d.id).map((n) => <Link className="dir-node-chip" key={n.id} href={"/node/" + n.id}>
              <span>{n.discussion_label || n.name}</span>
              {n.topic_count > 0 && <small>{n.topic_count}</small>}
            </Link>)}
          </div>
        </div>)}
      </div>
    </section>

    <section className="directory-section">
      <h2>资源库与教程 · 全部 {taxonomy.domains.length} 大领域</h2>
      <div className="v2ex-directory-table">
        {[...focusDomains, ...wideDomains].map((d) => <div className="v2ex-dir-row" key={"wide:" + d.id}>
          <div className="v2ex-dir-domain">
            <Link href={queryPath("/resources", { domain: d.id })}><strong>{d.name}</strong></Link>
          </div>
          <div className="v2ex-dir-nodes">
            {nodesFor(taxonomy, d.id).map((n) => <Link className="dir-node-chip subtle" key={n.id} href={n.id.endsWith("-tutorials") ? queryPath("/tutorials", { domain: d.id }) : queryPath("/resources", { domain: d.id, node: n.id })}>
              <span>{n.name}</span>
              {n.resource_count > 0 && <small>{n.resource_count}</small>}
            </Link>)}
          </div>
        </div>)}
      </div>
    </section>
  </div>;
}

function Lists({ section, data, params }) {
  const { taxonomy } = useCommunity(), resource = section === "resources", router = useRouter();
  const domains = resource ? taxonomy.domains : discussionDomainsFor(taxonomy);
  const set = (patch) => router.push(queryPath("/" + section, { ...params, ...patch, page: null, cursor: null }));
  const nodeOptions = params.domain ? (resource ? nodesFor(taxonomy, params.domain) : discussionNodesFor(taxonomy, params.domain)) : [];
  const defaultSort = resource ? "stars" : "new";
  const currentSort = params.sort || defaultSort;

  const resourceSortTabs = [
    ["stars", "最多 Star"],
    ["star_growth", "7日飙升"],
    ["activity", "社区热议"],
    ["new", "最新收录"],
    ["recommended", "编辑推荐"]
  ];

  return <div className="list-page">
    <div className="page-intro">
      <div>
        <h1>{resource ? "开源资源库" : "方案与讨论"}</h1>
        <p>{resource ? "精选 GitHub 与 Hugging Face 开源项目、模型与工具，提供中文简评、Star 趋势与社区实战方案。" : "聚焦高频实践场景，分享可复现方案、对比评测或带着具体卡点发求助。"}</p>
      </div>
      <Link className="button primary" href={resource ? "/publish-resource" : "/publish"}><Icon name="plus" size={15} />{resource ? "推荐项目" : "发布内容"}</Link>
    </div>

    <div className="catalog-filters hg-filters">
      <div className="filter-line">
        <span>领域</span>
        <button className={"filter-chip" + (!params.domain ? " selected" : "")} onClick={() => set({ domain: null, node: null })}>全部</button>
        {domains.map((d) => <button key={d.id} className={"filter-chip" + (params.domain === d.id ? " selected" : "")} onClick={() => set({ domain: d.id, node: null })}>{resource ? d.name : (d.discussion_label || d.name)}</button>)}
      </div>
      {params.domain && nodeOptions.length > 0 && <div className="filter-line">
        <span>节点</span>
        <button className={"filter-chip" + (!params.node ? " selected" : "")} onClick={() => set({ node: null })}>全部</button>
        {nodeOptions.map((n) => <button className={"filter-chip" + (params.node === n.id ? " selected" : "")} key={n.id} onClick={() => set({ node: n.id })}>{resource ? n.name : (n.discussion_label || n.name)}</button>)}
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
        {params.tag && <button className="filter-chip selected" onClick={() => set({ tag: null })}>清除标签筛选 ×</button>}
      </div>
    </div> : <div className="list-filter-bar">
      <div className="type-options">
        {Object.entries({ "": "全部内容", ...contentTypes }).map(([key, label]) => <button className={"filter-chip" + ((params.type || "") === key ? " selected" : "")} key={key} onClick={() => set({ type: key })}>{label}</button>)}
      </div>
      <select aria-label="排序" value={currentSort} onChange={(e) => set({ sort: e.target.value })}>
        <option value="recommended">推荐</option>
        <option value="new">最新发布</option>
        <option value="active">最近活跃</option>
      </select>
    </div>}

    {data.items.length
      ? <div className={resource ? "feed-list hg-list" : "feed-list"}>{resource ? data.items.map((r) => <ResourceRow key={r.id} item={r} />) : data.items.map((t) => <TopicRow key={t.id} item={t} />)}</div>
      : <Empty title="没有符合条件的内容" text="试试其它分类，或推荐一个 GitHub / Hugging Face 开源项目。" href={resource ? "/publish-resource" : "/publish"} />}

    <nav className="pagination" aria-label="分页">
      {params.page && Number(params.page) > 1 && <Link className="button" href={queryPath("/" + section, { ...params, page: Number(params.page) - 1 })}>上一页</Link>}
      {params.cursor && <Link className="button" href={queryPath("/topics", { ...params, cursor: null })}>返回第一页</Link>}
      {(data.nextPage || data.nextCursor) && <Link className="button" href={queryPath("/" + section, { ...params, page: data.nextPage, cursor: data.nextCursor })}>下一页<Icon name="arrow" size={14} /></Link>}
    </nav>
  </div>;
}

function Tutorials({ data, params }) {
  const { taxonomy } = useCommunity(), router = useRouter();
  const set = (patch) => router.push(queryPath("/tutorials", { ...params, ...patch, page: null }));
  const currentSort = params.sort || "stars";
  const sortTabs = [
    ["stars", "最多 Star"],
    ["star_growth", "7日飙升"],
    ["recommended", "社区推荐"],
    ["new", "最新收录"]
  ];
  return <div className="list-page">
    <div className="page-intro">
      <div>
        <h1>实战教程</h1>
        <p>汇集资源库中归属「教程分类」或带有「教程」标签的开源课程与实战手册，同时完整保留在资源库中。</p>
      </div>
      <Link className="button primary" href="/publish-resource"><Icon name="plus" size={15} />推荐开源教程</Link>
    </div>

    <div className="catalog-filters hg-filters">
      <div className="filter-line">
        <span>领域</span>
        <button className={"filter-chip" + (!params.domain ? " selected" : "")} onClick={() => set({ domain: null })}>全部领域</button>
        {taxonomy.domains.map((d) => <button key={d.id} className={"filter-chip" + (params.domain === d.id ? " selected" : "")} onClick={() => set({ domain: d.id })}>{d.name}</button>)}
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
  const results = [...data.topics || [], ...data.resources || []];
  return <div className="list-page">
    <div className="page-intro">
      <div>
        <h1>搜索</h1>
        <p>{params.q ? "“" + params.q + "” 的搜索结果" : "输入一个工具、节点或你想解决的问题。"}</p>
      </div>
    </div>
    <form className="search-page-form" action="/search">
      <Icon name="search" />
      <input name="q" aria-label="搜索关键词" defaultValue={params.q || ""} maxLength={150} placeholder="搜索 Claude、MCP、AI 视频、自动化…" />
      <button className="button primary">搜索</button>
    </form>
    <nav className="tabs">
      <Link className={!params.kind || params.kind === "all" ? "selected" : ""} href={queryPath("/search", { q: params.q })}>全部</Link>
      <Link className={params.kind === "topic" ? "selected" : ""} href={queryPath("/search", { q: params.q, kind: "topic" })}>方案与讨论</Link>
      <Link className={params.kind === "resource" ? "selected" : ""} href={queryPath("/search", { q: params.q, kind: "resource" })}>资源库</Link>
    </nav>
    {!results.length
      ? <Empty title={params.q ? "没有找到相关内容" : "你想找到什么？"} text="可以输入项目名称、用途或分类名称。" href={null} />
      : <>
        {data.topics?.length > 0 && <><SectionTitle>相关方案与讨论</SectionTitle><div className="feed-list">{data.topics.map((t) => <TopicRow key={t.id} item={t} />)}</div></>}
        {data.resources?.length > 0 && <><SectionTitle>相关开源资源</SectionTitle><div className="feed-list">{data.resources.map((r) => <ResourceRow key={r.id} item={r} />)}</div></>}
      </>}
  </div>;
}

function Guide({ pages = [] }) {
  const page = pages.find((p) => p.slug === "guide");
  return <article className="article guide-article">
    <h1>{page?.title || "关于 CNMCP"}</h1>
    {page ? <Markdown text={page.body} /> : <div className="article-body">
      <p>CNMCP 是一个把 AI 实战方案、开源资源与同行讨论放在一起的社区。</p>
      <h2>聚焦高频实践，广纳优质资源</h2>
      <p>方案讨论聚焦中国实践者最常遇到的问题，资源库收录广泛而高质量的开源项目，教程作为资源子集帮助新手快速入门。</p>
      <h2>说明条件，分享真实经验</h2>
      <p>写清适用场景、环境与限制。没有实际验证的数据请注明来源，尊重原项目许可和作者贡献。</p>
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
