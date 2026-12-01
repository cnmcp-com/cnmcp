"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "../lib/navigation.jsx";
import { api } from "../lib/client.mjs";
import { Link, Icon, Markdown, ResourceIcon, Alert, contentTypes, resourceKinds, useCommunity, nodesFor, domainFor, useRemote, queryPath } from "./shared.jsx";
function ResourcePicker({ selected, onDone, onClose }) {
  const [q, setQ] = useState(""), [search, setSearch] = useState(""), [items, setItems] = useState(selected);
  const modal = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 200);
    return () => clearTimeout(t);
  }, [q]);
  const results = useRemote(search ? queryPath("/search", { query: search, kind: "resource" }) : "/resources?limit=20");
  useEffect(() => {
    const before = document.activeElement;
    modal.current?.querySelector("input")?.focus();
    return () => before?.focus();
  }, []);
  const rows = results.data?.items || results.data?.resources || [];
  return <div className="modal-backdrop" onMouseDown={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}><div className="modal" ref={modal} role="dialog" aria-modal="true" aria-label="选择引用资源" onKeyDown={(e) => {
    if (e.key === "Escape") onClose();
    if (e.key === "Tab") {
      const a = [...modal.current.querySelectorAll("button,input,a[href]")].filter((n) => !n.disabled);
      if (e.shiftKey && document.activeElement === a[0]) {
        e.preventDefault();
        a.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
        e.preventDefault();
        a[0]?.focus();
      }
    }
  }}><header><div><h2>引用用到的资源</h2><p>让读者从你的方法，找到对应工具。</p></div><button className="icon-button" aria-label="关闭资源选择" onClick={onClose}><Icon name="close" /></button></header><div className="picker-search"><Icon name="search" /><input aria-label="搜索资源" placeholder="搜索资源名称或用途" value={q} onChange={(e) => setQ(e.target.value)} /></div><div className="picker-list">{results.loading ? <p className="loading">正在搜索…</p> : results.error ? <Alert message={results.error} /> : !rows.length ? <p className="empty">没有找到资源，可以先去资源库推荐一个。</p> : rows.map((r) => {
    const checked = items.some((i) => i.id === r.id);
    return <button className={"picker-row" + (checked ? " selected" : "")} key={r.id} onClick={() => setItems(checked ? items.filter((i) => i.id !== r.id) : items.length < 12 ? [...items, r] : items)} aria-pressed={checked}><ResourceIcon item={r} small /><span><strong>{r.name}</strong><small>{r.summary}</small></span><span className="picker-checkbox">{checked && <Icon name="check" size={13} />}</span></button>;
  })}</div><footer><span>已选择 {items.length} / 12 个资源</span><button className="button primary" onClick={() => onDone(items)}>完成引用</button></footer></div></div>;
}
function Publish({ kind, params }) {
  const c = useCommunity(), router = useRouter(), resource = kind === "resource";
  const [form, setForm] = useState({ title: "", body: "", domainId: params.domain || "", nodeId: params.node || "", contentType: params.type || "discussion", name: "", url: "", summary: "", usage: "", requirements: "", kind: "tool", extraNodeIds: [], tags: "" });
  const [refs, setRefs] = useState([]), [draftId, setDraftId] = useState(params.draft || ""), [picker, setPicker] = useState(false), [preview, setPreview] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false), [loading, setLoading] = useState(!!(params.draft || params.edit)), [done, setDone] = useState(null);
  const key = useRef(null);
  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value, ...name === "domainId" ? { nodeId: "" } : {} }));
    setError("");
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (params.draft) {
          const d = await api("/me/drafts/" + params.draft);
          if (d.kind !== kind) throw new Error("\u8349\u7A3F\u7C7B\u578B\u4E0E\u5F53\u524D\u53D1\u5E03\u9875\u4E0D\u7B26\u3002");
          const p = JSON.parse(d.payload_json);
          if (!cancelled) {
            setForm((f) => ({ ...f, ...p, kind: resource ? p.resourceKind || (["link", "model", "skill", "tool", "library"].includes(p.kind) ? p.kind : "tool") : f.kind, tags: Array.isArray(p.tags) ? p.tags.join("\u3001") : p.tags || "" }));
            setRefs(await Promise.all((p.resourceIds || []).map((id) => api("/resources/" + id))));
          }
        } else if (params.edit) {
          const t = await api("/topics/" + params.edit);
          if (!cancelled) {
            setForm((f) => ({ ...f, title: t.title, body: t.body, domainId: t.domain_id, nodeId: t.node_id, contentType: t.content_type, expectedVersion: t.version }));
            setRefs(t.resources);
          }
        } else if (params.resource) {
          const r = await api("/resources/" + params.resource);
          if (!cancelled) {
            setRefs([r]);
            setForm((f) => ({ ...f, domainId: r.domain_id || f.domainId, nodeId: r.node_id || f.nodeId }));
          }
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.draft, params.edit, params.resource, kind]);
  const payload = () => ({ ...form, title: resource ? form.name.slice(0, 100) : form.title, tags: form.tags.split(/[、,，]/).map((t) => t.trim()).filter(Boolean), resourceIds: refs.map((r) => r.id), kind: resource ? form.kind : void 0, ...draftId ? { draftId } : {} });
  async function save() {
    if (!c.requireLogin()) return;
    setBusy(true);
    setError("");
    try {
      const r = await api("/me/drafts" + (draftId ? "/" + draftId : ""), { method: draftId ? "PATCH" : "POST", body: { ...payload(), resourceKind: resource ? form.kind : void 0, kind } });
      setDraftId(r.id);
      c.toast("\u8349\u7A3F\u5DF2\u4FDD\u5B58\uFF0C\u53EF\u5728\u6211\u7684\u8349\u7A3F\u4E2D\u7EE7\u7EED\u7F16\u8F91");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (!c.requireLogin()) return;
    if (!form.domainId || !form.nodeId) return setError("\u8BF7\u9009\u62E9\u9886\u57DF\u548C\u8282\u70B9\u3002");
    if (resource) {
      if (!form.name.trim()) return setError("\u8BF7\u8F93\u5165\u8D44\u6E90\u540D\u79F0\u3002");
      try {
        const url = new URL(form.url);
        if (url.protocol !== "https:" || url.username || url.password) throw new Error();
      } catch {
        return setError("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u7AD9\u5916 HTTPS \u94FE\u63A5\u3002");
      }
    } else if (form.title.trim().length < 4) return setError("\u6807\u9898\u81F3\u5C11 4 \u4E2A\u5B57\u7B26\u3002");
    const data = payload(), signature = JSON.stringify(data);
    if (key.current?.signature !== signature) key.current = { signature, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = await api(resource ? "/resources" : "/topics" + (params.edit ? "/" + params.edit : ""), { method: params.edit ? "PATCH" : "POST", body: data, requestKey: key.current.id });
      setDone(result);
      c.refreshMember();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  if (done) return <div className="success-screen"><span className="success-icon"><Icon name="check" size={32} /></span><div className="eyebrow">让实践连接起来</div><h1>{resource ? done.created ? "\u8D44\u6E90\u5DF2\u63A8\u8350" : "\u8FD9\u4E2A\u8D44\u6E90\u5DF2\u5728\u793E\u533A\u6536\u5F55" : params.edit ? "\u4FEE\u6539\u5DF2\u4FDD\u5B58" : "\u4F60\u7684\u5185\u5BB9\u5DF2\u53D1\u5E03"}</h1><p>{resource ? "\u7EE7\u7EED\u5206\u4EAB\u5B83\u5728\u5177\u4F53\u4EFB\u52A1\u4E2D\u7684\u7528\u6CD5\uFF0C\u8BA9\u5DE5\u5177\u8FDE\u63A5\u5230\u5B9E\u8DF5\u3002" : "\u4F60\u7684\u65B9\u6CD5\u4E0E\u7ECF\u9A8C\uFF0C\u53EF\u80FD\u6B63\u662F\u5176\u4ED6\u4EBA\u5BFB\u627E\u7684\u7B54\u6848\u3002"}</p><div><Link className="button primary" href={"/" + (resource ? "resource" : "topic") + "/" + done.id}>查看{resource ? "\u8D44\u6E90" : "\u5185\u5BB9"}<Icon name="arrow" size={15} /></Link><Link className="button" href="/">返回首页</Link></div></div>;
  if (!c.ready || loading) return <p className="loading">正在加载发布表单…</p>;
  if (!c.member) return <div className="empty"><h1>把你的实践分享出来</h1><p>使用 GitHub 登录后发布内容或保存草稿。</p><Alert message={c.memberError} /><Link className="button primary" href={c.login}>使用 GitHub 登录</Link></div>;
  return <div className="page-grid publish-grid"><form className="main-column publish-form" onSubmit={submit} noValidate><div className="page-intro"><div><div className="eyebrow">分享，让实践继续</div><h1>{params.edit ? "\u7F16\u8F91\u4E3B\u9898" : resource ? "\u63A8\u8350\u4E00\u4E2A\u8D44\u6E90" : "\u53D1\u5E03\u5185\u5BB9"}</h1><p>{resource ? "\u63A8\u8350\u4F60\u8BA4\u4E3A\u503C\u5F97\u5C1D\u8BD5\u7684\u5DE5\u5177\u3001\u9879\u76EE\u6216\u6A21\u578B\u3002" : "\u5206\u4EAB\u65B9\u6CD5\u3001\u8BB0\u5F55\u8FC7\u7A0B\uFF0C\u6216\u63D0\u51FA\u4E00\u4E2A\u5177\u4F53\u95EE\u9898\u3002"}</p></div></div><nav className="tabs"><Link className={!resource ? "selected" : ""} href={queryPath("/publish", { domain: form.domainId, node: form.nodeId })}>方案与讨论</Link><Link className={resource ? "selected" : ""} href={queryPath("/publish-resource", { domain: form.domainId, node: form.nodeId })}>推荐资源</Link></nav><div className="form-columns"><div className="form-field"><label htmlFor="domain">所属领域 <b>*</b></label><select id="domain" value={form.domainId} onChange={(e) => set("domainId", e.target.value)}><option value="">选择一个领域</option>{c.taxonomy.domains.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div><div className="form-field"><label htmlFor="node">主题节点 <b>*</b></label><select id="node" value={form.nodeId} disabled={!form.domainId} onChange={(e) => set("nodeId", e.target.value)}><option value="">选择具体节点</option>{nodesFor(c.taxonomy, form.domainId).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></div></div>
 {resource ? <><div className="form-field"><label htmlFor="resource-name">资源名称 <b>*</b></label><input id="resource-name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={150} placeholder="项目或工具的名称" /></div><div className="form-field"><label htmlFor="resource-url">项目链接 <b>*</b></label><input id="resource-url" value={form.url} onChange={(e) => set("url", e.target.value)} maxLength={1800} placeholder="https://github.com/owner/project" /><small>相同项目会指向已有资源，避免重复收录。</small></div><div className="form-field"><label htmlFor="kind">资源类型</label><select id="kind" value={form.kind} onChange={(e) => set("kind", e.target.value)}>{Object.entries(resourceKinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>{[["summary", "\u4E00\u53E5\u8BDD\u7B80\u4ECB", 1e3], ["usage", "\u53EF\u4EE5\u7528\u6765\u505A\u4EC0\u4E48", 4e3], ["requirements", "\u4F7F\u7528\u6761\u4EF6", 2e3]].map(([k, label, max]) => <div className="form-field" key={k}><label htmlFor={k}>{label}</label><textarea id={k} rows={3} maxLength={max} value={form[k]} onChange={(e) => set(k, e.target.value)} /></div>)}<div className="form-field"><label htmlFor="extra">补充节点（可选，最多 8 个）</label><select id="extra" multiple value={form.extraNodeIds} onChange={(e) => set("extraNodeIds", [...e.target.selectedOptions].map((o) => o.value))}>{c.taxonomy.nodes.filter((n) => n.id !== form.nodeId).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select><small>资源可以在多个主题中被发现，资料与讨论仍属于同一条记录。</small></div><div className="form-field"><label htmlFor="tags">标签</label><input id="tags" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="用顿号分隔，例如：MCP、Python、本地运行" /></div></> : <><div className="form-field"><label>内容类型</label><div className="type-options">{Object.entries(contentTypes).map(([k, label]) => <button key={k} type="button" className={"filter-chip" + (form.contentType === k ? " selected" : "")} aria-pressed={form.contentType === k} onClick={() => set("contentType", k)}>{label}</button>)}</div></div><div className="form-field"><label htmlFor="title">标题 <b>*</b></label><input id="title" maxLength={100} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="用一句话说明你要分享或解决什么" /></div><div className="form-field"><label htmlFor="body">正文</label><div className="editor"><div className="editor-toolbar"><span>支持基础 Markdown</span><button type="button" className="text-button" onClick={() => setPreview(!preview)}>{preview ? "\u7EE7\u7EED\u7F16\u8F91" : "\u9884\u89C8"}</button></div>{preview ? <div className="markdown-preview"><Markdown text={form.body || "\u5199\u4E0B\u4F60\u7684\u76EE\u6807\u3001\u8FC7\u7A0B\u4E0E\u7ED3\u8BBA\u3002"} /></div> : <textarea id="body" value={form.body} onChange={(e) => set("body", e.target.value)} maxLength={12e3} rows={14} placeholder={"\u4F60\u60F3\u5B8C\u6210\u4EC0\u4E48\uFF1F\n\n\u5C1D\u8BD5\u4E86\u54EA\u4E9B\u65B9\u6CD5\uFF1F\u9047\u5230\u4E86\u4EC0\u4E48\u95EE\u9898\uFF1F\n\n\u628A\u73AF\u5883\u3001\u6761\u4EF6\u548C\u5173\u952E\u6B65\u9AA4\u4E00\u8D77\u5199\u4E0B\u6765\u3002"} />}</div></div><div className="form-field"><label>关联资源</label><div className="selected-resources">{refs.map((r) => <span className="resource-chip" key={r.id}>{r.name}<button type="button" aria-label={"\u79FB\u9664" + r.name} onClick={() => setRefs(refs.filter((i) => i.id !== r.id))}>×</button></span>)}<button type="button" className="button small" onClick={() => setPicker(true)}><Icon name="plus" size={14} />选择资源</button></div></div></>}
 <Alert message={error} /><footer className="publish-footer"><div>请分享真实、有帮助的内容，尊重项目许可与他人贡献。</div><button type="button" className="button" disabled={busy} onClick={save}>保存草稿</button><button className="button primary" disabled={busy}>{busy ? "\u6B63\u5728\u4FDD\u5B58\u2026" : params.edit ? "\u4FDD\u5B58\u4FEE\u6539" : resource ? "\u63A8\u8350\u8D44\u6E90" : "\u53D1\u5E03\u5185\u5BB9"}<Icon name="arrow" size={15} /></button></footer></form><aside className="right-rail"><section><h3>让分享更容易被理解</h3><p>选择最贴近内容的节点。说明你的目标、环境和限制，引用用到的资源。</p></section><section><h3>从实践出发</h3><p>可以写成功的方法，也可以写失败的尝试。具体的信息，能帮助讨论继续。</p><Link className="text-button" href="/guide">查看社区指南<Icon name="arrow" size={14} /></Link></section></aside>{picker && <ResourcePicker selected={refs} onClose={() => setPicker(false)} onDone={(items) => {
    setRefs(items);
    setPicker(false);
  }} />}</div>;
}
export {
  Publish
};
