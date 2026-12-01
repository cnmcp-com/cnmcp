"use client";
import { useState } from "react";
import { api } from "../lib/client.mjs";
import { Link, Icon, Avatar, DateLabel, Alert, Empty, useCommunity, useRemote, queryPath } from "./shared.jsx";
function MemberPage({ params }) {
  const c = useCommunity(), tab = params.tab || "bookmarks";
  const tabs = { "bookmarks": "\u6211\u7684\u6536\u85CF", topics: "\u6211\u7684\u53D1\u5E03", drafts: "\u6211\u7684\u8349\u7A3F", "followed-nodes": "\u5173\u6CE8\u8282\u70B9", "followed-topics": "\u5173\u6CE8\u8BA8\u8BBA", replies: "\u6211\u7684\u56DE\u590D" };
  const actual = Object.hasOwn(tabs, tab) ? tab : "bookmarks";
  const rows = useRemote(queryPath("/me/" + actual, { page: params.page }), !!c.member), resources = useRemote("/me/discoveries", !!c.member && actual === "topics");
  if (!c.ready) return <p className="loading">正在加载个人内容…</p>;
  if (!c.member) return <Empty title="收藏你的工具，留下你的实践" text="使用 GitHub 登录，继续浏览自己的内容。" href={c.login} action="使用 GitHub 登录" />;
  const items = [...rows.data?.items || [], ...actual === "topics" ? (resources.data?.items || []).map((r) => ({ ...r, resource_id: r.id, title: r.name })) : []];
  const path = (item) => actual === "drafts" ? queryPath(item.kind === "resource" ? "/publish-resource" : "/publish", { draft: item.id }) : actual === "followed-nodes" ? "/node/" + item.id : "/topic/" + (item.topic_id || item.id);
  return <><div className="profile-heading"><Avatar item={c.member} /><div><div className="eyebrow">我的实践空间</div><h1>{c.member.display_name}</h1><p>{c.member.bio || "\u628A\u7528\u8FC7\u7684\u5DE5\u5177\u548C\u8D70\u8FC7\u7684\u65B9\u6CD5\uFF0C\u7559\u5728\u8FD9\u91CC\u3002"}</p></div><Link className="button" href="/settings">账号设置</Link></div><nav className="tabs member-tabs">{Object.entries(tabs).map(([key, label]) => <Link className={actual === key ? "selected" : ""} href={queryPath("/me", { tab: key })} key={key}>{label}</Link>)}</nav><Alert message={rows.error || resources.error} />{rows.loading ? <p className="loading">正在加载…</p> : !items.length ? <Empty title="这里还没有内容" text="去发现一个工具，或把你的实践记录下来。" href="/domains" action="探索领域与节点" /> : <div className="personal-list">{items.map((item) => <article className="personal-row" key={item.id || item.topic_id || item.resource_id}><Icon name={actual === "drafts" ? "book" : item.resource_id ? "box" : "message"} /><div><h3><Link href={item.resource_id ? "/resource/" + item.resource_id : path(item)}>{item.title || item.name || "\u672A\u547D\u540D\u8349\u7A3F"}</Link></h3><p>{item.body?.slice(0, 130) || item.summary || item.description}</p><div className="meta">{actual === "drafts" ? item.kind === "resource" ? "\u8D44\u6E90\u8349\u7A3F" : "\u4E3B\u9898\u8349\u7A3F" : null}<DateLabel value={actual === "drafts" ? item.updated_at : item.published_at ?? item.created_at} /></div></div>{actual === "drafts" && <><Link className="text-button" href={path(item)}>继续编辑</Link><button className="text-button muted" onClick={async () => {
    if (!window.confirm("\u5220\u9664\u8FD9\u7BC7\u8349\u7A3F\uFF1F")) return;
    try {
      await api("/me/drafts/" + item.id, { method: "DELETE" });
      rows.reload();
    } catch (e) {
      c.toast(e.message);
    }
  }}>删除</button></>}</article>)}</div>}{rows.data?.nextPage && <Link className="button load-more" href={queryPath("/me", { tab: actual, page: rows.data.nextPage })}>下一页</Link>}</>;
}
function Notifications() {
  const c = useCommunity(), rows = useRemote("/me/notifications", !!c.member);
  return <><div className="page-intro"><div><div className="eyebrow">社区中的新回应</div><h1>通知</h1></div>{c.member && <button className="button" onClick={async () => {
    try {
      await api("/me/notifications/read", { method: "PATCH", body: { all: true } });
      rows.reload();
      c.refreshMember();
    } catch (e) {
      c.toast(e.message);
    }
  }}>全部标为已读</button>}</div>{!c.ready || rows.loading ? <p className="loading">正在加载…</p> : !c.member ? <Empty title="登录后查看通知" href={c.login} action="使用 GitHub 登录" /> : rows.error ? <Alert message={rows.error} /> : !rows.data?.items.length ? <Empty title="暂时没有新通知" text="关注讨论，及时看到新的回应。" href="/topics" action="浏览讨论" /> : <div className="personal-list">{rows.data.items.map((n) => <article key={n.id} className={"personal-row" + (!n.read_at ? " unread" : "")}><Icon name="bell" /><div><Link href={n.topic_id ? "/topic/" + n.topic_id : "/resource/" + n.resource_id}>你参与或关注的内容有了新的{n.event_type === "reply_created" ? "\u56DE\u590D" : "\u52A8\u6001"}</Link><div className="meta"><DateLabel value={n.created_at} />{!n.read_at && " \xB7 \u672A\u8BFB"}</div></div><button className="text-button" onClick={async () => {
    try {
      await api("/me/notifications/read", { method: "PATCH", body: { ids: [n.id] } });
      rows.reload();
      c.refreshMember();
    } catch (e) {
      c.toast(e.message);
    }
  }}>标为已读</button></article>)}</div>}</>;
}
function Settings() {
  const c = useCommunity();
  const [busy, setBusy] = useState(false);
  return <div className="settings-page"><div className="page-intro"><div><div className="eyebrow">我的 CNMCP</div><h1>账号设置</h1></div></div>{!c.ready ? <p className="loading">正在加载…</p> : !c.member ? <Empty title="登录后管理账号" href={c.login} action="使用 GitHub 登录" /> : <><div className="settings-card"><Avatar item={c.member} /><div><h2>{c.member.display_name}</h2><p>@{c.member.handle}</p><p className="muted">通过 GitHub 登录</p></div></div><div className="settings-card"><div><h3>显示主题</h3><p className="muted">选择你习惯的阅读背景。</p></div><select aria-label="显示主题" value={c.member.theme_preference} disabled={busy} onChange={async (e) => {
    setBusy(true);
    try {
      await api("/me/preferences", { method: "PATCH", body: { theme: e.target.value } });
      c.refreshMember();
    } catch (e2) {
      c.toast(e2.message);
    } finally {
      setBusy(false);
    }
  }}><option value="light">浅色</option><option value="dark">深色</option></select></div><button className="button" disabled={busy} onClick={async () => {
    setBusy(true);
    try {
      await api("/auth/logout", { method: "POST" });
      window.location.assign("/");
    } catch (e) {
      c.toast(e.message);
      setBusy(false);
    }
  }}>退出登录</button></>}</div>;
}
export {
  MemberPage,
  Notifications,
  Settings
};
