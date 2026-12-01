# CNMCP

AI 应用方案与实践社区。围绕 8 个领域、40 个主题节点，连接资源、问题和实践经验。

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
- `docs/deployment.md`：部署与回滚。

分类以社区后端的完整基线为准。主题类型与节点分离；资源有一个主节点，可有补充节点。未分类历史资源保留详情链接，在 CMS 继续整理后进入新目录。
