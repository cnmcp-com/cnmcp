"use client";
import { useState } from "react";
import { api } from "../lib/client.mjs";
import { Link, Icon, Breadcrumbs, Avatar, TopicRow, ResourceRow, DateLabel, Alert, Empty, labelOf, useCommunity, useRemote, queryPath } from "./shared.jsx";

function PublicProfile({ data, params }) {
  const { profile, tab, list } = data;
  const tabs = [
    ["topics", "方案与讨论 (" + (profile.topic_count || 0) + ")"],
    ["resources", "推荐的资源 (" + (profile.resource_count || 0) + ")"],
    ["replies", "参与的回复 (" + (profile.reply_count || 0) + ")"]
  ];
  return <div className="profile-page">
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "实践者主页" }, { label: profile.display_name, current: true }]} />
    <section className="profile-hero-card">
      <div className="profile-heading">
        <Avatar item={profile} />
        <div className="min-w-0">
          <h1>{profile.display_name}</h1>
          <p className="muted">{"@" + profile.handle} · 加入于 <DateLabel value={profile.created_at} /></p>
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile.top_nodes?.length > 0 && <div className="profile-skills">
            {profile.top_nodes.map((n) => <Link className="node-badge" key={n.id} href={"/node/" + n.id}>{labelOf(n)}</Link>)}
          </div>}
        </div>
      </div>
      <div className="profile-stats">
        <div><strong>{profile.topic_count || 0}</strong><span>方案与讨论</span></div>
        <div><strong>{profile.helpful_received || 0}</strong><span>获得有帮助</span></div>
        <div><strong>{profile.resource_count || 0}</strong><span>推荐开源资源</span></div>
        <div><strong>{profile.reply_count || 0}</strong><span>参与交流</span></div>
      </div>
    </section>

    <nav className="tabs member-tabs">
      {tabs.map(([key, label]) => <Link key={key} className={tab === key ? "selected" : ""} href={queryPath("/u/" + profile.handle, { tab: key === "topics" ? null : key })}>{label}</Link>)}
    </nav>

    {!list?.items?.length ? <Empty title="暂无公开记录" text="这位实践者还没有公开的此类内容。" href={null} /> : tab === "topics" ? <div className="feed-list">
      {list.items.map((t) => <TopicRow key={t.id} item={t} />)}
    </div> : tab === "resources" ? <div className="feed-list">
      {list.items.map((r) => <ResourceRow key={r.id} item={r} />)}
    </div> : <div className="personal-list">
      {list.items.map((r) => <article className="personal-row" key={r.id}>
        <Icon name="message" size={16} />
        <div>
          <h3><Link href={"/topic/" + r.topic_id}>回复于：{r.title}</Link></h3>
          <p>{r.body?.slice(0, 180)}</p>
          <div className="meta"><DateLabel value={r.created_at} /></div>
        </div>
      </article>)}
    </div>}

    {list?.nextPage && <div className="pagination"><Link className="button" href={queryPath("/u/" + profile.handle, { tab: tab === "topics" ? null : tab, page: list.nextPage })}>下一页</Link></div>}
  </div>;
}

function MemberPage({ params }) {
  const c = useCommunity(), tab = params.tab || "bookmarks";
  const tabs = { bookmarks: "我的收藏", topics: "我的发布", drafts: "我的草稿", "followed-nodes": "关注节点", "followed-topics": "关注讨论", replies: "我的回复" };
  const actual = Object.hasOwn(tabs, tab) ? tab : "bookmarks";
  const rows = useRemote(queryPath("/me/" + actual, { page: params.page }), !!c.member), resources = useRemote("/me/discoveries", !!c.member && actual === "topics");
  if (!c.ready) return <p className="loading">正在加载个人内容…</p>;
  if (!c.member) return <>
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "个人中心", current: true }]} />
    <Empty title="收藏你的工具，留下你的实践" text="使用 GitHub 登录，管理收藏、草稿与关注内容。" href={c.directGithubLogin || c.login} action="使用 GitHub 登录" />
  </>;
  const items = [...rows.data?.items || [], ...actual === "topics" ? (resources.data?.items || []).map((r) => ({ ...r, resource_id: r.id, title: r.name })) : []];
  const path = (item) => actual === "drafts" ? queryPath(item.kind === "resource" ? "/publish-resource" : "/publish", { draft: item.id }) : actual === "followed-nodes" ? "/node/" + item.id : "/topic/" + (item.topic_id || item.id);
  return <>
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "个人中心", current: true }]} />
    <div className="profile-heading">
      <Avatar item={c.member} />
      <div>
        <h1>{c.member.display_name}</h1>
        <p>{c.member.bio || "把用过的工具和走过的方法，留在这里。"}</p>
      </div>
      <div className="profile-actions">
        <Link className="button small" href={"/u/" + c.member.handle}>公开主页</Link>
        <Link className="button small" href="/settings">账号设置</Link>
      </div>
    </div>
    <nav className="tabs member-tabs">{Object.entries(tabs).map(([key, label]) => <Link className={actual === key ? "selected" : ""} href={queryPath("/me", { tab: key })} key={key}>{label}</Link>)}</nav>
    <Alert message={rows.error || resources.error} />
    {rows.loading ? <p className="loading">正在加载…</p> : !items.length ? <Empty title="这里还没有内容" text="去发现一个开源项目，或把你的实践记录下来。" href="/domains" action="探索节点导航" /> : <div className="personal-list">
      {items.map((item) => <article className="personal-row" key={item.id || item.topic_id || item.resource_id}>
        <Icon name={actual === "drafts" ? "book" : item.resource_id ? "box" : "message"} />
        <div>
          <h3><Link href={item.resource_id ? "/resource/" + item.resource_id : path(item)}>{item.title || item.name || "未命名草稿"}</Link></h3>
          <p>{item.body?.slice(0, 130) || item.summary || item.description}</p>
          <div className="meta">{actual === "drafts" ? item.kind === "resource" ? "资源草稿" : "主题草稿" : null}<DateLabel value={actual === "drafts" ? item.updated_at : item.published_at ?? item.created_at} /></div>
        </div>
        {actual === "drafts" && <>
          <Link className="text-button" href={path(item)}>继续编辑</Link>
          <button className="text-button muted" onClick={async () => {
            if (!window.confirm("删除这篇草稿？")) return;
            try { await api("/me/drafts/" + item.id, { method: "DELETE" }); rows.reload(); }
            catch (e) { c.toast(e.message); }
          }}>删除</button>
        </>}
      </article>)}
    </div>}
    {rows.data?.nextPage && <Link className="button load-more" href={queryPath("/me", { tab: actual, page: rows.data.nextPage })}>下一页</Link>}
  </>;
}

function Notifications() {
  const c = useCommunity(), rows = useRemote("/me/notifications", !!c.member);
  return <>
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "个人中心", href: "/me" }, { label: "通知", current: true }]} />
    <div className="page-intro">
      <div><h1>通知</h1></div>
      {c.member && <button className="button" onClick={async () => {
        try { await api("/me/notifications/read", { method: "PATCH", body: { all: true } }); rows.reload(); c.refreshMember(); }
        catch (e) { c.toast(e.message); }
      }}>全部标为已读</button>}
    </div>
    {!c.ready || rows.loading ? <p className="loading">正在加载…</p> : !c.member ? <Empty title="登录后查看通知" href={c.directGithubLogin || c.login} action="使用 GitHub 登录" /> : rows.error ? <Alert message={rows.error} /> : !rows.data?.items.length ? <Empty title="暂时没有新通知" text="关注讨论，及时看到新的回应。" href="/topics" action="浏览讨论" /> : <div className="personal-list">
      {rows.data.items.map((n) => <article key={n.id} className={"personal-row" + (!n.read_at ? " unread" : "")}>
        <Icon name="bell" />
        <div>
          <Link href={n.topic_id ? "/topic/" + n.topic_id : "/resource/" + n.resource_id}>你参与或关注的内容有了新的{n.event_type === "reply_created" ? "回复" : "动态"}</Link>
          <div className="meta"><DateLabel value={n.created_at} />{!n.read_at && " · 未读"}</div>
        </div>
        <button className="text-button" onClick={async () => {
          try { await api("/me/notifications/read", { method: "PATCH", body: { ids: [n.id] } }); rows.reload(); c.refreshMember(); }
          catch (e) { c.toast(e.message); }
        }}>标为已读</button>
      </article>)}
    </div>}
  </>;
}

function Settings() {
  const c = useCommunity();
  const [busy, setBusy] = useState(false);
  return <div className="settings-page">
    <Breadcrumbs items={[{ label: "首页", href: "/" }, { label: "个人中心", href: "/me" }, { label: "账号设置", current: true }]} />
    <div className="page-intro"><div><h1>账号设置</h1></div></div>
    {!c.ready ? <p className="loading">正在加载…</p> : !c.member ? <Empty title="登录后管理账号" href={c.directGithubLogin || c.login} action="使用 GitHub 登录" /> : <>
      <div className="settings-card"><Avatar item={c.member} /><div><h2>{c.member.display_name}</h2><p>{"@" + c.member.handle}</p><p className="muted">通过 GitHub 登录</p></div></div>
      <div className="settings-card">
        <div><h3>显示主题</h3><p className="muted">选择你习惯的阅读背景。</p></div>
        <select aria-label="显示主题" value={c.member.theme_preference} disabled={busy} onChange={async (e) => {
          setBusy(true);
          try { await api("/me/preferences", { method: "PATCH", body: { theme: e.target.value } }); c.refreshMember(); }
          catch (e2) { c.toast(e2.message); }
          finally { setBusy(false); }
        }}><option value="light">浅色</option><option value="dark">深色</option></select>
      </div>
      <button className="button" disabled={busy} onClick={async () => {
        setBusy(true);
        try { await api("/auth/logout", { method: "POST" }); window.location.assign("/"); }
        catch (e) { c.toast(e.message); setBusy(false); }
      }}>退出登录</button>
    </>}
  </div>;
}

export {
  MemberPage,
  Notifications,
  PublicProfile,
  Settings
};
