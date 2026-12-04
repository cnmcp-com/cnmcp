"use client";
import { useEffect, useRef, useState } from "react";
import { MarkdownEditor } from "./markdown-editor.jsx";
import { api } from "../lib/client.mjs";
import {
  Link, Icon, Breadcrumbs, ResourceIcon, Alert, allOrderedDomains, contentTypes, resourceKinds,
  useCommunity, discussionDomainsFor, discussionNodesFor, orderedNodesFor, labelOf, useRemote, queryPath
} from "./shared.jsx";

const TOPIC_TEMPLATES = {
  solution: "> **适用场景：**一句话说明给谁用、解决什么问题 ｜ **环境与成本：**例如 Mac / 轻量云 / 月均 ¥100\n\n## 1. 要解决什么问题\n\n## 2. 关键步骤与配置\n```bash\n# 贴出核心命令或配置片段\n```\n\n## 3. 实测效果与踩坑提醒\n",
  review: "> **测试任务：**说明样本规模与环境 ｜ **数据来源：**本人实测\n\n| 方案 / 工具 | 效果表现 | 成本或耗时 | 选型建议 |\n| :--- | :--- | :--- | :--- |\n| 方案 A | | | |\n| 方案 B | | | |\n\n## 选型结论\n",
  tutorial: "> **适合读者：**零基础 / 进阶 ｜ **前置条件：**依赖软件与预计耗时\n\n## 第一步：环境准备\n\n## 第二步：跑通效果\n\n## 常见报错排查\n",
  question: "> **想实现的效果：**一句话描述目标 ｜ **当前工具与预算：**\n\n## 已经尝试的做法\n\n## 目前卡在哪里（报错或现象）\n",
  discovery: "## 它解决了什么痛点\n\n## 实测亮点与局限\n",
  discussion: ""
};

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
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal" ref={modal} role="dialog" aria-modal="true" aria-label="选择引用资源" onKeyDown={(e) => {
      if (e.key === "Escape") onClose();
    }}>
      <header><div><h2>关联用到的开源资源</h2><p>让读者从你的方案直达对应工具。</p></div><button className="icon-button" aria-label="关闭资源选择" onClick={onClose}><Icon name="close" /></button></header>
      <div className="picker-search"><Icon name="search" /><input aria-label="搜索资源" placeholder="搜索资源名称或用途" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="picker-list">
        {results.loading ? <p className="loading">正在搜索…</p> : results.error ? <Alert message={results.error} /> : !rows.length ? <p className="empty">没有找到资源，可以先去资源库推荐一个。</p> : rows.map((r) => {
          const checked = items.some((i) => i.id === r.id);
          return <button className={"picker-row" + (checked ? " selected" : "")} key={r.id} onClick={() => setItems(checked ? items.filter((i) => i.id !== r.id) : items.length < 12 ? [...items, r] : items)} aria-pressed={checked}>
            <ResourceIcon item={r} small />
            <span><strong>{r.name}</strong><small>{r.summary}</small></span>
            <span className="picker-checkbox">{checked && <Icon name="check" size={13} />}</span>
          </button>;
        })}
      </div>
      <footer><span>已选择 {items.length} / 12 个资源</span><button className="button primary" onClick={() => onDone(items)}>完成关联</button></footer>
    </div>
  </div>;
}

function Publish({ kind, params }) {
  const c = useCommunity(), resource = kind === "resource";
  const initialType = params.type || "solution";
  const [form, setForm] = useState({
    title: "", body: (!resource && !params.edit && !params.draft) ? (TOPIC_TEMPLATES[initialType] || "") : "",
    domainId: params.domain || "", nodeId: params.node || "", contentType: initialType,
    name: "", url: "", summary: "", usage: "", requirements: "", kind: "tool",
    extraNodeIds: [], tags: ""
  });
  const [editingTopicId, setEditingTopicId] = useState(params.edit || "");
  const [refs, setRefs] = useState([]), [draftId, setDraftId] = useState(params.draft || ""), [picker, setPicker] = useState(false);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [loading, setLoading] = useState(!!(params.draft || params.edit)), [done, setDone] = useState(null);
  const [uploadCount, setUploadCount] = useState(0);
  const uploadState = (active) => setUploadCount((n) => n + (active ? 1 : -1));
  const key = useRef(null);

  const set = (name, value) => {
    setForm((f) => {
      const next = { ...f, [name]: value, ...(name === "domainId" ? { nodeId: "" } : {}) };
      if (name === "contentType" && !editingTopicId) {
        const untouched = !f.body.trim() || Object.values(TOPIC_TEMPLATES).includes(f.body);
        if (untouched) next.body = TOPIC_TEMPLATES[value] || "";
      }
      return next;
    });
    setError("");
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (params.draft) {
          if (!c.member) return;
          const d = await api("/me/drafts/" + params.draft);
          if (d.kind !== kind) throw new Error("草稿类型与当前发布页不符。");
          const p = JSON.parse(d.payload_json);
          let expectedVersion = p.expectedVersion;
          const targetEditId = d.editing_topic_id || p.editingTopicId || "";
          if (targetEditId) {
            const latest = await api("/topics/" + targetEditId);
            expectedVersion = latest.version;
          }
          if (!cancelled) {
            if (targetEditId) setEditingTopicId(targetEditId);
            setForm((f) => ({
              ...f, ...p, expectedVersion,
              kind: resource ? p.resourceKind || (["link", "model", "skill", "tool", "library"].includes(p.kind) ? p.kind : "tool") : f.kind,
              tags: Array.isArray(p.tags) ? p.tags.join("、") : p.tags || ""
            }));
            setRefs(await Promise.all((p.resourceIds || []).map((id) => api("/resources/" + id))));
          }
        } else if (params.edit) {
          const t = await api("/topics/" + params.edit);
          if (!cancelled) {
            setEditingTopicId(params.edit);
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
    return () => { cancelled = true; };
  }, [params.draft, params.edit, params.resource, kind]);

  const payload = () => ({
    ...form,
    title: resource ? form.name.slice(0, 100) : form.title,
    tags: form.tags.split(/[、,，]/).map((t) => t.trim()).filter(Boolean),
    resourceIds: refs.map((r) => r.id),
    kind: resource ? form.kind : void 0,
    ...(editingTopicId ? { editingTopicId } : {}),
    ...(draftId ? { draftId } : {})
  });

  async function save() {
    if (!c.requireLogin()) return;
    if (uploadCount) return setError("请等待图片上传完成。");
    setBusy(true);
    setError("");
    try {
      const r = await api("/me/drafts" + (draftId ? "/" + draftId : ""), {
        method: draftId ? "PATCH" : "POST",
        body: { ...payload(), resourceKind: resource ? form.kind : void 0, kind }
      });
      setDraftId(r.id);
      c.toast("草稿已保存，可在我的草稿中继续编辑");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    if (!c.requireLogin()) return;
    if (uploadCount) return setError("请等待图片上传完成。");
    if (!form.domainId || !form.nodeId) return setError("请选择领域和节点。");
    if (resource) {
      if (!form.name.trim()) return setError("请输入资源名称。");
      try {
        const url = new URL(form.url);
        const host = url.hostname.toLowerCase().replace(/^www\./, "");
        if (url.protocol !== "https:" || url.username || url.password || !["github.com", "huggingface.co"].includes(host)) throw new Error();
      } catch { return setError("目前仅支持接入 GitHub 仓库或 Hugging Face 项目链接（HTTPS）。"); }
    } else if (form.title.trim().length < 4) return setError("标题至少 4 个字符。");
    const data = payload(), signature = JSON.stringify(data);
    if (key.current?.signature !== signature) key.current = { signature, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const targetUrl = resource ? "/resources" : "/topics" + (editingTopicId ? "/" + editingTopicId : "");
      const result = await api(targetUrl, { method: editingTopicId ? "PATCH" : "POST", body: data, requestKey: key.current.id });
      setDone(result);
      c.refreshMember();
    } catch (e2) { setError(e2.message); }
    finally { setBusy(false); }
  }

  const domainOptions = resource || editingTopicId ? allOrderedDomains(c.taxonomy) : discussionDomainsFor(c.taxonomy);
  const nodeOptions = form.domainId
    ? (resource || editingTopicId ? orderedNodesFor(c.taxonomy, form.domainId) : discussionNodesFor(c.taxonomy, form.domainId))
    : [];

  const crumbs = [
    { label: "首页", href: "/" },
    { label: editingTopicId ? "编辑主题" : resource ? "推荐开源资源" : "发布与提问", current: true }
  ];

  if (done) {
    return <div className="success-screen">
      <span className="success-icon"><Icon name="check" size={30} /></span>
      <h1>{resource ? done.created ? "资源已推荐" : "这个资源已在社区收录" : editingTopicId ? "修改已保存" : "你的内容已发布"}</h1>
      <p>{resource ? "继续分享它在实际任务中的用法，让项目和实践讨论连接起来。" : "你的经验与实测记录，能帮同路人少走弯路。"}</p>
      <div>
        <Link className="button primary" href={"/" + (resource ? "resource" : "topic") + "/" + done.id}>查看{resource ? "资源" : "内容"}<Icon name="arrow" size={14} /></Link>
        <Link className="button" href="/">返回首页</Link>
      </div>
    </div>;
  }

  if (!c.ready || (c.member && loading)) return <p className="loading">正在加载发布表单…</p>;
  if (!c.member) {
    return <div className="page-grid publish-grid">
      <div className="main-column publish-preview-card">
        <Breadcrumbs items={crumbs} />
        <div className="page-intro">
          <div>
            <h1>{resource ? "推荐开源资源" : "发布实战方案或提问求助"}</h1>
            <p>{resource ? "提交 GitHub 仓库或 Hugging Face 项目链接，系统会自动同步 Star 趋势、语言与协议信息。" : "无论是分享可复现方案、工具横评，还是带着具体报错向同行求助，切换类型即可载入写作模板。"}</p>
          </div>
        </div>
        <nav className="tabs">
          <Link className={!resource ? "selected" : ""} href={queryPath("/publish", { domain: form.domainId || null, node: form.nodeId || null, type: form.contentType })}>方案与求助</Link>
          <Link className={resource ? "selected" : ""} href={queryPath("/publish-resource", { domain: form.domainId || null, node: form.nodeId || null })}>推荐开源项目</Link>
        </nav>
        {!resource ? <div className="publish-guest-guide">
          <div className="type-options">
            {Object.entries(contentTypes).map(([k, label]) => <button key={k} type="button" className={"filter-chip" + (form.contentType === k ? " selected" : "")} aria-pressed={form.contentType === k} onClick={() => set("contentType", k)}>{label}</button>)}
          </div>
          <div className="guest-template-box">
            <span className="guest-template-label">{"「" + (contentTypes[form.contentType] || "方案") + "」写作骨架预览"}</span>
            <pre>{TOPIC_TEMPLATES[form.contentType] || "自由交流你在 AI 工具选型、接入或工程化落地中的思考与发现。"}</pre>
          </div>
        </div> : <div className="guest-template-box">
          <span className="guest-template-label">推荐资源所需信息</span>
          <ul>
            <li><strong>项目链接：</strong>支持 HTTPS 的 GitHub 仓库或 Hugging Face 模型/Space/数据集地址</li>
            <li><strong>一句话中文说明：</strong>用平实语言概括它解决什么问题（自动关联对应领域与节点）</li>
            <li><strong>可选补充：</strong>实战用途、环境/显存/费用边界，以及「实战教程」等标签</li>
          </ul>
        </div>}
        <Alert message={c.memberError} />
        <div className="publish-guest-cta">
          <a className="button primary" href={c.directGithubLogin || c.login}>{"使用 GitHub 登录后" + (resource ? "推荐项目" : "开始撰写")}<Icon name="arrow" size={14} /></a>
          <span className="muted">支持云端保存草稿与粘贴上传 WebP 配图</span>
        </div>
      </div>
      <aside className="right-rail">
        <section className="rail-card">
          <h3>遇到卡点欢迎直接发「求助」</h3>
          <p>写清想实现的目标、已尝试的做法与关键报错信息，同行更容易直接给出可操作的建议。</p>
        </section>
        <section className="rail-card">
          <h3>真实与边界同等重要</h3>
          <p>不仅欢迎成功方案，也欢迎记录失败尝试、成本测算和踩坑边界。</p>
          <Link className="text-button" href="/guide">查看社区指南<Icon name="arrow" size={14} /></Link>
        </section>
      </aside>
    </div>;
  }

  return <div className="page-grid publish-grid">
    <form className="main-column publish-form" onSubmit={submit} noValidate>
      <Breadcrumbs items={crumbs} />
      <div className="page-intro">
        <div>
          <h1>{editingTopicId ? "编辑主题" : resource ? "推荐开源资源" : "发布与提问"}</h1>
          <p>{resource ? "目前支持接入 GitHub 仓库与 Hugging Face 项目；归属教程节点或打上「教程」标签的资源会自动汇入教程栏目，同时保留在资源库中。" : "选择最贴近场景的讨论节点；切换内容类型可自动载入对应写作骨架。"}</p>
        </div>
      </div>

      <nav className="tabs">
        <Link className={!resource ? "selected" : ""} href={queryPath("/publish", { domain: form.domainId, node: form.nodeId })}>方案与求助</Link>
        <Link className={resource ? "selected" : ""} href={queryPath("/publish-resource", { domain: form.domainId, node: form.nodeId })}>推荐资源</Link>
      </nav>

      <div className="form-columns">
        <div className="form-field">
          <label htmlFor="domain">所属领域 <b>*</b></label>
          <select id="domain" value={form.domainId} onChange={(e) => set("domainId", e.target.value)}>
            <option value="">选择一个领域</option>
            {domainOptions.map((d) => <option key={d.id} value={d.id}>{labelOf(d)}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="node">主题节点 <b>*</b></label>
          <select id="node" value={form.nodeId} disabled={!form.domainId} onChange={(e) => set("nodeId", e.target.value)}>
            <option value="">选择具体节点</option>
            {nodeOptions.map((n) => <option key={n.id} value={n.id}>{labelOf(n)}</option>)}
          </select>
        </div>
      </div>

      {resource ? <>
        <div className="form-field"><label htmlFor="resource-name">项目名称 <b>*</b></label><input id="resource-name" value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={150} placeholder="项目或模型名称" /></div>
        <div className="form-field"><label htmlFor="resource-url">开源项目链接（仅 GitHub / Hugging Face） <b>*</b></label><input id="resource-url" value={form.url} onChange={(e) => set("url", e.target.value)} maxLength={1800} placeholder="https://github.com/owner/repo 或 https://huggingface.co/org/model" /><small>仅接入 GitHub 仓库与 Hugging Face 项目；GitHub 仓库会自动同步 Star 趋势、语言、协议与简介。</small></div>
        <div className="form-field"><label htmlFor="kind">资源类型</label><select id="kind" value={form.kind} onChange={(e) => set("kind", e.target.value)}>{Object.entries(resourceKinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        {[["summary", "一句话中文说明（类似 HelloGitHub 推荐语）", 1e3], ["usage", "可以用来做什么", 4e3], ["requirements", "使用条件（显存 / 网络 / 费用）", 2e3]].map(([k, label, max]) => <div className="form-field" key={k}>
          <label htmlFor={k}>{label}</label>
          {k === "summary" ? <textarea id={k} rows={3} maxLength={max} value={form[k]} onChange={(e) => set(k, e.target.value)} /> : <MarkdownEditor onUploadState={uploadState} id={k} rows={5} maxLength={max} value={form[k]} onChange={(value) => set(k, value)} />}
        </div>)}
        <div className="form-field"><label htmlFor="tags">标签</label><input id="tags" value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="用顿号分隔，例如：Claude、MCP、实战教程" /><small>选择「xxx 教程」节点或添加含「教程」字样的标签，该资源会自动展示在「教程」页面中。</small></div>
      </> : <>
        <div className="form-field">
          <label>内容类型</label>
          <div className="type-options">{Object.entries(contentTypes).map(([k, label]) => <button key={k} type="button" className={"filter-chip" + (form.contentType === k ? " selected" : "")} aria-pressed={form.contentType === k} onClick={() => set("contentType", k)}>{label}</button>)}</div>
        </div>
        <div className="form-field"><label htmlFor="title">标题 <b>*</b></label><input id="title" maxLength={100} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="用一句话说明你的方案、实测结论或遇到的问题" /></div>
        <div className="form-field"><label htmlFor="body">正文</label><MarkdownEditor onUploadState={uploadState} id="body" value={form.body} onChange={(value) => set("body", value)} placeholder="写下适用场景、关键步骤、配置片段与踩坑复盘…" /></div>
        <div className="form-field">
          <label>关联开源资源（正文中的普通外部网页仅作为超链接，不生成工具卡片）</label>
          <div className="selected-resources">
            {refs.map((r) => <span className="resource-chip" key={r.id}>{r.name}<button type="button" aria-label={"移除" + r.name} onClick={() => setRefs(refs.filter((i) => i.id !== r.id))}>×</button></span>)}
            <button type="button" className="button small" onClick={() => setPicker(true)}><Icon name="plus" size={14} />选择资源</button>
          </div>
        </div>
      </>}

      <Alert message={error} />
      <footer className="publish-footer">
        <div>请分享真实、可验证的经验；引用外部公开数据请注明来源。</div>
        <button type="button" className="button" disabled={busy || uploadCount > 0} onClick={save}>保存草稿</button>
        <button className="button primary" disabled={busy || uploadCount > 0}>{busy ? "正在保存…" : editingTopicId ? "保存修改" : resource ? "推荐资源" : "发布内容"}<Icon name="arrow" size={14} /></button>
      </footer>
    </form>

    <aside className="right-rail">
      <section className="rail-card">
        <h3>写好一篇实践方案</h3>
        <p>在正文开头用引用块简明写清适用场景、硬件/网络环境和预估成本，读者一眼就能判断是否适用。</p>
      </section>
      <section className="rail-card">
        <h3>真实与边界同等重要</h3>
        <p>不仅欢迎成功方案，也欢迎记录失败尝试和踩坑边界。</p>
        <Link className="text-button" href="/guide">查看社区指南<Icon name="arrow" size={14} /></Link>
      </section>
    </aside>
    {picker && <ResourcePicker selected={refs} onClose={() => setPicker(false)} onDone={(items) => { setRefs(items); setPicker(false); }} />}
  </div>;
}

export {
  Publish
};
