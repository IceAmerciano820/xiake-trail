# 霞客 · AI 徒步路线助手

江湖风格徒步路线助手，包含 52 条路线、实时天气、中国地图、路线攻略、装备与交通详情，以及本地 AI 推荐代理。

## 目录结构

- `index.html`：页面结构
- `styles.css`：江湖主题样式
- `app.js`：前端交互逻辑
- `data/routes.js`：路线数据
- `server.js`：本地静态服务器与 AI 代理

## 本地运行

最简单的方法：

1. 双击“设置AI密钥.bat”，粘贴 API Key
2. 双击“启动霞客.bat”

如果使用 DeepSeek：

1. 双击“设置DeepSeek密钥.bat”，粘贴 DeepSeek API Key
2. 双击“启动霞客.bat”

也可以手动设置环境变量：

```powershell
$env:OPENAI_API_KEY="你的 Key"
$env:OPENAI_BASE_URL="https://api.openai.com/v1"
$env:OPENAI_MODEL="gpt-4.1-mini"
```

2. 启动：

```powershell
node server.js
```

3. 打开：

```text
http://localhost:8787
```

## AI 代理说明

浏览器不再保存 API Key，前端只请求本地 `/api/ai`。真正的 OpenAI 调用由 `server.js` 完成，环境变量 `OPENAI_API_KEY` 只存在于服务器进程。

如果你使用 Azure、DeepSeek 或其他 OpenAI 兼容接口，修改 `OPENAI_BASE_URL` 和 `OPENAI_MODEL` 即可。

## 公开部署前必须处理

1. 不要直接暴露 `OPENAI_API_KEY`
2. 为 `/api/ai` 增加限流、日志和异常监控
3. 把自动生成路线标记为“待核实”，不要显示为已开放
4. 高风险路线和野线必须显著提示风险
5. 补充用户协议、隐私政策和免责声明
6. 部署环境建议使用 HTTPS
7. 若面向中国大陆用户，需要评估 ICP 备案、地图资质和数据合规要求

## 部署到 Node 平台

在 Railway、Render、Fly.io 或自有服务器上设置：

```text
PORT=8787
OPENAI_API_KEY=你的 Key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4.1-mini
```

启动命令：

```bash
npm start
```

平台会自动使用 `package.json` 中的 `start` 脚本。

## 免费部署到 Cloudflare Pages

推荐使用 Cloudflare Pages，静态页面和 AI 代理都可以免费运行。

1. 把项目推送到 GitHub
2. 在 Cloudflare Pages 创建项目并连接仓库
3. 构建命令留空，输出目录填 `/`
4. 在 Pages 项目的环境变量中添加：

```text
OPENAI_API_KEY=你的 Key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4.1-mini
```

5. 部署后访问 Cloudflare 提供的 `*.pages.dev` 域名

前端已经会自动使用同域名的 `/api/ai`，无需额外修改。

## 部署到 Vercel

如果你更习惯 GitHub + Vercel，按下面步骤操作。

1. 把项目推送到 GitHub
2. 打开 Vercel 并选择 Import Project
3. 连接 GitHub 仓库
4. Framework 选择 Other
5. Build Command 留空
6. Output Directory 留空或填 `/`
7. 添加环境变量：

```text
OPENAI_API_KEY=你的 Key
OPENAI_BASE_URL=https://api.deepseek.com/v1
OPENAI_MODEL=deepseek-chat
```

8. 点击 Deploy

Vercel 会：

- 自动托管 `index.html`、`styles.css`、`app.js` 等静态文件
- 使用 `api/ai.js` 处理 `/api/ai`
- 使用 `api/ai/health.js` 处理 `/api/ai/health`

部署完成后，把生成的 `https://你的项目.vercel.app` 链接发到微信即可。
