"use client";
import { useState } from "react";
import { api } from "../lib/client.mjs";
import { Link, Icon, Avatar, ResourceIcon, Resources, TopicRow, Markdown, Bookmark, DateLabel, Alert, Empty, contentTypes, resourceKinds, useCommunity, useRemote, queryPath, nameOf } from "./shared.jsx";
function Discussion({ kind, item, params }) {
  const c = useCommunity(), topic = kind === "topic", rows = topic ? item.replies : item.comments;
  const [body, setBody] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false), [quote, setQuote] = useState(null);
  const state = useRemote(queryPath("/me/state", { kind, id: item.id }), !!c.member);
  async function send(e) {
    e.preventDefault();
    if (!c.requireLogin()) return;
    if (!body.trim()) return setError("\u8BF7\u5199\u4E0B\u4F60\u7684\u56DE\u590D\u3002");
    setBusy(true);
    setError("");
    try {
      await api("/" + kind + "s/" + item.id + (topic ? "/replies" : "/comments"), { method: "POST", body: { body, quoteId: quote?.id }, requestKey: crypto.randomUUID() });
      setBody("");
      setQuote(null);
      c.refresh();
      c.toast(topic ? "\u56DE\u590D\u5DF2\u53D1\u5E03" : "\u8BC4\u8BBA\u5DF2\u53D1\u5E03");
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  async function vote(row) {
    if (!c.requireLogin()) return;
    try {
      await api("/me/helpful-votes", { method: state.data?.voted.includes(row.id) ? "DELETE" : "PUT", body: { kind: topic ? "reply" : "comment", id: row.id } });
      state.reload();
      c.refresh();
    } catch (e) {
      c.toast(e.message);
    }
  }
  return <section className="discussion-section" id="replies"><div className="section-title"><h2>{topic ? "\u8BA8\u8BBA\u4E0E\u56DE\u590D" : "\u4F7F\u7528\u4EA4\u6D41"} <span>· {topic ? item.reply_count : item.comment_count}</span></h2></div><form className="reply-composer" onSubmit={send}><Avatar item={c.member || {}} /><div className="reply-input-area">{quote && <div className="quote-note">回复 {quote.author}<button type="button" onClick={() => setQuote(null)}>取消</button></div>}<textarea aria-label={topic ? "\u5199\u4E0B\u56DE\u590D" : "\u5199\u4E0B\u8BC4\u8BBA"} placeholder="分享你的方法、经验，或继续追问…" value={body} onChange={(e) => setBody(e.target.value)} maxLength={4e3} rows={4} /><div className="reply-submit"><span>围绕具体问题交流，让下一位实践者少走一步弯路。</span><button className="button primary" disabled={busy}>{busy ? "\u6B63\u5728\u53D1\u5E03\u2026" : topic ? "\u53D1\u5E03\u56DE\u590D" : "\u53D1\u5E03\u8BC4\u8BBA"}</button></div><Alert message={error} />{!c.member && c.ready && <p className="muted"><Link href={c.login}>使用 GitHub 登录后参与讨论</Link></p>}</div></form>{rows?.map((row) => <article className="reply" key={row.id}><Avatar item={row} /><div className="reply-content"><div className="reply-author"><strong>{row.author}</strong><DateLabel value={row.created_at} /></div>{row.quote_reply_id && <p className="quote-note">引用了本页的一条回复</p>}<Markdown text={row.body} /><div className="reply-actions"><button className="text-button" onClick={() => {
    setQuote(row);
    document.getElementById("replies")?.scrollIntoView({ behavior: "smooth" });
  }}>回复</button><button className="text-button" aria-pressed={state.data?.voted.includes(row.id) || false} onClick={() => vote(row)}><Icon name="thumb" size={13} />有帮助 {row.helpful_count || 0}</button></div></div></article>)}{item.nextPage && <Link className="button" href={queryPath("/" + kind + "/" + item.id, { page: item.nextPage })}>下一页回复</Link>}</section>;
}
function StarChart({ item }) {
  const rows = item.star_history || [];
  if (!item.stars_source_url) return null;
  if (rows.length < 2) return <figure className="star-chart"><h3>GitHub Star 趋势</h3><p className="muted">{rows.length ? "\u5DF2\u8BB0\u5F55\u9996\u4E2A\u89C2\u6D4B\u70B9\uFF0C\u7EE7\u7EED\u79EF\u7D2F\u540E\u5C55\u793A\u8D8B\u52BF\u3002" : "\u6682\u65E0\u89C2\u6D4B\u6570\u636E\uFF0C\u7B49\u5F85\u9879\u76EE\u8D44\u6599\u540C\u6B65\u3002"}</p></figure>;
  const min = Math.min(...rows.map((r) => r.stars)), max = Math.max(...rows.map((r) => r.stars)), range = max - min || 1;
  const pts = rows.map((r, i) => `${40 + i / (rows.length - 1) * 640},${155 - (r.stars - min) / range * 120}`).join(" ");
  return <figure className="star-chart"><div className="section-title"><h3>GitHub Star 趋势</h3><span>{item.stars?.toLocaleString()} Stars</span></div><svg viewBox="0 0 720 195" role="img" aria-label="最近观测的 GitHub Star 趋势"><path d="M40 35H680M40 95H680M40 155H680" stroke="#e6ebe8" /><polyline points={pts} fill="none" stroke="#1e7953" strokeWidth="3" /><text x="40" y="185" fontSize="12" fill="#77857b">{new Date(rows[0].observed_at * 1e3).toLocaleDateString("zh-CN")}</text><text x="680" y="185" textAnchor="end" fontSize="12" fill="#77857b">{new Date(rows.at(-1).observed_at * 1e3).toLocaleDateString("zh-CN")}</text></svg><figcaption>来自项目的真实每日观测记录；没有观测的日期不补造数据。</figcaption></figure>;
}
function Report({ kind, id }) {
  const c = useCommunity();
  const [open, setOpen] = useState(false), [reason, setReason] = useState("inaccurate"), [detail, setDetail] = useState(""), [error, setError] = useState("");
  return <><button className="text-button muted" onClick={() => {
    if (c.requireLogin()) setOpen(!open);
  }}>反馈内容问题</button>{open && <form className="report-form" onSubmit={async (e) => {
    e.preventDefault();
    try {
      await api("/reports", { method: "POST", body: { kind, id, reason, detail }, requestKey: crypto.randomUUID() });
      setOpen(false);
      c.toast("\u53CD\u9988\u5DF2\u63D0\u4EA4");
    } catch (e2) {
      setError(e2.message);
    }
  }}><label>问题类型<select value={reason} onChange={(e) => setReason(e.target.value)}>{[["inaccurate", "\u8D44\u6599\u4E0D\u51C6\u786E"], ["spam", "\u5783\u573E\u63A8\u5E7F"], ["off_topic", "\u4E0D\u76F8\u5173\u5185\u5BB9"], ["sensitive", "\u654F\u611F\u4FE1\u606F"], ["other", "\u5176\u4ED6\u95EE\u9898"]].map(([k, v]) => <option value={k} key={k}>{v}</option>)}</select></label><textarea aria-label="反馈说明" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={2e3} placeholder="补充说明（可选）" /><Alert message={error} /><button className="button">提交反馈</button></form>}</>;
}
function Detail({ kind, item, params }) {
  const c = useCommunity(), resource = kind === "resource";
  const [view, setView] = useState("overview"), [busy, setBusy] = useState(false);
  const state = useRemote(queryPath("/me/state", { kind, id: item.id }), !!c.member);
  const related = useRemote("/resources/" + item.id + "/discussions", resource);
  const external = item.sources?.find((s) => s.provider === "github") || item.sources?.[0];
  async function toggle(action, active) {
    if (!c.requireLogin()) return;
    setBusy(true);
    try {
      await api(action === "follow" ? "/me/followed-topics/" + item.id : "/me/helpful-votes", { method: active ? "DELETE" : "PUT", body: action === "follow" ? void 0 : { kind: "topic", id: item.id } });
      state.reload();
      c.refresh();
    } catch (e) {
      c.toast(e.message);
    } finally {
      setBusy(false);
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      c.toast("\u94FE\u63A5\u5DF2\u590D\u5236");
    } catch {
      c.toast("\u8BF7\u590D\u5236\u5730\u5740\u680F\u4E2D\u7684\u94FE\u63A5");
    }
  };
  return <div className="page-grid detail-grid"><div className="main-column">{resource ? <><div className="resource-detail-header"><ResourceIcon item={item} /><div><div className="eyebrow">社区资源 · {resourceKinds[item.kind]}</div><h1>{item.name}</h1><p>{item.summary}</p></div><Bookmark kind={kind} id={item.id} /></div><div className="resource-primary-actions">{external && <a className="button primary" href={external.canonical_url} target="_blank" rel="noreferrer">访问项目<Icon name="external" size={15} /></a>}<Link className="button" href={queryPath("/publish", { domain: item.domain_id, node: item.node_id, resource: item.id })}>分享使用方案<Icon name="plus" size={15} /></Link><span className="resource-star">☆ {item.stars == null ? "Star \u5F85\u540C\u6B65" : item.stars.toLocaleString()}</span></div><nav className="tabs">{[["overview", "\u8D44\u6E90\u6982\u89C8"], ["discussions", "\u5173\u8054\u65B9\u6848"], ["comments", "\u4F7F\u7528\u4EA4\u6D41"]].map(([k, v]) => <button key={k} className={view === k ? "selected" : ""} onClick={() => setView(k)}>{v}</button>)}</nav>{view === "overview" && <div className="resource-overview"><h2>资源简介</h2><p>{item.github_readme?.introduction || item.summary || "\u9879\u76EE\u8D44\u6599\u6B63\u5728\u6574\u7406\u3002"}</p><h2>可以用来做什么</h2>{item.usage ? <Markdown text={item.usage} /> : item.github_readme?.use_cases?.length ? <ul>{item.github_readme.use_cases.map((u) => <li key={u}>{u}</li>)}</ul> : <p className="muted">尚未补充具体用途，可查看项目说明。</p>}<h2>使用条件</h2><p>{item.requirements || "\u8BF7\u4EE5\u539F\u9879\u76EE\u7684\u73AF\u5883\u3001\u8D39\u7528\u4E0E\u8BB8\u53EF\u8981\u6C42\u4E3A\u51C6\u3002"}</p>{item.overview_markdown && <><h2>项目导读</h2><Markdown text={item.overview_markdown} /></>}<StarChart item={item} /><Report kind={kind} id={item.id} /></div>}{view === "discussions" && (related.loading ? <p className="loading">正在加载关联方案…</p> : related.error ? <Alert message={related.error} /> : related.data?.items.length ? related.data.items.map((t) => <TopicRow item={t} key={t.id} />) : <Empty title="还没有相关方案" text="分享这个资源在你的任务中是怎样发挥作用的。" href={queryPath("/publish", { domain: item.domain_id, node: item.node_id, resource: item.id })} />)}{view === "comments" && <Discussion {...{ kind, item, params }} />}</> : <article className="article"><div className="article-kicker"><span className="pill">{contentTypes[item.content_type] || "\u8BA8\u8BBA"}</span><Link href={"/node/" + item.node_id}>{nameOf(c.taxonomy.nodes, item.node_id)}</Link></div><h1>{item.title}</h1><div className="article-author"><Avatar item={item} /><div><strong>{item.author}</strong><span><DateLabel value={item.published_at ?? item.created_at} /> · {item.reply_count} 条回复</span></div><Bookmark kind={kind} id={item.id} />{c.member?.id === item.author_id && <Link className="text-button" href={queryPath("/publish", { edit: item.id })}>编辑</Link>}</div><div className="article-body"><Markdown text={item.body} /></div>{item.progress_note && <div className="article-note"><h3>后续反馈</h3><Markdown text={item.progress_note} /></div>}{item.resources?.length > 0 && <><div className="section-title"><h2>这篇讨论用到的资源</h2></div><Resources items={item.resources} /></>}<div className="article-bottom"><button className={"button" + (state.data?.helpful ? " selected" : "")} disabled={busy} onClick={() => toggle("helpful", state.data?.helpful)}><Icon name="thumb" size={16} />有帮助 {item.helpful_count || 0}</button><button className="button" disabled={busy} onClick={() => toggle("follow", state.data?.followed)}>{state.data?.followed ? "\u5DF2\u5173\u6CE8\u8BA8\u8BBA" : "\u5173\u6CE8\u8BA8\u8BBA"}</button><button className="text-button" onClick={copy}>复制链接</button><Report kind={kind} id={item.id} /></div><Discussion {...{ kind, item, params }} /></article>}</div><aside className="right-rail"><section><h3>{resource ? "\u8D44\u6E90\u4FE1\u606F" : "\u56F4\u7ED5\u8FD9\u4E2A\u4E3B\u9898"}</h3><p>{resource ? resourceKinds[item.kind] : contentTypes[item.content_type]}</p>{item.node_id && <Link className="related-node" href={"/node/" + item.node_id}>{nameOf(c.taxonomy.nodes, item.node_id)}<Icon name="chevron" size={13} /></Link>}{resource && item.node_ids?.filter((n) => n !== item.node_id).map((n) => <Link className="related-node" key={n} href={"/node/" + n}>{nameOf(c.taxonomy.nodes, n)}<Icon name="chevron" size={13} /></Link>)}<p className="muted">发布于 <DateLabel value={item.published_at ?? item.created_at} /></p><p className="muted">更新于 <DateLabel value={item.updated_at} /></p>{item.tags?.length > 0 && <div className="tags">{item.tags.map((t) => <span className="tag" key={t.domain_id + ":" + t.tag_id}>{t.name}</span>)}</div>}</section><section><h3>把经验留给下一位实践者</h3><p>写清目标和条件，也说说过程中遇到的问题。</p><Link className="text-button" href={queryPath("/publish", { domain: item.domain_id, node: item.node_id })}>分享实践<Icon name="arrow" size={14} /></Link></section></aside></div>;
}
export {
  Detail
};
