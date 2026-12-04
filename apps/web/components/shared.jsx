"use client";
import Link from "../lib/navigation.jsx";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { queryPath, resourceKinds, resourceProviders, contentTypes } from "@cnmcp/contracts";
import { api } from "../lib/client.mjs";
import { Markdown } from "./markdown.jsx";

const CommunityContext = createContext(null);
const useCommunity = () => useContext(CommunityContext);
const labelOf = (item) => item?.discussion_label || item?.name || "";
const nameOf = (items = [], id) => {
  const found = items.find((i) => i.id === id);
  return labelOf(found) || id || "";
};
const rawNameOf = nameOf;
const nodesFor = (tax, d) => (tax?.nodes || []).filter((n) => !d || (tax?.domain_nodes || []).some((p) => p.domain_id === d && p.node_id === n.id));
const orderedNodesFor = (tax, domainId) => {
  const rank = (n) => n.scope === "both" ? 0 : (n.scope === "tutorial" || n.id.endsWith("-tutorials")) ? 2 : 1;
  return [...nodesFor(tax, domainId)].sort((a, b) => rank(a) - rank(b) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
};
const domainFor = (tax, n) => (tax?.domain_nodes || []).find((p) => p.node_id === n)?.domain_id;
const allOrderedDomains = (tax) => {
  const focus = discussionDomainsFor(tax);
  const rest = (tax?.domains || []).filter((d) => !focus.some((f) => f.id === d.id));
  return [...focus, ...rest];
};
const discussionDomainsFor = (tax) => {
  const enabled = (tax?.domains || []).filter((d) => d.discussion_enabled === 1);
  if (!enabled.length) return tax?.domains || [];
  return [...enabled].sort((a, b) => (a.discussion_order ?? 100) - (b.discussion_order ?? 100));
};
const discussionNodesFor = (tax, domainId) => {
  const list = nodesFor(tax, domainId);
  const focused = list.filter((n) => n.scope === "both");
  if (focused.length) return focused;
  const nonTutorial = list.filter((n) => !n.id.endsWith("-tutorials"));
  return nonTutorial.length ? nonTutorial : list;
};

const isTutorialResource = (item = {}) => {
  if (typeof item.node_id === "string" && item.node_id.endsWith("-tutorials")) return true;
  if ((item.node_ids || []).some((n) => typeof n === "string" && n.endsWith("-tutorials"))) return true;
  return (item.tags || []).some((t) => /教程|tutorial/i.test(t?.name || ""));
};

const formatStars = (n) => {
  if (n == null) return null;
  if (n >= 100000) return Math.round(n / 1000) + "k";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
};

const LANGUAGE_COLORS = {
  Python: "#3572A5",
  TypeScript: "#3178C6",
  JavaScript: "#f1e05a",
  Rust: "#dea584",
  Go: "#00ADD8",
  "C++": "#f34b7d",
  C: "#555555",
  Java: "#b07219",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Shell: "#89e051",
  Vue: "#41b883",
  "Jupyter Notebook": "#DA5B0B",
  HTML: "#e34c26",
  CSS: "#563d7c",
  "C#": "#178600",
  Dart: "#00B4AB",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Lua: "#000080",
  Zig: "#ec915c"
};

const domainIcons = { agents: "bot", coding: "code", image: "image", video: "video", audio: "audio", knowledge: "book", models: "box", applications: "briefcase" };
const paths = {
  home: "m3 10 9-7 9 7v11h-6v-7H9v7H3Z",
  search: "m21 21-5-5M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16",
  plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  chevron: "m9 5 7 7-7 7",
  down: "m6 9 6 6 6-6",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "m6 6 12 12M6 18 18 6",
  bell: "M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10M10 21h4",
  bookmark: "M6 3h12v18l-6-4-6 4Z",
  message: "M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4Z",
  link: "m10 13 4-4m-6 7-2 2a4 4 0 0 1-6-6l4-4m12 8 2-2a4 4 0 0 0-6-6l-4 4",
  star: "m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",
  book: "M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3ZM12 6v15",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18",
  image: "M3 3h18v18H3ZM3 17l6-6 4 4 3-3 5 5M8 7h.01",
  video: "M3 5h12v14H3Zm12 5 6-4v12l-6-4",
  audio: "M4 10v4m4-8v12m4-16v20m4-16v12m4-8v4",
  box: "m12 2 10 5v10l-10 5-10-5V7Zm0 10v10M2 7l10 5 10-5M7 4l10 5",
  briefcase: "M8 7V3h8v4M3 7h18v14H3Zm0 6h18m-11 0v3h4v-3",
  bot: "M5 7h14v13H5ZM12 3v4M2 11v5m20-5v5M9 11v2m6-2v2m-6 3h6",
  plug: "M8 3v6m8-6v6M5 9h14v4a7 7 0 0 1-14 0Zm7 11v3",
  grid: "M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z",
  check: "m4 12 5 5L20 6",
  external: "M14 3h7v7m0-7L10 14M10 3H3v18h18v-7",
  thumb: "M7 10v11H2V10Zm0 0 6-8 3 2-2 6h6l2 3-3 8H7",
  fork: "M7 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 9v6m10-6c0 3-3 3-10 3",
  scale: "M12 3v18M4 7h16M6 7l-3 7h6Zm12 0-3 7h6Z"
};

function Icon({ name = "grid", size = 18, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name] || paths.grid} /></svg>;
}

function LanguageDot({ language }) {
  if (!language) return null;
  const color = LANGUAGE_COLORS[language] || "#6e7781";
  return <span className="lang-badge"><i className="lang-dot" style={{ background: color }} />{language}</span>;
}

function ProviderBadge({ provider }) {
  if (!provider) return null;
  const isHf = provider === "huggingface";
  return <span className={"provider-badge " + (isHf ? "hf" : "gh")}>{isHf ? "Hugging Face" : "GitHub"}</span>;
}

function Avatar({ item = {}, small = false }) {
  const [failed, setFailed] = useState(false);
  const img = useRef(null);
  useEffect(() => {
    if (img.current && img.current.complete && img.current.naturalWidth === 0) setFailed(true);
  }, [item.avatar_url]);
  const initial = (item.author || item.display_name || item.handle || "C").slice(0, 1);
  return item.avatar_url && !failed
    ? <img ref={img} className={"avatar" + (small ? " small" : "")} src={item.avatar_url} alt="" onError={() => setFailed(true)} />
    : <span className={"avatar fallback" + (small ? " small" : "")} aria-hidden="true">{initial}</span>;
}

function ResourceIcon({ item, small = false, large = false }) {
  const [failed, setFailed] = useState(false);
  const img = useRef(null);
  useEffect(() => {
    if (img.current && img.current.complete && img.current.naturalWidth === 0) setFailed(true);
  }, [item.avatar_url]);
  const sizeClass = large ? " large" : small ? " small" : "";
  const isHf = item.primary_provider === "huggingface";
  return item.avatar_url && !failed
    ? <img ref={img} className={"resource-icon" + sizeClass} src={item.avatar_url} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <span className={"resource-icon fallback-mark" + (isHf ? " hf-mark" : "") + sizeClass}>{isHf ? "HF" : (item.name || "R").slice(0, 2).toUpperCase()}</span>;
}

function DateLabel({ value }) {
  if (!value) return null;
  const ms = typeof value === "number" ? value * 1e3 : Date.parse(value);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);
  return <time dateTime={d.toISOString()}>{d.toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</time>;
}

function Empty({ title = "这里还没有内容", text = "从一个具体问题或一次真实实践开始。", href = "/publish", action = "发布内容" }) {
  return <div className="empty"><Icon name="message" size={28} /><h3>{title}</h3><p>{text}</p>{href && <Link className="button" href={href}>{action}<Icon name="arrow" size={14} /></Link>}</div>;
}

function Alert({ message }) {
  return message ? <p className="field-error" role="alert">{message}</p> : null;
}

function Breadcrumbs({ items = [] }) {
  const valid = items.filter((item) => item && item.label);
  if (!valid.length) return null;
  return <nav className="breadcrumb" aria-label="面包屑导航">
    {valid.map((item, idx) => {
      const last = idx === valid.length - 1;
      return <span className="crumb-item" key={(item.href || item.label) + ":" + idx}>
        {idx > 0 && <Icon name="chevron" size={12} className="crumb-sep" />}
        {item.href && !item.current
          ? <Link href={item.href}>{item.label}</Link>
          : <span className="crumb-current" aria-current={last ? "page" : void 0}>{item.label}</span>}
      </span>;
    })}
  </nav>;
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
  return <button className={"icon-button bookmark" + (active ? " on" : "")} title={active ? "取消收藏" : "收藏"} aria-label={active ? "取消收藏" : "收藏"} disabled={busy} onClick={async () => {
    if (!c.requireLogin()) return;
    setBusy(true);
    try {
      await api("/me/bookmarks", { method: active ? "DELETE" : "PUT", body: { kind, id } });
      state.reload();
      c.toast(active ? "已取消收藏" : "已收藏");
    } catch (e) {
      c.toast(e.message);
    } finally {
      setBusy(false);
    }
  }}><Icon name="bookmark" size={16} /></button>;
}

function AuthorLink({ name, handle }) {
  return handle ? <Link className="author-link" href={"/u/" + handle}>{name || handle}</Link> : <span>{name}</span>;
}

function TopicRow({ item }) {
  const { taxonomy } = useCommunity();
  const summary = item.excerpt || item.body?.replace(/[#*`>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
  const replies = item.reply_count || 0;
  return <article className="feed-row topic-row">
    <Link className="avatar-link" href={item.handle ? "/u/" + item.handle : "/topic/" + item.id}><Avatar item={item} /></Link>
    <div className="topic-row-main">
      <div className="topic-row-title">
        <span className={"pill kind-" + (item.content_type || "discussion")}>{contentTypes[item.content_type] || "讨论"}</span>
        <Link href={"/topic/" + item.id}>{item.title}</Link>
      </div>
      {summary && <p className="topic-summary">{summary}</p>}
      <div className="meta">
        {item.node_id && <Link className="node-badge" href={"/node/" + item.node_id}>{nameOf(taxonomy.nodes, item.node_id)}</Link>}
        <AuthorLink name={item.author} handle={item.handle} />
        <DateLabel value={item.published_at ?? item.created_at} />
        {item.helpful_count > 0 && <span className="helpful-inline"><Icon name="thumb" size={12} />{item.helpful_count}</span>}
        {item.resources?.length > 0 && <span className="inline-resources">{item.resources.map((r) => <Link className="resource-chip" key={r.id} href={"/resource/" + r.id}>{r.name}</Link>)}</span>}
      </div>
    </div>
    <Link className={"reply-pill" + (replies > 0 ? " has-replies" : "")} href={"/topic/" + item.id + "#replies"} aria-label={replies + " 条回复"}>{replies}</Link>
  </article>;
}

function ResourceRow({ item }) {
  const { taxonomy } = useCommunity();
  const solutions = item.discussion_reference_count || 0;
  const comments = item.comment_count || 0;
  const tutorial = isTutorialResource(item);
  const starsText = formatStars(item.stars);
  const deltaText = item.star_delta_7d > 0 ? formatStars(item.star_delta_7d) : null;
  const isHf = item.primary_provider === "huggingface";
  const license = item.code_license || item.weights_license;
  const showSlug = item.repo_full_name && item.repo_full_name.toLowerCase() !== (item.name || "").toLowerCase();
  const hfKind = item.repo_full_name?.startsWith("spaces/") ? "HF Space" : item.repo_full_name?.startsWith("datasets/") ? "HF Dataset" : "HF Model";

  return <article className="feed-row resource-row hg-row">
    <Link className="avatar-link" href={"/resource/" + item.id}><ResourceIcon item={item} /></Link>
    <div className="topic-row-main">
      <div className="hg-title-line">
        <Link className="hg-title" href={"/resource/" + item.id}>{item.name}</Link>
        {showSlug && <span className="hg-slug">{item.repo_full_name}</span>}
        {tutorial && <span className="pill kind-tutorial">教程</span>}
        {item.archived && <span className="pill kind-archived">已归档</span>}
      </div>
      <p className="hg-summary">{item.summary || "开源项目与实践资料。"}</p>
      <div className="hg-meta">
        <LanguageDot language={item.language} />
        {license && <span className="hg-license"><Icon name="scale" size={12} />{license}</span>}
        {item.forks_count > 0 && <span className="hg-forks" title={"Fork 数 " + item.forks_count.toLocaleString()}><Icon name="fork" size={12} />{formatStars(item.forks_count)} Fork</span>}
        {item.node_id && <Link className="node-badge" href={"/node/" + item.node_id}>{nameOf(taxonomy.nodes, item.node_id)}</Link>}
        {item.tags?.slice(0, 2).map((t) => <Link className="hg-tag" key={t.domain_id + ":" + t.tag_id} href={queryPath("/resources", { domain: t.domain_id, tag: t.tag_id })}>#{t.name}</Link>)}
        {solutions > 0 && <Link className="practice-badge" href={"/resource/" + item.id}>{solutions} 篇方案</Link>}
        {comments > 0 && <span>{comments} 条交流</span>}
        <span className="hg-date"><DateLabel value={item.repo_pushed_at || item.published_at || item.created_at} /></span>
      </div>
    </div>
    <div className="hg-stats-col">
      {isHf ? <Link className="hg-hf-pill" href={"/resource/" + item.id}>{hfKind}</Link> : <Link className={"hg-star-box" + (starsText ? "" : " pending")} href={"/resource/" + item.id} title={item.stars != null ? item.stars.toLocaleString() + " Stars" : "GitHub Star 同步中"}>
        <span className="hg-star-main"><Icon name="star" size={13} /><strong>{starsText ?? "同步中"}</strong></span>
        {deltaText && <span className="hg-star-delta">+{deltaText} / 7日</span>}
      </Link>}
      <Bookmark kind="resource" id={item.id} />
    </div>
  </article>;
}

function ResourceCard({ item }) {
  const solutions = item.discussion_reference_count || 0;
  const tutorial = isTutorialResource(item);
  const starsText = formatStars(item.stars);
  return <article className="resource-card">
    <div className="resource-card-heading">
      <ResourceIcon item={item} />
      <div className="min-w-0">
        <h3><Link href={"/resource/" + item.id}>{item.name}</Link></h3>
        {item.repo_full_name && <span className="hg-slug">{item.repo_full_name}</span>}
      </div>
      <Bookmark kind="resource" id={item.id} />
    </div>
    <p>{item.summary || "查看项目资料与实践讨论。"}</p>
    <div className="resource-card-bottom">
      <div className="tags">
        <LanguageDot language={item.language} />
        {tutorial ? <span className="tag">教程</span> : <span className="tag">{resourceKinds[item.kind]}</span>}
        {solutions > 0 && <span className="tag practice">{solutions} 方案</span>}
        {starsText && <span className="tag hg-card-star">★ {starsText}</span>}
      </div>
    </div>
  </article>;
}

function Resources({ items = [], three = false, list = false }) {
  if (list) return <div className="feed-list">{items.map((r) => <ResourceRow key={r.id} item={r} />)}</div>;
  return <div className={"resource-grid" + (three ? " three" : "")}>{items.map((r) => <ResourceCard key={r.id} item={r} />)}</div>;
}

export {
  Alert,
  AuthorLink,
  Avatar,
  Bookmark,
  Breadcrumbs,
  CommunityContext,
  DateLabel,
  Empty,
  Icon,
  LanguageDot,
  Link,
  Markdown,
  ProviderBadge,
  ResourceCard,
  ResourceIcon,
  ResourceRow,
  Resources,
  TopicRow,
  allOrderedDomains,
  contentTypes,
  discussionDomainsFor,
  discussionNodesFor,
  domainFor,
  domainIcons,
  formatStars,
  isTutorialResource,
  labelOf,
  nameOf,
  nodesFor,
  orderedNodesFor,
  queryPath,
  rawNameOf,
  resourceKinds,
  resourceProviders,
  useCommunity,
  useRemote
};
