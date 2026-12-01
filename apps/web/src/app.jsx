import React from "react";
import Community from "../components/community.jsx";
import { NavigationContext } from "../lib/navigation.jsx";
import { githubLoginPath } from "../lib/login.mjs";
function App({ page }) {
  if (page.section === "login") {
    const messages = { unavailable: "GitHub \u767B\u5F55\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002", cancelled: "\u4F60\u5DF2\u53D6\u6D88 GitHub \u6388\u6743\uFF0C\u53EF\u4EE5\u91CD\u65B0\u767B\u5F55\u3002", expired: "\u8FD9\u6B21\u767B\u5F55\u8BF7\u6C42\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002" };
    return <main className="site-main"><section className="login-panel"><a className="brand" href="/"><img src="/cnmcp-icon.svg" width="36" height="36" alt="" /><strong>CNMCP</strong></a><div className="eyebrow">AI 应用方案与实践社区</div><h1>登录 CNMCP</h1><p>收藏可用的工具，记录自己的实践。</p>{messages[page.params.error] && <p className="login-message" role="alert">{messages[page.params.error]}</p>}<div className="login-actions"><a className="button primary" href={githubLoginPath(page.params.return)}>使用 GitHub 登录</a><a className="button" href="/">返回首页</a></div></section></main>;
  }
  return <NavigationContext.Provider value={page.pathname}><Community {...page} /></NavigationContext.Provider>;
}
export {
  App as default
};
