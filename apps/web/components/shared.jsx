"use client";
import Link from "../lib/navigation.jsx";
import { createContext, useContext, useEffect, useState } from "react";
import { queryPath, resourceKinds, contentTypes } from "@cnmcp/contracts";
import { api } from "../lib/client.mjs";
const CommunityContext = createContext(null);
const useCommunity = () => useContext(CommunityContext);
const nameOf = (items, id) => items.find((i) => i.id === id)?.name || id || "";
const nodesFor = (tax, d) => tax.nodes.filter((n) => !d || tax.domain_nodes.some((p) => p.domain_id === d && p.node_id === n.id));
const domainFor = (tax, n) => tax.domain_nodes.find((p) => p.node_id === n)?.domain_id;
const domainIcons = { agents: "bot", coding: "code", image: "image", video: "video", audio: "audio", knowledge: "book", models: "box", applications: "briefcase" };
const paths = { home: "m3 10 9-7 9 7v11h-6v-7H9v7H3Z", search: "m21 21-5-5M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16", plus: "M12 5v14M5 12h14", arrow: "M5 12h14m-5-5 5 5-5 5", chevron: "m9 5 7 7-7 7", down: "m6 9 6 6 6-6", menu: "M3 6h18M3 12h18M3 18h18", close: "m6 6 12 12M6 18 18 6", bell: "M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10M10 21h4", bookmark: "M6 3h12v18l-6-4-6 4Z", message: "M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4Z", link: "m10 13 4-4m-6 7-2 2a4 4 0 0 1-6-6l4-4m12 8 2-2a4 4 0 0 0-6-6l-4 4", star: "m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z", book: "M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3ZM12 6v15", code: "m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18", image: "M3 3h18v18H3ZM3 17l6-6 4 4 3-3 5 5M8 7h.01", video: "M3 5h12v14H3Zm12 5 6-4v12l-6-4", audio: "M4 10v4m4-8v12m4-16v20m4-16v12m4-8v4", box: "m12 2 10 5v10l-10 5-10-5V7Zm0 10v10M2 7l10 5 10-5M7 4l10 5", briefcase: "M8 7V3h8v4M3 7h18v14H3Zm0 6h18m-11 0v3h4v-3", bot: "M5 7h14v13H5ZM12 3v4M2 11v5m20-5v5M9 11v2m6-2v2m-6 3h6", plug: "M8 3v6m8-6v6M5 9h14v4a7 7 0 0 1-14 0Zm7 11v3", grid: "M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z", check: "m4 12 5 5L20 6", external: "M14 3h7v7m0-7L10 14M10 3H3v18h18v-7", thumb: "M7 10v11H2V10Zm0 0 6-8 3 2-2 6h6l2 3-3 8H7" };
function Icon({ name = "grid", size = 19, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name] || paths.grid} /></svg>;
}
function Avatar({ item = {}, small = false }) {
  const [failed, setFailed] = useState(false);
  return item.avatar_url && !failed ? <img className={"avatar" + (small ? " small" : "")} src={item.avatar_url} alt="" onError={() => setFailed(true)} /> : <span className={"avatar fallback" + (small ? " small" : "")} aria-hidden="true">{(item.author || item.display_name || "C").slice(0, 1)}</span>;
}
function ResourceIcon({ item, small = false }) {
  const [failed, setFailed] = useState(false);
  return item.avatar_url && !failed ? <img className={"resource-icon" + (small ? " small" : "")} src={item.avatar_url} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span className={"resource-icon" + (small ? " small" : "")}><Icon name="box" /></span>;
}
function DateLabel({ value }) {
  return value ? <time dateTime={new Date(value * 1e3).toISOString()}>{new Date(value * 1e3).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</time> : null;
}
function Empty({ title = "\u8FD9\u91CC\u8FD8\u6CA1\u6709\u5185\u5BB9", text = "\u4ECE\u4E00\u4E2A\u5177\u4F53\u95EE\u9898\u6216\u4E00\u6B21\u5B9E\u8DF5\u5F00\u59CB\u3002", href = "/publish", action = "\u53D1\u8D77\u8BA8\u8BBA" }) {
  return <div className="empty"><Icon name="message" size={30} /><h3>{title}</h3><p>{text}</p>{href && <Link className="button" href={href}>{action}<Icon name="arrow" size={15} /></Link>}</div>;
}
function Alert({ message }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null;
}
function useRemote(path, enabled = true) {
  const [state, set] = useState({ loading: enabled, data: null, error: "" });
  const [tick, bump] = useState(0);
  useEffect(() => {
    if (!enabled) {
      set({ loading: false, data: null, error: "" });
      return;
    }
    const controller = new AbortController();
    set({ loading: true, data: null, error: "" });
    api(path, { signal: controller.signal }).then((data) => set({ loading: false, data, error: "" })).catch((e) => {
      if (!controller.signal.aborted) set({ loading: false, data: null, error: e.message, status: e.status });
    });
    return () => controller.abort();
  }, [path, enabled, tick]);
  return { ...state, reload: () => bump((t) => t + 1) };
}
function Bookmark({ kind, id, initial = false }) {
  const c = useCommunity();
  const state = useRemote(queryPath("/me/state", { kind, id }), !!c.member);
  const [busy, setBusy] = useState(false);
  const active = state.data?.bookmarked ?? initial;
  return <button className={"icon-button bookmark" + (active ? " on" : "")} title={active ? "\u53D6\u6D88\u6536\u85CF" : "\u6536\u85CF"} aria-label={active ? "\u53D6\u6D88\u6536\u85CF" : "\u6536\u85CF"} disabled={busy} onClick={async () => {
    if (!c.requireLogin()) return;
    setBusy(true);
    try {
      await api("/me/bookmarks", { method: active ? "DELETE" : "PUT", body: { kind, id } });
      state.reload();
      c.toast(active ? "\u5DF2\u53D6\u6D88\u6536\u85CF" : "\u5DF2\u6536\u85CF");
    } catch (e) {
      c.toast(e.message);
    } finally {
      setBusy(false);
    }
  }}><Icon name="bookmark" size={17} /></button>;
}
function TopicRow({ item }) {
  const { taxonomy } = useCommunity();
  return <article className="topic-row"><Link className="avatar-link" href={"/topic/" + item.id}><Avatar item={item} /></Link><div className="topic-row-main"><div className="topic-row-title"><Link href={"/topic/" + item.id}>{item.title}</Link><span className="pill">{contentTypes[item.content_type] || "\u8BA8\u8BBA"}</span></div><div className="meta"><span>{item.author}</span><span>·</span><DateLabel value={item.published_at ?? item.created_at} /><span>·</span><Link href={"/node/" + item.node_id}>{nameOf(taxonomy.nodes, item.node_id)}</Link></div><p className="topic-summary">{item.body?.replace(/[#*`>]/g, "").slice(0, 220)}</p>{item.resources?.length > 0 && <div className="resource-links"><Icon name="link" size={13} />相关资源：{item.resources.map((r) => <Link className="resource-chip" key={r.id} href={"/resource/" + r.id}>{r.name}</Link>)}</div>}</div><Link className="reply-count" href={"/topic/" + item.id + "#replies"} aria-label={(item.reply_count || 0) + " \u6761\u56DE\u590D"}><Icon name="message" size={16} />{item.reply_count || 0}</Link></article>;
}
function ResourceCard({ item }) {
  return <article className="resource-card"><div className="resource-card-heading"><ResourceIcon item={item} /><div><h3><Link href={"/resource/" + item.id}>{item.name}</Link></h3></div><Icon name="chevron" size={15} /></div><p>{item.summary || "\u67E5\u770B\u9879\u76EE\u4ECB\u7ECD\u4E0E\u793E\u533A\u8BA8\u8BBA\u3002"}</p><div className="resource-card-bottom"><div className="tags"><span className="tag">{resourceKinds[item.kind]}</span>{item.stars != null && <span className="tag">☆ {item.stars.toLocaleString()}</span>}</div><Bookmark kind="resource" id={item.id} /></div></article>;
}
function Resources({ items = [], three = false }) {
  return <div className={"resource-grid" + (three ? " three" : "")}>{items.map((r) => <ResourceCard key={r.id} item={r} />)}</div>;
}
function safeHref(value) {
  if (/^\/(?!\/)/.test(value) && !/[\\\u0000-\u001f]/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
function inline(source) {
  const pieces = [];
  let cursor = 0;
  const pattern = /\[([^\]]+)\]\(([^\s)]+)\)|`([^`\n]+)`|\*\*([^*]+)\*\*|(https:\/\/[^\s<>）)\]，。；！？]+)/g;
  for (const match of source.matchAll(pattern)) {
    pieces.push(source.slice(cursor, match.index));
    const [, label, url, code, bold, raw] = match;
    const href = url || raw ? safeHref((url || raw).replace(/[.,;]+$/, "")) : null;
    pieces.push(href ? <a key={match.index} href={href} rel="ugc noreferrer">{label || raw}</a> : code ? <code key={match.index}>{code}</code> : bold ? <strong key={match.index}>{bold}</strong> : match[0]);
    cursor = match.index + match[0].length;
  }
  pieces.push(source.slice(cursor));
  return pieces;
}
function Markdown({ text = "" }) {
  const sections = text.split(/(^```[^\n]*\n[\s\S]*?^```\s*$)/m);
  return <div className="prose">{sections.flatMap((section, group) => {
    if (section.startsWith("```")) return <pre key={group}><code>{section.replace(/^```[^\n]*\n|\n```\s*$/g, "")}</code></pre>;
    return section.trim().split(/\n\s*\n/).filter(Boolean).map((block, index) => {
      const key = group + ":" + index;
      if (/^#{1,3} /.test(block)) return <h3 key={key}>{inline(block.replace(/^#{1,3} /, ""))}</h3>;
      const lines = block.split("\n");
      if (lines.every((line) => /^[-*] /.test(line))) return <ul key={key}>
        {lines.map((line, i) => <li key={i}>{inline(line.slice(2))}</li>)}</ul>;
      if (lines.every((line) => /^\d+\. /.test(line))) return <ol key={key}>
        {lines.map((line, i) => <li key={i}>{inline(line.replace(/^\d+\. /, ""))}</li>)}</ol>;
      if (lines.every((line) => /^> /.test(line))) return <blockquote key={key}>{inline(lines.map((line) => line.slice(2)).join("\n"))}</blockquote>;
      return <p key={key}>{inline(block)}</p>;
    });
  })}</div>;
}
export {
  Alert,
  Avatar,
  Bookmark,
  CommunityContext,
  DateLabel,
  Empty,
  Icon,
  Link,
  Markdown,
  ResourceCard,
  ResourceIcon,
  Resources,
  TopicRow,
  contentTypes,
  domainFor,
  domainIcons,
  nameOf,
  nodesFor,
  queryPath,
  resourceKinds,
  useCommunity,
  useRemote
};
