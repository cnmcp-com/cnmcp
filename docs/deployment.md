# CNMCP 3.0 部署

生产使用四个 Worker：

| Worker | 职责 |
| --- | --- |
| cnmcp-web | React SSR 页面、内容哈希静态资源、同源 API 与 OAuth 转发 |
| cnmcp-server-v2 | 社区业务、GitHub 登录、资料同步、通知；名称保留以维持现有服务绑定 |
| cnmcp-cms | 独立后台认证与内容管理，admin.cnmcp.com |
| cnmcp-content-mcp | 固定密钥鉴权的内容 MCP，mcp.cnmcp.com/mcp |

社区库为 `cnmcp-community-v3`，后台认证库沿用 `cnmcp-cms-auth`。站点域名为 https://www.cnmcp.com。公开访问域名不改变。

## 数据库

`cnmcp-server/migrations/community/0001_schema.sql` 与 `0002_taxonomy.sql` 是完整新库基线，只能应用到新空库。不能在旧版生产库上重放。新库自带 8/40 分类，不带演示账号、主题或互动。

本次重建保留旧库作为回滚来源，账号与运营固定密钥按必要字段在同账户内定向复制，密钥值不导出。GitHub 身份关联保留；临时 OAuth 状态与会话不复制，切换后需要重新登录。

新库已记录两条 D1 迁移账目。后续 `npm run db:remote` 不会重放基线。发布工作流直接采用仓库内的新版数据库绑定；需要更换数据库时显式运行配置脚本，该脚本拒绝已退役数据库。

## 检查与发布顺序

后端仓库：

```sh
npm ci
npm test
python3 tests/test_schema.py
npm run build
npm run cms:build
npm run mcp:build
npm run db:remote
npm run deploy
npm run cms:deploy
npm run mcp:deploy
```

前端仓库：

```sh
npm ci
npm test
npm run deploy
node scripts/smoke-deployment.mjs https://www.cnmcp.com
```

现有 GitHub OAuth App 和 Workers Secrets 继续使用，回调为 `https://www.cnmcp.com/auth/github/callback`。部署须保留社区 Worker 的 `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET` 以及其它现有 Secret。CMS 的认证数据库、密码散列和权限不重置，MCP 密钥不重新签发。

CLI 无法联网时，可以用 Cloudflare API 上传同一构建产物。上传 metadata 的 `main_module` 指向构建文件，配置与仓库 Wrangler 文件一致，更新旧 Worker 时用 `keep_bindings: ["secret_text"]` 保留 Secrets。CMS 构建会把本地 AdminLTE CSS 一同打包，不依赖外部 CDN。

## 验证

检查 `/health` 返回版本 3.0、领域数 8；分类接口返回 40 个节点。验证领域/节点页、资源筛选、讨论与资源详情、搜索、两类草稿、发布、登录返回、CMS 和 MCP。所有 Star 趋势使用已观测数据。

已确认分类的历史资源进入新目录，未分类记录在 CMS 保留且原详情链接继续有效。不要用模拟互动填补空节点。

## 回滚

先确定本次切换后是否已有新写入。Worker 版本回滚不会恢复数据库。需要回滚整站时，同时恢复上一版本社区 Worker 及旧社区库绑定，再恢复前端、CMS 和 MCP 对应版本；保留切换后的新库供核对新写入。不要删除旧库或直接把新版基线应用到旧库。
