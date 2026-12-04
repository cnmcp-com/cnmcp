"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "../lib/navigation.jsx";
import { loginPath, githubLoginPath } from "../lib/login.mjs";
import {
  CommunityContext, Link, Icon, Avatar,
  allOrderedDomains, orderedNodesFor, domainFor, domainIcons,
  isTutorialResource, labelOf, queryPath, useRemote, Alert
} from "./shared.jsx";
import { Explore, Directory, Lists, Tutorials, SearchPage, Guide } from "./explore.jsx";
import { Detail } from "./details.jsx";
import { Publish } from "./publish.jsx";
import { MemberPage, Notifications, PublicProfile, Settings } from "./member.jsx";

function isPrimaryActive(navKey, section, data) {
  if (navKey === "home") return section === "home";
  if (navKey === "topics") return section === "topics" || section === "topic";
  if (navKey === "tutorials") return section === "tutorials" || (section === "resource" && isTutorialResource(data));
  if (navKey === "resources") return section === "resources" || (section === "resource" && !isTutorialResource(data));
  if (navKey === "domains") return ["domains", "domain", "node"].includes(section);
  return false;
}

const PRIMARY_NAV = [
  ["home", "首页", "/", "home"],
  ["topics", "方案讨论", "/topics", "message"],
  ["resources", "资源库", "/resources", "box"],
  ["tutorials", "教程", "/tutorials", "book"],
  ["domains", "节点导航", "/domains", "grid"]
];

function MobileDrawer({ taxonomy, section, data, domain, node, open, onClose, member, login }) {
  const domains = allOrderedDomains(taxonomy);
  const [expanded, setExpanded] = useState(domain || domains[0]?.id || "coding");
  useEffect(() => {
    if (domain && domains.some((d) => d.id === domain)) setExpanded(domain);
  }, [domain]);

  return <>
    <button className={"drawer-shade" + (open ? " open" : "")} aria-label="关闭导航" onClick={onClose} />
    <aside className={"sidebar mobile-drawer" + (open ? " open" : "")} aria-label="移动端导航">
      <div className="drawer-top">
        <Link className="brand" href="/" onClick={onClose}><img src="/cnmcp-icon.svg" width="26" height="26" alt="" /><strong>CNMCP</strong></Link>
        <button className="icon-button" aria-label="关闭菜单" onClick={onClose}><Icon name="close" size={18} /></button>
      </div>
      <div className="sidebar-scroll">
        <Link className="mobile-search-entry" href="/search" onClick={onClose}><Icon name="search" size={16} />搜索方案、开源项目或教程</Link>
        <nav className="primary-side-nav" aria-label="板块导航">
          {PRIMARY_NAV.map(([key, label, href, ic]) => {
            const active = isPrimaryActive(key, section, data);
            return <Link key={key} href={href} onClick={onClose} className={"side-link" + (active ? " current" : "")} aria-current={active ? "page" : void 0}>
              <Icon name={ic} size={16} /><span>{label}</span>
            </Link>;
          })}
        </nav>

        <div className="sidebar-group-title">全部领域与节点</div>
        <nav className="domain-tree" aria-label="领域与节点">
          {domains.map((d) => <div key={d.id} className="domain-group">
            <div className={"domain-row" + (expanded === d.id ? " expanded" : "")}>
              <Link href={"/domain/" + d.id} onClick={onClose}><Icon name={domainIcons[d.id]} size={15} /><span>{labelOf(d)}</span></Link>
              <button aria-label={(expanded === d.id ? "收起" : "展开") + labelOf(d)} aria-expanded={expanded === d.id} onClick={() => setExpanded(expanded === d.id ? "" : d.id)}>
                <Icon name="down" size={13} style={{ transform: expanded === d.id ? "rotate(180deg)" : "none" }} />
              </button>
            </div>
            {expanded === d.id && <div className="node-list">
              {orderedNodesFor(taxonomy, d.id).map((n) => {
                const count = (n.topic_count || 0) + (n.resource_count || 0);
                return <Link key={n.id} href={"/node/" + n.id} onClick={onClose} className={node === n.id ? "current" : ""} aria-current={node === n.id ? "page" : void 0}>
                  <span className="node-name">{labelOf(n)}</span>
                  {count > 0 && <span className="node-count">{count}</span>}
                </Link>;
              })}
            </div>}
          </div>)}
        </nav>

        <div className="sidebar-links">
          {member ? <>
            <Link href={"/u/" + member.handle} onClick={onClose}><Icon name="star" size={15} />我的公开主页</Link>
            <Link href="/me?tab=bookmarks" onClick={onClose}><Icon name="bookmark" size={15} />我的收藏与草稿</Link>
            <Link href="/settings" onClick={onClose}><Icon name="grid" size={15} />账号设置</Link>
          </> : <Link href={login} onClick={onClose}><Icon name="bookmark" size={15} />登录收藏与发帖</Link>}
        </div>
      </div>
      <footer className="sidebar-foot">
        <Link href="/guide" onClick={onClose}>社区指南</Link>
        <Link href="/publish-resource" onClick={onClose}>推荐资源</Link>
      </footer>
    </aside>
  </>;
}

function Community({ section, id, params, taxonomy, data, hasSession }) {
  const router = useRouter(), pathname = usePathname();
  const me = useRemote("/me", hasSession !== false);
  const member = me.data;
  const [menu, setMenu] = useState(false), [notice, setNotice] = useState("");
  const node = section === "node" ? id : data?.node_id || data?.node || params.node || "";
  const domain = section === "domain" ? id : data?.domain_id || data?.domain || params.domain || domainFor(taxonomy, node) || "";

  useEffect(() => { setMenu(false); }, [pathname]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    document.documentElement.dataset.theme = member?.theme_preference || "light";
  }, [member?.theme_preference]);

  const returnTo = queryPath(pathname, params);
  const login = loginPath(returnTo);
  const directGithubLogin = githubLoginPath(returnTo);
  function requireLogin() {
    if (!member) {
      if (me.loading) { setNotice("正在确认登录状态，请稍候。"); return false; }
      if (me.error && me.status !== 401) { setNotice(me.error || "暂时无法确认登录状态，请重试。"); return false; }
      router.push(login);
      return false;
    }
    return true;
  }

  const publishHref = queryPath("/publish", {
    domain: ["domain", "node"].includes(section) ? (domain || null) : null,
    node: section === "node" ? (node || null) : null
  });

  const value = {
    taxonomy, section, id, params, domain, node, member,
    ready: !me.loading, memberError: me.status !== 401 ? me.error : "",
    login, directGithubLogin, requireLogin, toast: setNotice,
    refresh: () => { router.refresh(); if (hasSession !== false) me.reload(); },
    refreshMember: me.reload
  };

  return <CommunityContext.Provider value={value}>
    <header className="header">
      <div className="header-inner">
        <div className="header-left">
          <button className="icon-button mobile-menu" aria-label="打开导航" onClick={() => setMenu(true)}><Icon name="menu" size={20} /></button>
          <Link className="brand" href="/"><img src="/cnmcp-icon.svg" width="30" height="30" alt="" /><strong>CNMCP</strong></Link>
          <form className="global-search" action="/search" role="search">
            <Icon name="search" size={16} />
            <input name="q" aria-label="搜索方案、开源项目或教程" placeholder="搜索方案、开源项目或教程…" defaultValue={params.q || ""} maxLength={150} />
          </form>
        </div>
        <nav className="top-nav" aria-label="主导航">
          {PRIMARY_NAV.map(([s, n, h]) => {
            const active = isPrimaryActive(s, section, data);
            return <Link key={s} href={h} className={active ? "active" : ""} aria-current={active ? "page" : void 0}>{n}</Link>;
          })}
        </nav>
        <div className="header-actions">
          <Link href="/search" className="icon-button mobile-search-btn" aria-label="搜索"><Icon name="search" size={18} /></Link>
          {member && <Link href="/notifications" className="icon-button notifications" aria-label="通知"><Icon name="bell" size={17} />{member.unread_count > 0 && <i />}</Link>}
          {member
            ? <Link className="header-user" href={"/u/" + member.handle} aria-label="我的公开主页"><Avatar item={member} small /><span>{member.display_name}</span></Link>
            : <Link className="header-login" href={login}>登录</Link>}
          <Link className="button primary publish-top" href={publishHref} aria-label="发布方案或提问"><Icon name="plus" size={15} /><span>发主题</span></Link>
        </div>
      </div>
    </header>

    <MobileDrawer {...{ taxonomy, section, data, domain, node, member, login, open: menu, onClose: () => setMenu(false) }} />

    <div className="app-shell">
      <main className="workspace">
        {me.error && me.status !== 401 && <Alert message={me.error} />}
        <div key={section + ":" + (id || "")}>
          {["home", "domain", "node"].includes(section) && <Explore section={section} id={id} data={data} />}
          {section === "domains" && <Directory />}
          {["topics", "resources"].includes(section) && <Lists section={section} data={data} params={params} />}
          {section === "tutorials" && <Tutorials data={data} params={params} />}
          {section === "u" && <PublicProfile data={data} params={params} />}
          {section === "search" && <SearchPage data={data} params={params} />}
          {["topic", "resource"].includes(section) && <Detail kind={section} item={data} params={params} />}
          {["publish", "publish-resource"].includes(section) && <Publish kind={section === "publish-resource" ? "resource" : "topic"} params={params} />}
          {section === "me" && <MemberPage params={params} />}
          {section === "notifications" && <Notifications />}
          {section === "settings" && <Settings />}
          {section === "guide" && <Guide pages={data?.pages} />}
        </div>
        <footer className="site-footer">
          <span><strong>CNMCP</strong> · AI 实战方案、开源项目与同行讨论社区</span>
          <nav aria-label="页脚链接">
            <Link href="/domains">节点导航</Link>
            <Link href="/resources">资源库</Link>
            <Link href="/tutorials">实战教程</Link>
            <Link href="/publish-resource">推荐资源</Link>
            <Link href="/guide">社区指南</Link>
          </nav>
        </footer>
      </main>
    </div>
    {notice && <div className="toast" role="status">{notice}</div>}
  </CommunityContext.Provider>;
}

export {
  Community as default
};
