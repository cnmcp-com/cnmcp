"use client";
import { useState } from "react";
import { api } from "../lib/client.mjs";
import {
  Link, Icon, Breadcrumbs, AuthorLink, Avatar, ResourceIcon, Resources, TopicRow,
  LanguageDot, ProviderBadge, Markdown, Bookmark, DateLabel, Alert, Empty,
  contentTypes, domainFor, resourceKinds, formatStars, isTutorialResource,
  useCommunity, useRemote, queryPath, labelOf, nameOf
} from "./shared.jsx";

function Discussion({ kind, item, params }) {
  const c = useCommunity(), topic = kind === "topic", rows = topic ? item.replies : item.comments;
  const pageOffset = ((Number(params?.page) || 1) - 1) * 100;
  const [body, setBody] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [quote, setQuote] = useState(null);
  const state = useRemote(queryPath("/me/state", { kind, id: item.id }), !!c.member);

  async function send(e) {
    e.preventDefault();
    if (!c.requireLogin()) return;
    if (!body.trim()) return setError("请写下你的回复。");
    setBusy(true);
    setError("");
    try {
      await api("/" + kind + "s/" + item.id + (topic ? "/replies" : "/comments"), {
        method: "POST", body: { body, quoteId: quote?.id }, requestKey: crypto.randomUUID()
      });
      setBody("");
      setQuote(null);
      c.refresh();
      c.toast(topic ? "回复已发布" : "评论已发布");
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }

  async function vote(row) {
    if (!c.requireLogin()) return;
    try {
      await api("/me/helpful-votes", {
        method: state.data?.voted.includes(row.id) ? "DELETE" : "PUT",
        body: { kind: topic ? "reply" : "comment", id: row.id }
      });
      state.reload();
      c.refresh();
    } catch (e) {
      c.toast(e.message);
    }
  }

  return <section className="discussion-section" id="replies">
    <div className="section-title"><h2>{topic ? "讨论与回复" : "使用交流"} <span>· {topic ? item.reply_count : item.comment_count}</span></h2></div>
    <form className="reply-composer" onSubmit={send}>
      <Avatar item={c.member || {}} />
      <div className="reply-input-area">
        {quote && <div className="quote-note">回复 {quote.author}<button type="button" onClick={() => setQuote(null)}>取消</button></div>}
        <textarea aria-label={topic ? "写下回复" : "写下评论"} placeholder="分享你的实测经验、替代做法，或继续追问…" value={body} onChange={(e) => setBody(e.target.value)} maxLength={4e3} rows={4} />
        <div className="reply-submit">
          <span>围绕具体问题交流，让下一位实践者少走弯路。</span>
          <button className="button primary" disabled={busy}>{busy ? "正在发布…" : topic ? "发布回复" : "发布评论"}</button>
        </div>
        <Alert message={error} />
        {!c.member && c.ready && <p className="muted"><a href={c.directGithubLogin || c.login}>使用 GitHub 登录后参与讨论</a></p>}
      </div>
    </form>
    {rows?.map((row, idx) => <article className="reply" key={row.id}>
      <Link href={row.author_handle ? "/u/" + row.author_handle : "#replies"}><Avatar item={row} /></Link>
      <div className="reply-content">
        <div className="reply-author">
          <div>
            <strong><AuthorLink name={row.author} handle={row.author_handle} /></strong>
            <DateLabel value={row.created_at} />
          </div>
          <span className="floor-num">#{pageOffset + idx + 1}</span>
        </div>
        {row.quote_reply_id && <p className="quote-note">引用了本页的一条回复</p>}
        <Markdown text={row.body} />
        <div className="reply-actions">
          <button className="text-button" onClick={() => {
            setQuote(row);
            document.getElementById("replies")?.scrollIntoView({ behavior: "smooth" });
          }}>回复</button>
          <button className="text-button" aria-pressed={state.data?.voted.includes(row.id) || false} onClick={() => vote(row)}>
            <Icon name="thumb" size={13} />有帮助 {row.helpful_count || 0}
          </button>
        </div>
      </div>
    </article>)}
    {item.nextPage && <Link className="button" href={queryPath("/" + kind + "/" + item.id, { page: item.nextPage })}>下一页回复</Link>}
  </section>;
}

function StarChart({ item }) {
  const rows = item.star_history || [];
  if (!item.stars_source_url && item.primary_provider !== "github") return null;
  if (rows.length < 2) {
    return <figure className="star-chart hg-star-chart compact">
      <div className="hg-chart-head">
        <h3>GitHub Star 趋势</h3>
        {item.stars != null && <span className="hg-chart-total">★ {item.stars.toLocaleString()}</span>}
      </div>
      <p className="muted">
        {rows.length
          ? <>已记录首个观测点（<DateLabel value={rows[0].observed_at} />），持续观测多日后自动绘制 Star 增长曲线。</>
          : "已加入 GitHub 每日 Star 同步队列，采集完成后展示真实增长趋势。"}
      </p>
    </figure>;
  }
  const min = Math.min(...rows.map((r) => r.stars));
  const max = Math.max(...rows.map((r) => r.stars));
  const mid = Math.round((min + max) / 2);
  const range = max - min || 1;
  const coords = rows.map((r, i) => ({
    x: 68 + i / (rows.length - 1) * 612,
    y: 150 - (r.stars - min) / range * 110,
    stars: r.stars,
    at: r.observed_at
  }));
  const pts = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `M68,150 L${pts} L680,150 Z`;
  const firstPt = coords[0], lastPt = coords.at(-1);
  const delta = lastPt.stars - firstPt.stars;
  const days = Math.max(1, Math.round((lastPt.at - firstPt.at) / 86400));
  const avgDaily = delta > 0 ? (delta / days).toFixed(delta / days >= 10 ? 0 : 1) : "0";
  const pct = firstPt.stars > 0 && delta !== 0 ? ((delta / firstPt.stars) * 100).toFixed(1) : null;

  return <figure className="star-chart hg-star-chart">
    <div className="hg-chart-head">
      <h3>GitHub Star 趋势</h3>
      <span className="muted">最近 {rows.length} 次观测</span>
    </div>
    <div className="hg-chart-stats">
      <div><span>当前 Star</span><strong>{item.stars?.toLocaleString() ?? lastPt.stars.toLocaleString()}</strong></div>
      <div><span>区间净增</span><strong className={delta > 0 ? "up" : ""}>{delta >= 0 ? "+" : ""}{delta.toLocaleString()}{pct ? ` (${delta > 0 ? "+" : ""}${pct}%)` : ""}</strong></div>
      <div><span>日均增长</span><strong>+{avgDaily}/天</strong></div>
      <div><span>最新同步</span><strong><DateLabel value={item.stars_observed_at || lastPt.at} /></strong></div>
    </div>
    <svg viewBox="0 0 720 192" role="img" aria-label="最近观测的 GitHub Star 趋势">
      <defs>
        <linearGradient id="hgStarFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e7953" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1e7953" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d="M68 40H680M68 95H680M68 150H680" stroke="#e6ebe8" strokeDasharray="3 3" />
      <text x="60" y="44" textAnchor="end" fontSize="11.5" fill="#77857b">{formatStars(max)}</text>
      <text x="60" y="99" textAnchor="end" fontSize="11.5" fill="#77857b">{formatStars(mid)}</text>
      <text x="60" y="154" textAnchor="end" fontSize="11.5" fill="#77857b">{formatStars(min)}</text>
      <path d={area} fill="url(#hgStarFill)" />
      <polyline points={pts} fill="none" stroke="#1e7953" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={firstPt.x} cy={firstPt.y} r="3.5" fill="#fff" stroke="#1e7953" strokeWidth="2" />
      <circle cx={lastPt.x} cy={lastPt.y} r="4.5" fill="#1e7953" stroke="#fff" strokeWidth="2" />
      <text x="68" y="178" fontSize="11.5" fill="#77857b">{new Date(firstPt.at * 1e3).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</text>
      <text x="680" y="178" textAnchor="end" fontSize="11.5" fill="#77857b">{new Date(lastPt.at * 1e3).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</text>
    </svg>
    <figcaption>基于 GitHub 每日真实快照绘制，无观测日不插值造数。</figcaption>
  </figure>;
}

function Report({ kind, id }) {
  const c = useCommunity();
  const [open, setOpen] = useState(false), [reason, setReason] = useState("inaccurate"), [detail, setDetail] = useState(""), [error, setError] = useState("");
  return <>
    <button className="text-button muted" onClick={() => { if (c.requireLogin()) setOpen(!open); }}>反馈内容问题</button>
    {open && <form className="report-form" onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api("/reports", { method: "POST", body: { kind, id, reason, detail }, requestKey: crypto.randomUUID() });
        setOpen(false);
        c.toast("反馈已提交");
      } catch (e2) { setError(e2.message); }
    }}>
      <label>问题类型<select value={reason} onChange={(e) => setReason(e.target.value)}>{[["inaccurate", "资料不准确"], ["spam", "垃圾推广"], ["off_topic", "不相关内容"], ["sensitive", "敏感信息"], ["other", "其他问题"]].map(([k, v]) => <option value={k} key={k}>{v}</option>)}</select></label>
      <textarea aria-label="反馈说明" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={2e3} placeholder="补充说明（可选）" />
      <Alert message={error} />
      <button className="button">提交反馈</button>
    </form>}
  </>;
}

function Detail({ kind, item, params }) {
  const c = useCommunity(), resource = kind === "resource";
  const [view, setView] = useState("overview"), [busy, setBusy] = useState(false);
  const state = useRemote(queryPath("/me/state", { kind, id: item.id }), !!c.member);
  const hasPreloadedRelated = resource && Array.isArray(item.related_discussions);
  const related = useRemote("/resources/" + item.id + "/discussions", resource && !hasPreloadedRelated);
  const external = item.sources?.find((s) => s.is_primary) || item.sources?.[0];
  const provider = external?.provider || item.primary_provider;
  const isHf = provider === "huggingface";
  const tutorial = resource && isTutorialResource(item);
  const license = item.code_license || item.weights_license;
  const resolvedDomainId = item.domain_id || domainFor(c.taxonomy, item.node_id);
  const domainObj = resolvedDomainId ? c.taxonomy.domains.find((d) => d.id === resolvedDomainId) : null;
  const nodeObj = item.node_id ? c.taxonomy.nodes.find((n) => n.id === item.node_id) : null;

  async function toggle(action, active) {
    if (!c.requireLogin()) return;
    setBusy(true);
    try {
      await api(action === "follow" ? "/me/followed-topics/" + item.id : "/me/helpful-votes", {
        method: active ? "DELETE" : "PUT",
        body: action === "follow" ? void 0 : { kind: "topic", id: item.id }
      });
      state.reload();
      c.refresh();
    } catch (e) { c.toast(e.message); }
    finally { setBusy(false); }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      c.toast("链接已复制");
    } catch { c.toast("请复制地址栏中的链接"); }
  };

  const relatedLoading = !hasPreloadedRelated && related.loading;
  const relatedItems = hasPreloadedRelated ? item.related_discussions : (related.data?.items || []);
  const relatedCount = hasPreloadedRelated ? relatedItems.length : related.data ? relatedItems.length : (item.discussion_reference_count || 0);
  const hasUsage = Boolean(item.usage || item.github_readme?.use_cases?.length);
  const publishSolutionHref = queryPath("/publish", { domain: resolvedDomainId, node: item.node_id, resource: item.id, type: "solution" });

  const crumbs = [
    { label: "首页", href: "/" },
    resource
      ? (tutorial ? { label: "实战教程", href: "/tutorials" } : { label: "资源库", href: "/resources" })
      : { label: "方案讨论", href: "/topics" },
    domainObj && { label: labelOf(domainObj), href: "/domain/" + domainObj.id },
    nodeObj && { label: labelOf(nodeObj), href: "/node/" + nodeObj.id }
  ];

  return <div className="page-grid detail-grid">
    <div className="main-column">
      <Breadcrumbs items={crumbs} />
      {resource ? <>
        <section className="hg-detail-hero">
          <div className="hg-hero-top">
            <ResourceIcon item={item} large />
            <div className="min-w-0 hg-hero-info">
              <div className="article-kicker">
                <ProviderBadge provider={provider} />
                <span className="pill kind-resource">{resourceKinds[item.kind] || "开源项目"}</span>
                {tutorial && <span className="pill kind-tutorial">教程</span>}
                {item.archived && <span className="pill kind-archived">已归档</span>}
              </div>
              <h1>{item.name}</h1>
              {item.repo_full_name && <p className="hg-hero-slug">{item.repo_full_name}</p>}
            </div>
            <Bookmark kind={kind} id={item.id} />
          </div>
          {item.summary && <p className="hg-detail-summary">{item.summary}</p>}
          <div className="resource-primary-actions">
            {external && <a className="button primary" href={external.canonical_url} target="_blank" rel="noreferrer">{isHf ? "访问 Hugging Face" : "访问 GitHub 仓库"}<Icon name="external" size={14} /></a>}
            {item.homepage && <a className="button" href={item.homepage} target="_blank" rel="noreferrer">项目官网<Icon name="external" size={14} /></a>}
            <Link className="button" href={publishSolutionHref}>写一篇使用方案<Icon name="plus" size={14} /></Link>
          </div>
          <div className="hg-metrics-strip">
            <div className="hg-metric-cell">
              <span className="hg-metric-label">{isHf ? "托管平台" : "GitHub Stars"}</span>
              <strong className="hg-metric-val">
                {isHf ? "Hugging Face" : item.stars != null ? <>★ {item.stars.toLocaleString()}</> : "待同步"}
              </strong>
              {!isHf && item.star_delta_7d > 0 && <small className="hg-metric-delta">近 7 日 +{item.star_delta_7d.toLocaleString()}</small>}
            </div>
            <div className="hg-metric-cell">
              <span className="hg-metric-label">编程语言 / 协议</span>
              <strong className="hg-metric-val">
                {item.language ? <LanguageDot language={item.language} /> : (license || "未标注")}
              </strong>
              {item.language && license && <small>{license}</small>}
            </div>
            <div className="hg-metric-cell">
              <span className="hg-metric-label">{item.forks_count != null ? "Fork / 最近更新" : "最近更新"}</span>
              <strong className="hg-metric-val">
                {item.forks_count != null ? formatStars(item.forks_count) + " Forks" : <DateLabel value={item.repo_pushed_at || item.updated_at} />}
              </strong>
              {item.forks_count != null
                ? <small>更新于 <DateLabel value={item.repo_pushed_at || item.updated_at} /></small>
                : <small>收录于 <DateLabel value={item.published_at ?? item.created_at} /></small>}
            </div>
            <div className="hg-metric-cell">
              <span className="hg-metric-label">社区实践</span>
              <strong className="hg-metric-val">{relatedCount} 篇方案</strong>
              <small>{item.comment_count || 0} 交流 · {item.bookmark_count || 0} 收藏</small>
            </div>
          </div>
        </section>

        <nav className="tabs">
          {[
            ["overview", "项目介绍"],
            ["discussions", "关联方案 (" + relatedCount + ")"],
            ["comments", "使用交流 (" + (item.comment_count || 0) + ")"]
          ].map(([k, v]) => <button key={k} className={view === k ? "selected" : ""} onClick={() => setView(k)}>{v}</button>)}
        </nav>

        {view === "overview" && <div className="resource-overview">
          <h2>项目简介</h2>
          <Markdown text={item.github_readme?.introduction || item.summary || "项目资料正在整理。"} />
          {hasUsage && <>
            <h2>可以用来做什么</h2>
            {item.usage ? <Markdown text={item.usage} /> : <ul>{item.github_readme.use_cases.map((u) => <li key={u}>{u}</li>)}</ul>}
          </>}
          {item.requirements && <>
            <h2>使用条件与边界</h2>
            <Markdown text={item.requirements} />
          </>}
          {item.overview_markdown && <><h2>项目导读</h2><Markdown text={item.overview_markdown} /></>}
          {!item.usage && !item.overview_markdown && <div className="guide-missing-note">
            <div>
              <strong>中文实战接入指南待补充</strong>
              <p>当前展示为仓库同步简介。如果你在真实项目里接入过它，欢迎补充安装配置、支持环境或踩坑边界。</p>
            </div>
            <div className="guide-missing-actions">
              <Link className="button small primary" href={publishSolutionHref}>分享接入方案</Link>
              {external && <a className="button small" href={external.canonical_url} target="_blank" rel="noreferrer">查看原仓库 README<Icon name="external" size={13} /></a>}
            </div>
          </div>}

          <StarChart item={item} />

          <section className="embedded-solutions">
            <div className="section-title">
              <h2>围绕这个项目的方案与讨论 ({relatedCount})</h2>
              {relatedCount > 0 && <button className="text-button" onClick={() => setView("discussions")}>查看全部</button>}
            </div>
            {relatedLoading ? <p className="loading">正在加载关联方案…</p> : relatedItems.length > 0
              ? <div className="feed-list">{relatedItems.slice(0, 3).map((t) => <TopicRow item={t} key={t.id} />)}</div>
              : <p className="muted">还没有围绕这个项目的方案，<Link href={publishSolutionHref}>来分享第一篇用法</Link>。</p>}
          </section>

          <Report kind={kind} id={item.id} />
        </div>}

        {view === "discussions" && (relatedLoading ? <p className="loading">正在加载关联方案…</p> : related.error ? <Alert message={related.error} /> : relatedItems.length ? <div className="feed-list">{relatedItems.map((t) => <TopicRow item={t} key={t.id} />)}</div> : <Empty title="还没有相关方案" text="分享这个项目在你的任务中是怎样发挥作用的。" href={publishSolutionHref} />)}
        {view === "comments" && <Discussion {...{ kind, item, params }} />}
      </> : <article className="article">
        <div className="article-kicker">
          <span className={"pill kind-" + (item.content_type || "discussion")}>{contentTypes[item.content_type] || "讨论"}</span>
          {item.node_id && <Link className="node-badge" href={"/node/" + item.node_id}>{nameOf(c.taxonomy.nodes, item.node_id)}</Link>}
        </div>
        <h1>{item.title}</h1>
        <div className="article-author">
          <Link href={item.handle ? "/u/" + item.handle : "#"}><Avatar item={item} /></Link>
          <div>
            <strong><AuthorLink name={item.author} handle={item.handle} /></strong>
            <span><DateLabel value={item.published_at ?? item.created_at} /> · {item.reply_count} 条回复</span>
          </div>
          <Bookmark kind={kind} id={item.id} />
          {c.member?.id === item.author_id && <Link className="text-button" href={queryPath("/publish", { edit: item.id })}>编辑</Link>}
        </div>
        <div className="article-body"><Markdown text={item.body} /></div>
        {item.progress_note && <div className="article-note"><h3>后续反馈</h3><Markdown text={item.progress_note} /></div>}
        {item.resources?.length > 0 && <>
          <div className="section-title"><h2>文中涉及的开源项目 ({item.resources.length})</h2></div>
          <Resources items={item.resources} list />
        </>}
        <div className="article-bottom">
          <button className={"button" + (state.data?.helpful ? " selected" : "")} disabled={busy} onClick={() => toggle("helpful", state.data?.helpful)}>
            <Icon name="thumb" size={15} />有帮助 {item.helpful_count || 0}
          </button>
          <button className="button" disabled={busy} onClick={() => toggle("follow", state.data?.followed)}>
            {state.data?.followed ? "已关注讨论" : "关注讨论"}
          </button>
          <button className="text-button" onClick={copy}>复制链接</button>
          <Report kind={kind} id={item.id} />
        </div>
        <Discussion {...{ kind, item, params }} />
      </article>}
    </div>

    <aside className="right-rail">
      {resource ? <section className="rail-card hg-repo-card">
        <h3>项目档案</h3>
        <dl className="hg-kv">
          {provider && <div><dt>来源平台</dt><dd>{isHf ? "Hugging Face" : "GitHub"}</dd></div>}
          {item.repo_full_name && <div><dt>仓库地址</dt><dd className="mono">{item.repo_full_name}</dd></div>}
          {item.language && <div><dt>主语言</dt><dd><LanguageDot language={item.language} /></dd></div>}
          {license && <div><dt>开源协议</dt><dd>{license}</dd></div>}
          {item.author && <div><dt>推荐者</dt><dd><AuthorLink name={item.author} handle={item.author_handle} /></dd></div>}
          <div><dt>收录日期</dt><dd><DateLabel value={item.published_at ?? item.created_at} /></dd></div>
          {item.stars_observed_at && <div><dt>Star 同步</dt><dd><DateLabel value={item.stars_observed_at} /></dd></div>}
        </dl>
        {item.node_id && <div className="hg-rail-nodes">
          <Link className="related-node" href={"/node/" + item.node_id}>{nameOf(c.taxonomy.nodes, item.node_id)}<Icon name="chevron" size={13} /></Link>
          {item.node_ids?.filter((n) => n !== item.node_id).map((n) => <Link className="related-node" key={n} href={"/node/" + n}>{nameOf(c.taxonomy.nodes, n)}<Icon name="chevron" size={13} /></Link>)}
        </div>}
        {item.tags?.length > 0 && <div className="tags">
          {item.tags.map((t) => <Link className="tag" key={t.domain_id + ":" + t.tag_id} href={queryPath("/resources", { domain: t.domain_id, tag: t.tag_id })}>#{t.name}</Link>)}
        </div>}
      </section> : <section className="rail-card">
        <h3>围绕这个主题</h3>
        <p>{contentTypes[item.content_type]}</p>
        {item.node_id && <Link className="related-node" href={"/node/" + item.node_id}>{nameOf(c.taxonomy.nodes, item.node_id)}<Icon name="chevron" size={13} /></Link>}
        <p className="muted">发布于 <DateLabel value={item.published_at ?? item.created_at} /></p>
        <p className="muted">更新于 <DateLabel value={item.updated_at} /></p>
      </section>}
      <section className="rail-card">
        <h3>把经验留给下一位实践者</h3>
        <p>写清适用场景、环境与成本，也说说过程中踩过的坑。</p>
        <Link className="text-button" href={queryPath("/publish", { domain: resolvedDomainId, node: item.node_id })}>发布方案或提问<Icon name="arrow" size={14} /></Link>
      </section>
    </aside>
  </div>;
}

export {
  Detail
};
