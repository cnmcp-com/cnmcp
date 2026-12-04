# CNMCP

AI 应用方案与实践社区。围绕 8 个领域、48 个主题节点，连接资源、问题和实践经验。每个领域均设教程节点，汇集对应课程、教学示例与实践资料。

正式前端为 React 19 + Cloudflare Workers SSR。同源 API 通过 `COMMUNITY` Service Binding 调用社区后端；GitHub 登录、CMS、运营账号和固定 MCP 密钥由后端统一管理。生产页面没有示例账号、模拟互动或 localStorage 业务数据。

## 本地开发

Node.js 22.13 或以上。先在相邻的 `cnmcp-server` 仓库运行 `npm ci`、`npm start`，再启动前端：

```sh
npm ci
npm start
```

打开 http://localhost:3000。后端默认 http://127.0.0.1:8787。可通过 `CNMCP_WEB_PORT` 和 `CNMCP_LOCAL_API_URL` 调整端口。修改代码后重新启动，启动时会构建最新页面与资源。

```sh
npm test
npm run build
npm run deploy
```

构建生成 `apps/web/dist/worker.mjs`，包含 SSR 页面和带内容哈希的 JS/CSS。服务端输出正文与元数据，浏览器继续处理交互。静态资源按哈希长期缓存，页面与私有接口不共享缓存。

## 结构

- `apps/web/components/`：全局布局、发现、列表、详情、发布与个人内容。
- `apps/web/src/`：路由数据、页面入口、浏览器 hydration、Worker 与样式。
- `apps/web/lib/`：同源接口、OAuth 跳转和导航。
- `packages/contracts/`：内容类型、资源类型及接口约定。

分类以社区后端的完整基线为准。主题类型与节点分离；资源有一个主节点，可有补充节点。未分类历史资源保留详情链接，在 CMS 继续整理后进入新目录。


### 图文发布与 Markdown

文章正文、资源用途及使用条件提供 Markdown 编辑、同效果预览、图片选择/粘贴/拖入。详情页和回复统一支持多级标题、嵌套列表、任务列表、表格、引用、图片、行内代码及围栏代码块；表格和长代码可横向滚动，图片自适应宽度。原始 HTML 不执行，图片和链接仅接受 HTTPS 或站内路径。代码块保留语言标记，当前不做语法高亮。

图片由社区后端 R2 服务保存，前端不持有存储凭据。首次上线按后端 README 创建 `cnmcp-images` 桶并应用 `0006_media.sql`。

Markdown 使用 `apps/web/vendor/marked/` 中的 Marked 17.0.5（MIT）词法分析器，渲染为 React 元素，未使用 `dangerouslySetInnerHTML`。由于开发环境无法访问 npm，解析器以原版 ESM 和许可证随仓库保存。
