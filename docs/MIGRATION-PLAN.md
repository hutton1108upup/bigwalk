# Big Walk 攻略站 → GeFeiSites 迁移方案

> 目标：`bigwalkwalkthrough.com` 从 Cloudflare OpenNext Worker 无损迁入 GeFeiSites 引擎（域名不变）。
> 源：`D:\1副业\AI产品\AI网站\11月\游戏-哥飞\bigwalk`（本文档所在目录，已含提交 `405ad4a`）。
> 旧目录 `D:\1副业\AI产品\AI网站\8月\游戏-bigwalk -攻略站` 保持不动，作为只读备份。

---

## 0. 现状核查（已实测）

| 项 | 实测结果 | 对迁移的影响 |
|---|---|---|
| 线上渲染栈 | 响应头 `x-opennext: 1`、`x-nextjs-cache: HIT` | 老站是 Next.js 16 + OpenNext Worker，非引擎站 |
| Sitemap | 26 条（本地 +`telescope-pose-gesture` 后 27 条） | 引擎 sitemap 自动生成，需保证 27 页都在 |
| 法务/联系页 | `/privacy` `/terms` `/contact` 均 200，但不在 sitemap | 必须迁移（页脚有链接），kind=legal / page |
| 规范域名 | apex 为主；`www` → 301 apex（引擎默认 `www:false` 行为一致） | 无需设 `www:true` |
| 尾斜杠 | `/puzzles/` → 308 无斜杠 | 引擎默认（不设 `trailing_slash`） |
| 大小写 | `/Puzzles` → 404 | 引擎路径小写，一致 |
| 内容规模 | 18 篇 guide（9 puzzle + 9 walkthrough）+ 6 个 section + 首页 + `/puzzles` 目录 + `/map` | 27 可收录页 + 3 法务页 = **30 页** |
| 单页 HTML | 69–135 KB（含 RSC 内联负载，正文约占 20–45 KB） | 正文进 `body`，`content` 只放轻量元数据 |
| 静态图 | 19 张，`public/images` 1.9 MB + `public/icons` 694 KB | 走 `asset_upload_url` 批量传 `/_a/` |
| 字体 | `@fontsource` 7 个 woff2（Shantell 500/700、Fredoka 600、Inter 400/500/600/700） | 抽 woff2 上传，`style.css` 顶部补 `@font-face` |
| 样式 | `app/globals.css` 88 KB，多行；暗色为 `prefers-color-scheme` 媒体查询 | 原样多行写入，禁止单行压缩 |
| 交互组件 | 仅 4 个 `use client`：`map-explorer`、`clue-finder`、`zoomable-image`、`youtube-embed` | 其余全静态；这 4 个改写原生 JS |
| 301 | `lib/pruned-redirects.mjs` 13 条 | `redirect_put` 逐条承接 |
| 非 HTML noindex | `next.config.mjs` 对 manifest/favicon/icon/apple-icon 加 `X-Robots-Tag` | `settings.response_headers` |
| 统计 | PVUV `9QdwaZFh`；GA4 `G-1EFZKE8S00`；Clarity `xz3u8mp8w9`（后两者带 hostname 门禁） | `pvuv_connect` + `settings.head_html` |
| IndexNow | `public/8b4e2f91a6c34d709e15f8a23c6d4e19.txt` 是老站密钥文件 | 引擎自带 IndexNow，旧密钥文件不保留 |

### ⚠️ 发现：你给的 GitHub 仓库不是线上站的源码

| | `hutton1108upup/bigwalk`（你给的“线上地址”） | 本地 `8月/游戏-bigwalk -攻略站` |
|---|---|---|
| HEAD | `38e8d77`（64 commits） | `405ad4a`（含本轮改动） |
| 路由 | 有 `/methodology` `/patch-notes` `/troubleshooting` | 这三条已 301 到 `/` 和 `/multiplayer` |
| 缺失 | 无 `/items`、无 Batch2（Big Makeover / Turnstile） | 有 |
| 与线上 sitemap 对照 | **对不上** | **26/26 完全一致** |

结论：GitHub 那个仓库是 11 月中期的旧快照。**迁移以本地仓库为准**。
目标目录里我已把这份旧快照改名为 `../bigwalk-github-stale` 留档，新 `bigwalk/` 是用本地仓库克隆的工作副本（remote 已指回 GitHub URL，后续可直接推送对齐）。

---

## 1. 迁移技术路线：从生产构建产物抽取，而不是重写内容

三种可选写法，选第 2 种：

1. ~~用 `lib/*.mjs` 数据重新渲染模板~~ → 要重写 15+ 个区块模板，等于把 React 组件翻译一遍，最易丢内容。
2. **从 `next build` 的 SSG HTML 里抽取 `<main>` + `<head>` 元数据** → 标题/描述/H1/表格/FAQ/JSON-LD 与 Google 现在看到的**逐字一致**，风险最低。
3. ~~整站截图/纯手写~~ → 不现实。

抽取脚本要做四件事：
- 去掉 `<script>self.__next_f.push…` RSC 内联负载与 Next 运行时脚本，只留语义 DOM；
- 图片：`/_next/image?url=…` 与 `/images/…` → 上传后的 `/_a/…`，并保留精确 `width`/`height`（防 CLS）；
- 交互区注入 `data-*` 钩子（如 `data-map-point`、`data-map-filter`、`data-clue`），供 `script.js` 接管；
- 每页 `<head>` 里的 JSON-LD 拆开：`FAQPage` 交给引擎 `content.faq` 自动生成（避免重复），其余（`Article`/`BreadcrumbList`/`CollectionPage`/`ItemList`/`VideoObject`）以 `<script type="application/ld+json">` 内联到该页 `body` 末尾。

---

## 2. 页面映射（30 页）

| 页面 | 引擎 kind | 备注 |
|---|---|---|
| `/` | `page` | 引擎要求 `home` 必须绑游戏，本站是纯攻略站，用 `page` + 自建 `home-page.html` 模板 |
| `/puzzles` | `page` | 谜题目录（含按塔分组、难度筛选） |
| `/puzzles/<slug>` ×9 | `page` | peg-puzzle 是流量最大页（146 clicks/28d），TDH 一字不改 |
| `/puzzles/purple-challenges` | `page` | 含 `#timer-rooms`、`#counting-lights-faces` 锚点 |
| `/walkthrough` | `page` | B-1 标题已去重（absolute title），直接沿用 |
| `/walkthrough/<slug>` ×9 | `page` | — |
| `/map` | `page` | 26 个地图点 + 筛选 + 清单（交互最重的一页） |
| `/items` `/achievements` `/beginner-guide` `/multiplayer` | `page` | — |
| `/privacy` `/terms` | `legal` | — |
| `/contact` | `page` | 无表单/后端，纯说明页 |

模板文件：`layout.html`（页头/页脚/导航静态化 + `{{@head}}`/`{{@content}}`/`{{@body_end}}`）、`home-page.html`、`page.html`、`legal.html`、`404.html`；样式一份 `style.css`，脚本一份 `script.js`（精简，只放全站共用：导航抽屉、详情卡、灯箱、懒加载视频、清单 localStorage）。

---

## 3. 六阶段执行（每阶段有明确验收物）

### 阶段 1 · 评估与建站
1. `migration_assess(domain="bigwalkwalkthrough.com")` → 带上你确认的 7 项答案再调一次，拿到 `verdict: "ok"`。
2. `create_site(domain="bigwalkwalkthrough.com", name="Big Walk Walkthrough", type="游戏攻略站", locale="en", migrate=true)` —— 迁移期引擎不碰 DNS，老站不停。
3. `lessons_list(topic="content")` / `(topic="design")` 先读经验本再动手。
4. 产物：`site_id`。

### 阶段 2 · 素材与字体
1. `asset_upload_url(site)` → 19 张图 + 7 个 woff2，逐条 `curl --data-binary @file "<url>?name=…"`。
2. 落盘 `assets/asset-map.json`：`原路径 → { url: "/_a/…", width, height }`。
3. `brand_set` 用 `public/icons/big-walk-icon-master-1024.png` 生成站点图标与分享图。

### 阶段 3 · 本地生成引擎产物
1. `scripts/build-engine-artifacts.mjs`：读 `.next/server/app/**/*.html` + `asset-map.json` → 输出
   `dist/pages.json`（path/title/description/kind/body/content/status）、`dist/style.css`、`dist/script.js`、`dist/*.html`。
2. `content` 只放：`h1`、`kicker`、`summary`、`published`、`modified`、`faq[]`、`image`、`image_alt`、`breadcrumb_html`、`toc_html`。
3. 体积红线：单页 `body` ≤ 60 KB，`content` ≤ 2 KB；`style.css` 保持多行。
4. 产物：`dist/` 全套 + 一份 `dist/report.json`（页数/体积/缺图清单）。

### 阶段 4 · 批量写入
1. `update_site`：`name/locale/brief`；`settings`：`response_headers`（manifest/favicon/icon/apple-icon → `X-Robots-Tag: noindex`）、`head_html`（GA4 + Clarity，引擎只在正式域名输出，且预览自动不执行）、`llms_txt_extra`（移植 `app/llms.txt/route.ts` 的“官方事实/ 奖项”段落）、`robots_extra`（如需）。
2. `pvuv_connect(site, site="9QdwaZFh")` 复用现有统计站点。
3. `redirect_put` ×13（`/troubleshooting*`、`/multiplayer/*`、`/beginner-guide/*`、`/methodology`、`/patch-notes`…）。
4. 主题：`theme_put` 首片覆盖 + `append:true` 分段写 `style.css`（88 KB → 约 30 段，每段 ≤3000 字）、`script.js` 一次或两段、模板 5 个文件。
5. 页面：`page_upsert` ×30，用 `run_workflow` 并行分 5 批（每批 6 页），首批先发 3 页试水（`/`、`/puzzles/peg-puzzle`、`/walkthrough`）确认渲染后再全量。

### 阶段 5 · 核对、体检、发布
1. `redirect_check(site, urls=[27 老 URL + 13 跳转 + /sitemap.xml + /robots.txt])` → `missing: 0, problems: 0`。
2. `preview` 抽查 `/`、`/map`、`/puzzles/peg-puzzle`，把预览链接给你核对。
3. `check(site)` 跑到 `done: true, ok: true, errors: 0`（页面多会分两次，第二次参数不变再调）。
   老站已有的 `title_long` / `description_long` 警告**不改**，避免排名波动。
4. `publish(site, note="Big Walk 站迁入引擎，30 页 + 27 sitemap + 13 条 301")`。

### 阶段 6 · 域名切流（需要你在 Cloudflare 操作）+ 实机验收
1. 你在 Cloudflare 解绑 Worker `bigwalk` 的自定义域与残留 Routes；删除 `A 192.0.2.0` / `AAAA 100::` 占位记录。
2. `domain_bind(site)` → `state: "bound"`。
3. 实测：`/` 200、`www` 301、`/puzzles/peg-puzzle` 200、`/sitemap.xml` 27 条、`/map` 交互可用。
4. **Chrome 实机截图验收**：首页、`/map`、`/puzzles/peg-puzzle`、`/walkthrough`，确认字体、图片、抽屉、灯箱、暗色模式无遮挡无报错。

---

## 4. 风险与规避（本站特有 + 经验本 6 卡点）

| 风险 | 规避 |
|---|---|
| 正文塞 `content` 导致 `preview/check` 503（CPU 超限） | 正文一律进 `body`，`content` ≤2 KB/页 |
| `style.css` 压成单行触发体检 503 | 保持多行，分段 `append` |
| 模板/CSS/注释出现引擎名 → `engine_name_exposed` 阻塞 | 全库扫描禁用词 |
| 静态化后弹窗/抽屉遮死首屏 | `style.css` 末尾固定 `[hidden]{display:none!important}` + 实机截图 |
| `/map` 的 26 点筛选、清单打勾、移动端 HUD、Tap-to-Zoom 灯箱 | 抽取时埋 `data-*`，`script.js` 重写约 200 行原生 JS，`localStorage` 键沿用 `big-walk-map-v1` |
| 播放器/视频页（`youtube-embed`） | 保留点击后注入 iframe 的原生实现，避免首屏第三方请求 |
| 301 漏配导致旧 URL 掉流量 | `redirect_check` 必须 `missing:0`；13 条逐条建 |
| 图片路径残留 `/_next/image` | `report.json` 里 `missing-images: 0` 才算过 |
| 切流后 www / 幽灵 `AAAA 100::` 记录 522 | 按经验本第 6 条两步兜底（后台删旧记录 → `Settings→Domains & Routes` 手动加自定义域） |

---

## 5. 需要你点头的两件事

### 5.1 迁移问卷 7 项（引擎要求站长本人确认，我不能代答）

1. 老站代码能读到吗？→ 建议答 **repo**（`github.com/hutton1108upup/bigwalk`，注意是旧快照；实际以本地 `405ad4a` 为准）
2. 内容数据怎么拿？→ 建议答 **in_code**（正文全在 `lib/*.mjs`，无 CMS/数据库）
3. 有访客注册/登录/会员？→ 建议 **否**
4. 有订单/在线付款/订阅？→ 建议 **否**
5. 有访客发的内容（评论/上传/帖子）？→ 建议 **否**
6. 有需要服务器的功能？→ 建议 **无**（纯静态；地图筛选/清单纯前端）
7. 域名在收发邮件？→ 建议 **否**（只用 `bigwalkwalkthrough.com` 做网站）

### 5.2 三项偏好

- **广告脚本**：原站无广告，建议迁移后也不加。
- **统计**：PVUV 直连（沿用 `9QdwaZFh`）+ GA4 + Clarity 写入 `head_html`，不做 Cookie 同意拦截（原站就没有）。
- **原生互动**：原站无评论/点赞，建议**不开**，避免引入新 DOM 影响现有版式。

---

## 6. 顺序与体量

1. 阶段 1–2：约 10 分钟（含等你确认 7 项）。
2. 阶段 3：本地脚本，1 次跑通后每次改版可复用。
3. 阶段 4：30 页 + 88 KB CSS，分 5–8 次工具调用批次写完。
4. 阶段 5：体检 1–2 次，发布 1 次。
5. 阶段 6：等你 Cloudflare 操作，5 分钟切流 + 截图验收。

**不做的事**：不改任何页面的 title/description/H1；不新增/删减页面；不动 canonical 结构；不迁移 IndexNow 旧密钥文件。
