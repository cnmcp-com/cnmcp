"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "../lib/navigation.jsx";
import { api } from "../lib/client.mjs";
import { loginPath } from "../lib/login.mjs";
import { CommunityContext, Link, Icon, Avatar, domainIcons, domainFor, nameOf, nodesFor, queryPath, useRemote, Alert } from "./shared.jsx";
import { Explore, Directory, Lists, SearchPage, Guide } from "./explore.jsx";
import { Detail } from "./details.jsx";
import { Publish } from "./publish.jsx";
import { MemberPage, Notifications, Settings } from "./member.jsx";
function Sidebar({ taxonomy, section, domain, node, open, onClose, member, login }) {
  const [expanded, setExpanded] = useState(domain || "agents");
  useEffect(() => {
    if (domain) setExpanded(domain);
  }, [domain]);
  return <><button className={"drawer-shade" + (open ? " open" : "")} aria-label="关闭导航" onClick={onClose} /><aside className={"sidebar" + (open ? " open" : "")} aria-label="领域与节点"><div className="sidebar-scroll"><Link className="mobile-search-entry" href="/search" onClick={onClose}><Icon name="search" />搜索方案、资源与讨论</Link><Link className={"side-home" + (section === "home" ? " current" : "")} href="/" onClick={onClose}><Icon name="home" />发现首页</Link><nav className="domain-tree">{taxonomy.domains.map((d) => <div key={d.id} className="domain-group"><div className={"domain-row" + (expanded === d.id ? " expanded" : "")}><Link href={"/domain/" + d.id} onClick={onClose}><Icon name={domainIcons[d.id]} />{d.name}</Link><button aria-label={(expanded === d.id ? "\u6536\u8D77" : "\u5C55\u5F00") + d.name} aria-expanded={expanded === d.id} onClick={() => setExpanded(expanded === d.id ? "" : d.id)}><Icon name="down" size={13} style={{ transform: expanded === d.id ? "rotate(180deg)" : "none" }} /></button></div>{expanded === d.id && <div className="node-list">{nodesFor(taxonomy, d.id).map((n) => <Link key={n.id} href={"/node/" + n.id} onClick={onClose} className={node === n.id ? "current" : ""} aria-current={node === n.id ? "page" : void 0}><span className="node-dot" />{n.name}</Link>)}</div>}</div>)}</nav><div className="sidebar-links"><Link href="/domains" onClick={onClose}><Icon name="grid" size={15} />全部领域与节点</Link><Link href="/me?tab=bookmarks" onClick={onClose}><Icon name="bookmark" size={15} />我的收藏</Link></div></div><footer className="sidebar-foot"><Link href="/guide">社区指南</Link>·<Link href="/me?tab=drafts">我的草稿</Link>·<Link href={member ? "/me" : login}>{member ? "\u6211\u7684\u5185\u5BB9" : "\u767B\u5F55 / \u6CE8\u518C"}</Link><small>CNMCP · 让实践连接起来</small></footer></aside></>;
}
function Community({ section, id, params, taxonomy, data }) {
  const router = useRouter(), pathname = usePathname();
  const me = useRemote("/me");
  const member = me.data;
  const [menu, setMenu] = useState(false), [notice, setNotice] = useState("");
  const node = section === "node" ? id : data?.node_id || params.node || "";
  const domain = section === "domain" ? id : data?.domain_id || data?.domain || params.domain || domainFor(taxonomy, node) || "";
  useEffect(() => {
    setMenu(false);
  }, [pathname]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    document.documentElement.dataset.theme = member?.theme_preference || "light";
  }, [member?.theme_preference]);
  const login = loginPath(queryPath(pathname, params));
  function requireLogin() {
    if (!member) {
      if (me.loading) {
        setNotice("\u6B63\u5728\u786E\u8BA4\u767B\u5F55\u72B6\u6001\uFF0C\u8BF7\u7A0D\u5019\u3002");
        return false;
      }
      if (me.status !== 401) {
        setNotice(me.error || "\u6682\u65F6\u65E0\u6CD5\u786E\u8BA4\u767B\u5F55\u72B6\u6001\uFF0C\u8BF7\u91CD\u8BD5\u3002");
        return false;
      }
      router.push(login);
      return false;
    }
    return true;
  }
  const value = { taxonomy, section, id, params, domain, node, member, ready: !me.loading, memberError: me.status !== 401 ? me.error : "", login, requireLogin, toast: setNotice, refresh: () => {
    router.refresh();
    me.reload();
  }, refreshMember: me.reload };
  return <CommunityContext.Provider value={value}><header className="header"><button className="icon-button mobile-menu" aria-label="打开导航" onClick={() => setMenu(true)}><Icon name="menu" /></button><Link className="brand" href="/"><img src="/cnmcp-icon.svg" width="36" height="36" alt="" /><strong>CNMCP</strong></Link><form className="global-search" action="/search" role="search"><Icon name="search" size={17} /><input name="q" aria-label="搜索方案、资源或讨论" placeholder="搜索方案、资源、工具或讨论（如：MCP、工作流）" defaultValue={params.q || ""} maxLength={150} /></form><nav className="top-nav" aria-label="主导航">{[["home", "\u53D1\u73B0", "/"], ["topics", "\u65B9\u6848\u4E0E\u8BA8\u8BBA", "/topics"], ["resources", "\u8D44\u6E90\u5E93", "/resources"]].map(([s, n, h]) => <Link key={s} href={h} className={section === s || s === "home" && ["domain", "node", "domains"].includes(section) ? "active" : ""}>{n}</Link>)}</nav><div className="header-actions"><Link href="/notifications" className="icon-button notifications" aria-label="通知"><Icon name="bell" />{member?.unread_count > 0 && <i />}</Link>{member ? <Link href="/me" aria-label="我的内容"><Avatar item={member} small /></Link> : <Link className="header-login" href={login}>登录</Link>}<Link className="button primary publish-top" href="/publish"><Icon name="plus" size={18} />发布内容</Link></div></header><Sidebar {...{ taxonomy, section, domain, node, member, login, open: menu, onClose: () => setMenu(false) }} /><main className="workspace"><div className="breadcrumb"><Link href="/">发现</Link>{domain && <><Icon name="chevron" size={12} /><Link href={"/domain/" + domain}>{nameOf(taxonomy.domains, domain)}</Link></>}{node && <><Icon name="chevron" size={12} /><Link href={"/node/" + node}>{nameOf(taxonomy.nodes, node)}</Link></>}</div>{me.error && me.status !== 401 && <Alert message={me.error} />}<div key={section + ":" + (id || "")}>
 {["home", "domain", "node"].includes(section) && <Explore section={section} id={id} data={data} />}
 {section === "domains" && <Directory />}{["topics", "resources"].includes(section) && <Lists section={section} data={data} params={params} />}
 {section === "search" && <SearchPage data={data} params={params} />}{["topic", "resource"].includes(section) && <Detail kind={section} item={data} params={params} />}
 {["publish", "publish-resource"].includes(section) && <Publish kind={section === "publish-resource" ? "resource" : "topic"} params={params} />}
 {section === "me" && <MemberPage params={params} />}{section === "notifications" && <Notifications />}{section === "settings" && <Settings />}{section === "guide" && <Guide pages={data?.pages} />}
 </div></main>{notice && <div className="toast" role="status">{notice}</div>}</CommunityContext.Provider>;
}
export {
  Community as default
};
