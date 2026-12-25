# APIFLOW 发布说明

## 1. 生产构建

```bash
npm ci
npm run build
```

构建产物在 `dist/`。

## 2. 静态部署

把 `dist/` 中的全部文件上传到静态托管、Nginx 或对象存储 + CDN 即可。

本项目使用 React Router（BrowserRouter），需要将未知路径回退到 `index.html`：

- **Netlify / Cloudflare Pages**：`public/_redirects` 会随构建进入 `dist/`，已配置：
  `/*    /index.html   200`
- **Vercel**：根目录 `vercel.json` 已配置对所有路径重写到 `/index.html`。
- **Nginx**：

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

- **GitHub Pages**：需要额外提供 `404.html` 回退到首页，或部署到支持 SPA rewrite 的托管服务。

如果部署在子路径（例如 `/aiflow/`），请在 `vite.config.ts` 设置 `base` 后重新构建。

## 3. 数据与发布前检查

- 这是前端演示原型：用户、资源、提现、角色、日志与语言设置保存在浏览器 `localStorage`，不连接真实认证、支付、结算或模型网关。
- 演示管理员账号在 README 中公开（`admin@aiflow.cn`），正式对外发布前请移除演示账号或接入后端认证 / RBAC。
- 真实上线前需要后端实现：注册登录、密码哈希与重置、对象 / 密钥加密托管、提现与支付、通知推送、审计日志不可篡改、管理员权限校验。
- 品牌字体 `Geist` 位于 `public/fonts/geist-latin.woff2`。

## 4. 验证

```bash
npm run typecheck
npm run build
node tools/flow-test.mjs
node tools/extra-test.mjs
node tools/role-test.mjs
node tools/role-extra-test.mjs
node tools/i18n-test.mjs
```
