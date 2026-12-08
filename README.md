# Skills House · AI 开源项目库

每天同步 GitHub 上的 **AI 开源项目**，用一个静态站点展示：项目名称、作者、星数、**是否支持商用**、
README 全文、以及一段可直接丢给智能体执行的安装提示词。

收录范围不限于技能包，覆盖整个 AI 生态：

| 类型 | 说明 |
| --- | --- |
| 技能包 skill | Agent Skills / Claude Skills / Prompt Skills |
| MCP 服务 mcp | Model Context Protocol 服务端 |
| 框架 / SDK framework | Agent 框架、编排层、RAG 框架 |
| AI 应用 app | 聊天客户端、桌面应用、工作流平台 |
| 模型 model | 权重、推理、微调、量化 |
| 工具 tool | CLI、抓取、监控、网关 |

搜索覆盖 AI 生态的多个 GitHub topic（llm / rag / mcp / ai-agents / generative-ai / chatbot / prompt-engineering /
llmops / vector-database / embeddings / fine-tuning / speech / diffusion / claude-code / multimodal 等），
每个 topic 最多翻 2 页 × 100 条；去重并过滤低于 40 Star 的仓库后，所有类型都不设单类配额或总收录上限，并按 Star 排序。实际数量仍受 topic 覆盖范围、每个 topic 的页数和符合过滤条件的仓库影响。遇到 API 抓取失败时任务会失败并保留已有数据，不再用不完整结果覆盖。需要时可通过 `--limit` 主动指定总数上限；默认不限制。

## README 多语言

抽屉里的 README 支持语言切换。抓取逻辑：

1. 先取默认 README（`README.md`），按中／日／韩字符占比判断它的语言；
2. 从默认 README 里解析 `[中文](README.zh-CN.md)` 这类语言切换链接；
3. 再探测常见命名：`README.zh-CN.md`、`README.zh.md`、`README_zh.md`、`README.cn.md`、
   `README.ja.md`、`README.ko.md`、`README.ru.md`、`README.es.md`、`README.fr.md`、`README.de.md`、`README.pt-BR.md`；
4. 递归扫描仓库文件树，并保留 README 语言链接中的子目录路径；发现 `README.<locale>.md`、`README_<locale>.md` 以及 `translations/zh/README.md` 等语言版本。区域语言也分开保留，例如 `zh-CN` 与 `zh-TW`。可识别的语言版本不再限制为 3 个，默认语言排第一。

已有项目可以单独补抓 README 多语言，不必重新搜索 GitHub 项目：在仓库 **Actions → 每日同步 AI 开源项目数据 → Run workflow** 选择 `refresh-readmes`。该模式重扫已收录项目的默认 README 和完整文件树，并更新 README 分片及语言标签。

有中文 README 的项目会在卡片上标一个「中文」小徽章，方便中文用户直接判断。

## 机翻：单语仓库的兜底

最近一次重刷覆盖 515 个项目，其中 221 个提供多个 README 语言版本，294 个仅发现一种语言版本。多语言版本按区域代码分别保留（如简体与繁体中文）。后续可从 Actions 手动运行 `refresh-readmes` 重新扫描。
这些项目在 README 区域会多出一个带虚线的「机翻」标签（如 `中文 机翻` / `English 机翻`），点它才真正开始翻译：

- **本地优先**：能拿到浏览器内置翻译（Chrome Translator API）就用它——本地推理、无额度限制；
- **网络兜底**：否则依次尝试 Google translate 的 gtx 端点、MyMemory（免费、支持跨域、无需 key）；
- **熔断保护**：某个引擎连续失败两次，本次会话不再尝试，不会让每批都卡在超时上；
- **不乱翻**：代码块、表格、命令行、行内代码（`` `npm install` ``）原样保留，只翻正文段落；
- **有边界**：单次最多翻 6000 字，超出部分会标注；译文顶部常驻免责声明，随时可切回原文对照。

机翻结果只缓存在当前页面里，不写回数据文件——仓库哪天补上官方中文版，网站下次抓取就会直接用它。

## 为什么做这个

GitHub 上 AI 项目每天新增几十个，散落在 `topic:llm`、`topic:ai-agents`、`topic:mcp-server`、
`topic:agent-skills` 等十几个标签下。想看一个项目能不能用在公司产品里，得点进去翻 LICENSE、翻 README
找安装命令。这个站点把这些信息压到一张卡片 + 一个详情抽屉里。

## 目录结构

```
index.html                 # 单页应用入口
assets/style.css           # 全部样式（无构建、无 CDN 依赖）
assets/app.js              # 筛选/排序/搜索/详情抽屉/极简 Markdown 渲染
assets/translate.js        # README 机翻：浏览器内置翻译 → Google → MyMemory 三级降级
assets/translate.js        # README 机翻：浏览器内置翻译 → Google → MyMemory 三级降级
data/skills.json           # 完整数据（含 README），供二次开发或做 API
data/skills.js             # 前端元数据（首屏加载）
data/readmes/<id>.js       # README 正文分片，点开卡片才加载对应那一个
scripts/fetch.mjs          # 数据抓取器：GitHub Search API + README（含镜像兜底）
scripts/build.mjs          # 打包 _site/（只含发布需要的文件）
scripts/serve.mjs          # 本地静态服务器
.github/workflows/daily-sync.yml  # 每日 08:17 自动抓取（北京时间）并提交数据
.github/workflows/pages.yml       # 构建并发布到 GitHub Pages
```

## 界面体验

- 深色科技风视觉，采用青蓝色渐变强调、分层卡片和更宽松的项目列表间距。
- 固定使用夜色主题，不再提供浅色模式切换。
- 搜索、许可筛选、类型筛选和用途分类集中在工具栏。
- 页面从顶部导航和筛选工具栏直接进入项目列表；全页背景加入青蓝与紫色柔光粒子、连线三角网络，以及缓慢漂浮旋转的三角形、方形和六边形线框。动效位于内容下方；系统减少动态效果时保留静止背景。
- 只有抓取到明确安装命令的项目才显示安装方式标签和详情中的「安装部署」区域。
- 页面内容最大宽度扩展至 1600px，并缩小两侧内边距，减少宽屏下的空白区域。
- 支持桌面与移动屏幕布局，项目详情以侧边抽屉呈现。
- 支持中文和英文界面；顶部语言按钮可在当前页面即时切换，并尽力记住浏览器选择。筛选、项目元信息、安装提示、许可说明、空状态和翻译提示均随界面语言切换。仓库原始简介和 README 保留作者提供的语言。

## 定时数据同步

GitHub Actions 每天 **北京时间 08:17** 执行抓取（cron 使用 UTC），并可从仓库 Actions 页面手动触发。所有类型均不设收录配额或总数上限，最低门槛为 40 Star；抓取范围由 topic 和每个 topic 的页数决定。GitHub Actions 的定时任务可能因平台排队延迟，抓取接口失败时会明确失败并保留最近一次完整数据。

## 本地运行

```bash
node scripts/fetch.mjs                    # 抓数据（无总数上限，受 topic、页数和 Star 门槛影响）
node scripts/serve.mjs                               # 打开 http://localhost:5173
```

只用来看页面的话，直接双击 `index.html` 也能打开（数据是 JS 文件，file:// 下同样可用）。

带 token 可显著提速（搜索限额 10 → 30 次/分钟，全程能压到 6-8 分钟）：

```bash
GITHUB_TOKEN=ghp_xxx node scripts/fetch.mjs
```

常用参数：`--limit 800` 主动设置收录上限（默认不设上限）、`--min-stars 100` 星数门槛、`--pages 3` 每个 topic 翻几页。

## 部署

### 方式一：GitHub Pages（推荐，含每日自动更新）

仓库里已经带了 `pages.yml`，推到 GitHub 后打开 Pages 即可，之后每天的数据同步会自动触发重新发布。

```bash
git init -b main
git add .
git commit -m "feat: Skills House 初始版本"
git remote add origin https://github.com/junbao0809/ai-skill-stockroom.git
git push -u origin main
```

然后到仓库 **Settings → Pages → Source 选择 "GitHub Actions"**。首次 push 会跑一次发布工作流，
之后 `daily-sync.yml`（北京时间 08:17 抓数据）跑完会通过 `workflow_run` 自动触发 `pages.yml` 重新发布。

> 建议在仓库 **Settings → Secrets and variables → Actions → Variables** 里不用配置任何东西；
> `GITHUB_TOKEN` 是 Actions 自带的，抓取器会自动用它把搜索限流从 10 次/分钟提到 30 次/分钟。

### 方式二：任意静态托管

先打包，`_site/` 就是可直接上传的完整站点（不含脚本与工作流）：

```bash
node scripts/build.mjs
```

`_site/` 可拖到 Netlify Drop、Vercel、腾讯云 EdgeOne、OSS/COS 静态托管、Nginx 目录……任选其一。
它是纯静态的，没有服务端依赖，也不需要任何环境变量。

## 安装部署：给智能体下指令，而不是给自己看命令

抽屉里的「安装部署」不再是命令清单，而是一段**可直接复制给豆包 / WorkBuddy / Cursor 的提示词**：

```
请帮我在本机安装下面这个 AI 开源项目，按官方步骤执行，装好之后告诉我怎么用。

项目：obra/superpowers（技能包）
仓库：https://github.com/obra/superpowers
许可证：MIT（可商用）

官方安装步骤（摘自 README「Installation」）：
1. /plugin marketplace add obra/superpowers
2. /plugin install superpowers@superpowers

要求：
1. 先检查本机环境和依赖（Node / Python / Docker / 包管理器等），缺什么先告诉我，别擅自装系统级软件。
2. 涉及 sudo、删除文件、修改全局配置的操作，先跟我确认再执行。
3. 多种安装方式并存时，选最稳妥的一种并说明理由。
4. 装完给我一条验证命令，并说明怎么触发这个项目的能力。
5. 如果失败，把完整报错贴出来，并给出替代方案。
```

提示词是从 README 的安装章节自动生成的，原始命令折叠在下方「查看原始命令」里，需要手敲的时候还能拿到。

抽取规则上做了几处硬约束，避免把危险指令喂给智能体：

- 标题含 `uninstall / remove / reset / 卸载 / 删除 / 升级 / 迁移` 的章节**不会**被当作安装说明；
- 命令里出现 `uninstall`、`rm -rf` 等字样直接丢弃；
- README 里没有安装章节时，提示词会明说「请先读 README 的 Quick Start」，而不是硬编一段。

515 个项目里有 472 个抽到了安装步骤。数据变了可以只重算这一段，不必重跑全量抓取：

```bash
node scripts/fetch.mjs --reextract        # 用已存的 README 重跑抽取
node scripts/fetch.mjs --repair-install   # 给没抽到步骤的项目回源补抓
```

## 数据字段

| 字段 | 说明 |
| --- | --- |
| `name` / `owner` / `fullName` | 项目名、作者、`owner/repo` |
| `type` | `skill` / `mcp` / `framework` / `app` / `model` / `tool` |
| `stars` / `forks` | 星数、Fork 数 |
| `license.level` | `permissive` 可商用 / `conditional` 有条件 / `noncommercial` 不可商用 / `unknown` 未声明 |
| `license.spdx` | SPDX 标识，如 `MIT`、`Apache-2.0`、`AGPL-3.0` |
| `commercialNote` | README 里关于商用的原话（若有） |
| `install.steps` | 抽取到的安装步骤，`{type: 'cmd' \| 'text', value}` 按原文顺序 |
| `install.methods` | 安装方式标签：`npx` / `Claude 插件` / `git clone` / `pip` / `Docker` … |
| `readmeLangs` | 可切换的 README 语言代码，如 `["zh","en"]`、`["en","ja"]` |
| `readmePrimary` | 默认 README 的语言 |
| `categories` | 用途分类：`coding` / `design` / `writing` / `data` / `security` / `media` / `productivity` |
| `readmeSize` | 默认 README 原始长度（用于判断是否被截断） |

README 正文不再塞进 `skills.json`，而是按项目切成 `data/readmes/<id>.js`，
内容形如 `{ zh: "...", en: "..." }`（按语言分桶，单语言最多 12000 字）。
这样打开列表只加载 400KB 左右的元数据，点开哪个项目才请求哪个分片。

## 商用判定的口径

不是法律意见，只是把 LICENSE 字段翻译成人话：

- **可商用**：MIT、Apache-2.0、BSD、ISC、Unlicense、CC0
- **有条件商用**：MPL-2.0、EPL-2.0、LGPL、GPL、AGPL、CC-BY(-SA)——衍生代码可能被要求开源
- **未声明许可**：没有 LICENSE 文件 = 默认保留所有权利，商用前必须联系作者

README 里出现 `non-commercial` / `禁止商用` 会被强制降级为**不可商用**。

## 已知限制

- 安装方式是从 README 正则抽取的，覆盖主流写法，但长尾仓库可能抽不到 → 详情页会提示去看原文。
- 类型判定靠关键词，边界项目（比如「带 UI 的 Agent 框架」）可能被归到相邻类型。
- GitHub 未认证 API 限流严格（搜索 10 次/分钟），抓取器带等待与重试，一次全量约 3-6 分钟。
- 教程、面试题、纯 awesome 导航列表不收录——只收能跑起来的项目。
