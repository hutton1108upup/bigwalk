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

---

## 7. 执行结果（2026-12-14）

引擎站点：`s_0q483j0a2o1f0k`（bigwalkwalkthrough.com，状态：迁移中 / 已发布 v1，域名未切换）

### 7.1 已完成

| 阶段 | 结果 |
|---|---|
| 评估 | `migration_assess` 带 7 项答案 → `verdict: ok`，无 warnings |
| 建站 | `create_site(migrate=true)`，引擎不绑域名、老站照常运行 |
| 素材 | 26 个文件上传 `/_a/`：10 张实际引用图 + 14 个 woff2（latin/latin-ext）+ 图标母版 + 占位图 |
| 主题 | `layout.html`（页头/页脚静态化）、`page.html` / `legal.html`（`{{{ page.html }}}`）、`404.html`、`style.css`（2081 行未压缩，14 个 @font-face）、`script.js`（约 15KB 原生 JS） |
| 页面 | 30 页全部 `status: ready` 并发布（18 篇 guide + 6 个 section + 首页 + /puzzles + /map + /items + /achievements + /beginner-guide + /multiplayer + /contact + /privacy + /terms） |
| 跳转 | 17 条 301（原 13 条 + 把 `/troubleshooting/:slug+` 通配拆成 5 条真实子页） |
| 设置 | locale=en、comments=off、PVUV 复用 `9QdwaZFh`、GA4 `G-1EFZKE8S00` + Clarity `xz3u8mp8w9` 写入 head_html、llms.txt 事实段、404 描述 |
| 品牌 | 图标（PNG 母版生成 512/192/96/180/48 + favicon.ico）+ 1200×630 分享图 |
| 发布 | `publish` → `published: true, version: 1`，`domain_ready: false`（预期：迁移期） |

### 7.2 关键实现决策

1. **正文不进 `content`**：`body` 存抽取出的 `<main>` 原样 HTML（单行块，Markdown 原样透传），`content` 只放 h1 / faq / published / modified，单页 content < 2KB —— 避免 preview/check 触发 Worker CPU 503。
2. **样式不走对话传输**：`dist/style.css` 推到 GitHub 分支后用 `theme_put(from_url=jsDelivr)` 让引擎自己下载（93,569 bytes 落盘核对）。原因：95KB CSS 逐段 `append` 要 30+ 次调用，且容易在半截被截断。
3. **JSON-LD 拆分**：`FAQPage` 交给引擎 `content.faq` 自动生成；`Article` / `BreadcrumbList` / `CollectionPage` / `WebSite` 原样内联到 body 末尾（`image` 字段改写成 `/_a/` 地址）。
4. **4 个客户端组件改原生 JS**：地图（26 点、分类筛选、spoiler 开关、搜索、清单 localStorage `big-walk-map-v1`、移动端 HUD）、线索搜索、灯箱 `<dialog>`、视频点击注入 iframe（YouTube id 从静态 DOM 的 `data-video-id` 读）。
5. **导航激活态**：页头进 layout 后由 `script.js` 按 `location.pathname` 打 `aria-current`（精确匹配优先，其次按一级路径）。

### 7.3 验收证据

- 30/30 页引擎预览：`<title>`、`description` 与 Next 构建产物**逐字一致**（引擎侧转义后比对通过），H1 各 1 个，无 HTML 转义泄漏，无 `/_next/` 残留。
- `redirect_check`：50 个老网址 → `page 33 / redirect 17 / missing 0`。
- `check`：`done: true, ok: true, errors: 0, checked: 30`。
- 交互（引擎真实预览页 + 移动端 390×844）：地图默认 20 点、Puzzles 筛选 8 点、开 spoiler 26 点、HUD 显示与 `✓ Done` 写盘、灯箱开合、线索搜索 2 条结果、导航高亮 1 处、**0 个 JS 报错**。
- 首页/攻略页/地图页桌面 + 移动端截图均正常（字体、配色、图片全部从 `/_a/` 加载）。

### 7.4 有意保留的告警

`check` 15 个 warn，全部不改：

- `title_long` ×3（/beginner-guide 88、/items 66、/puzzles/purple-challenges 82）、`description_long` ×9 —— 老站已有排名的 TDH，按“不追改已有点击页”原则原样保留。
- `design_colors`（104 种颜色）—— 站点是有意的多塔配色体系。
- `icon_header_mismatch` —— 页头保留原站手绘山峰标记（与老站视觉一致），引擎只提示不修改。

### 7.5 与老站的差异（需知悉）

1. `sitemap.xml` 从 27 条变 30 条：引擎会把 privacy / terms / contact 一并列入（老站 sitemap 未含这 3 页）。
2. `/methodology`、`/patch-notes` 仍 301 到 `/`（与老站一致），引擎 `redirect_check` 标注为「软 404 建议」，未改动。
3. 老站 `public/8b4e2f91a6c34d709e15f8a23c6d4e19.txt`（旧 IndexNow 密钥）不迁移，引擎用自己的 IndexNow。
4. 非 HTML 资源的 `X-Robots-Tag`（manifest/favicon/icon/apple-icon）未配：引擎自管图标，`response_headers` 只作用于页面。

### 7.6 切换域名（待站长执行）

1. 后台该站页面点「切换到引擎」，按提示确认（引擎会先列出要切的域名与影响，出问题可一键切回）。
2. 该站由 Worker 路由挂载：切换后到 Cloudflare 删除 `bigwalkwalkthrough.com/*` 的 Workers Route（删掉那一刻访客才看到引擎）。
3. 清理 Cloudflare DNS 里旧 Worker 残留的 `AAAA 100::` / `A 192.0.2.0` 占位记录（若仍报冲突）。
4. 切完实测：`/` 200、`www` 301、`/puzzles/peg-puzzle` 200、`/sitemap.xml` 30 条、`/map` 交互可用、页面里能看到 PVUV / GA4 / Clarity。

### 7.7 可复现命令

```bash
CODEBUDDY_SAFE_DELETE_ENABLED=0 npm run build      # 生成 .next SSG 输出
node scripts/build-engine-artifacts.mjs            # -> dist/pages.json + style.css + script.js + 模板
node scripts/preview-engine-artifacts.mjs          # -> dist/preview 离线预览
node scripts/serve-preview.mjs dist/preview 8792   # 本地 8792
node scripts/test-engine-artifacts.mjs             # 离线交互冒烟 18 项
node scripts/make-write-plan.mjs                   # -> .migrate/plan-all.json
node scripts/mcp-call.mjs .migrate/plan-all.json   # 批量写页面与跳转
node scripts/verify-preview.mjs                    # 引擎预览逐页核对
GATE_MODE=redirects node scripts/engine-gate.mjs   # 老网址核对
GATE_MODE=check node scripts/engine-gate.mjs       # 整站体检
```

## 8. 切流阻塞：域名在另一个 Cloudflare 账号（2026-12-14）

### 8.1 现象

后台该站页面点「切换到引擎」被拦：

> 现在还切不了：bigwalkwalkthrough.com 在另一个 Cloudflare 账号「Leontinasilva493@gmail.com's Account」里，引擎绑不了别的账号的域名。

对话框同时列出两条待处理解析记录：apex 只有 `AAAA 100::`、www 只有 `A 192.0.2.0`（Cloudflare 重定向占位记录，配合 `www → root` 规则用）。

引擎侧核对：`domain_where` → `zone: null, zone_checked: true`（该域名不在引擎令牌对应的 CF 账号里）；`domain_bind` → `state: migrating`。

### 8.2 根因

一个 Cloudflare zone 只能归属一个账号。引擎绑定域名 = 往自己令牌那个账号加 zone + 挂自定义域 + 签证书，跨账号加不了。

### 8.3 查证过的前置事实

| 项 | 结果 | 影响 |
|---|---|---|
| 注册商 | Spaceship, Inc.（RDAP，IANA 3862），注册 2026-08-08，到期 2027-08-08 | 可直接改 NS，无需域名转移 |
| NS | aida / harlan.ns.cloudflare.com（旧账号那一对） | 切完必须换成引擎账号那一对 |
| MX / SPF / DMARC / CAA | 全部没有 | 删旧 zone 不会断邮箱，无遗留记录负担 |
| 唯一有价值记录 | `TXT google-site-verification=dVRRWKqzFXEtK54mXlfqR90TBkkVnKZ7gpvE-3Wm1vc` | **切完必须在新 zone 重建**，否则 GSC 网域属性验证失效 |
| www 行为 | `www` 301 → apex（实测）；www A 为 CF 代理地址 | 引擎按 `settings.www` 自管，切完核对方向 |

### 8.4 执行顺序（站长操作，停机窗口 10–30 分钟）

1. **找回旧账号**：该账号当初是 **GitHub 社交登录注册**（GitHub 号已封），按 Cloudflare 官方口径「社交登录账号初始没有密码」，走 `dash.cloudflare.com/forgot-password` 用 Leontinasilva493@gmail.com 补设密码即可，之后用「邮箱 + 密码」登录，GitHub 不再参与。
   - 必须处于登出态（无痕窗口）才看得到该入口；信来自 `no-reply@cloudflare.com`。
   - 收不到信用 `login → Forgot your email?` 填域名反查账号邮箱。
   - 卡 2FA 走 `dash.cloudflare.com/account-recovery`（邮箱 + 域名验证通道，控制注册商即可）。
   - **不要**用同一邮箱重新注册（报 `1079: A user with that email already exists`）。
2. **先存证**：该 zone → DNS → Export 导出记录；记下 Workers 路由（`bigwalkwalkthrough.com/*`）；截图重定向规则。
3. **删 zone**：该 zone → Overview → 拉到最底 Delete。此刻旧站开始不可用（停机起点）。
4. **立刻点切换**：gefeisites 后台该站 → 「切换到引擎」→ 引擎把 zone 加进自己账号，给出新的 NS 对。
5. **改 NS**：优先用引擎后台代改（Spaceship 集成，需后台通行密钥确认）；否则到 Spaceship → 该域名 → Nameservers 换成第 4 步给的那对。
6. **等 Active**：引擎 Re-check，通常 1–10 分钟；`get_site` 的 `domain.ready` 变 true 即绑定 + 证书完成（停机结束）。
7. **补 GSC TXT**：在新 zone 的 DNS 里加回 8.3 那条 TXT（若引擎账号面板进不去，改用 GSC 的 HTML 标签验证 + `head_html` 注入）。
8. **验收**：`/` 200、`www` 301、`/puzzles/peg-puzzle` 200、`/sitemap.xml` 30 条、`/map` 交互、`redirect_check` missing 0。

### 8.5 不要做的事

- 不要先单独删 Worker 或 Worker 路由再删 zone：重复操作且中途站点 1016/522，直接删 zone 一步到位。
- 不要为了省事在旧账号改 DNS 指向引擎：引擎不认这个 zone，证书签不出来。
- 切换窗口内不要推 IndexNow / 不要改 sitemap，等回稳后再提交。

## 9. 切流完成与全站链接巡检（2026-12-14 18:5x）

### 9.1 切流结果

- 引擎 CF 账号的 NS 对：`hope.ns.cloudflare.com` / `joel.ns.cloudflare.com`（与引擎上另外 20 个站同一对，已核对 hazemethod.net / aisubtitleremover.app / gta6filter.online）
- Spaceship 侧 NS 已改；`domain_where` → `zone.status: active`
- `domain_bind` → `state: bound`，www 一并绑；引擎侧 301 由 `settings.www` 负责
- 重启教训：**「切换到引擎」不会替你加域名**，只认已经在该 CF 账号里的 zone。正确顺序是：旧账号删 zone → 主账号 Add site（拿新 NS）→ 改 NS → Active → 再点切换

### 9.2 引擎侧核对

| 项 | 结果 |
|---|---|
| `check` | `done:true, ok:true, errors:0, checked:30`，warn 14（有意保留） |
| `redirect_check`（50 条老网址） | page 33 / redirect 17 / **missing 0**；2 条软 404 提示（/methodology、/patch-notes → `/`，与老站一致） |
| sitemap.xml | 200，**30 条**（含 privacy / terms / contact） |
| 抽验 301 | `/troubleshooting/cant-rejoin-after-disconnect` → `/multiplayer` 内容正确 |
| 线上样式 | `/s61/*.css` 可加载，16 条 @font-face、`.site-header` 规则齐全（stealth 模式会改写资源路径，属正常） |

### 9.3 离线全量链接审计（`scripts/offline-link-audit.mjs`）

30 页正文共 **472 条内链、17 条素材引用、194 个锚点、142 条外链（28 个域名）**：

- 内链指向的页面/跳转规则 **未知链接 0**
- 素材引用全部命中上传清单（26 个 `/_a/` 资源）
- 外链域名以 bigwalk.game(41)、reddit(29)、youtube(23) 为主，均为引用来源，与老站一致
- **发现 1 类问题：18 个跨页锚点失效**
  - 位置：`/walkthrough` 上的 `#recovery-walkthrough-<slug>`（9 个子页 × 2 处）
  - 原因：子页只输出 `id="recovery-heading"`，没有 `recovery-walkthrough-<slug>` 这个 id
  - 性质：**老站就有，不是迁移引入**；影响是跳到目标页顶部而非对应段落
  - 修法：在 9 个子页的 recovery 标题上加对应 id（或去掉 hash），再重新发布这 9 页

### 9.4 环境备注

站长本机（走 Clash 类代理）访问该域名时 TLS 握手失败，而 jina / 外部抓取正常 → 是本机代理路由问题，非站点问题。巡检因此采用「引擎侧工具 + 外部抓取 + 离线链接图」三条路交叉验证。

## 10. 修复 18 个失效跨页锚点（2026-12-14 19:0x）

### 10.1 问题与改法

`/walkthrough` 的「Where are you stuck?」板块 18 处链接（9 篇 × 2 处）指向 `#recovery-walkthrough-<slug>`，而目标页只有 `id="recovery-heading"`，跳转会落在页顶。

两个可选改法：

| 方案 | 动作 | 影响面 |
|---|---|---|
| A（采用） | 链接改成 `#recovery-heading` | 只改 `/walkthrough` 1 页 |
| B | 给 9 篇子页的 recovery 标题加 `id="recovery-walkthrough-<slug>"` | 要重发 9 页，且与 `tests/mobile-guide-ux.test.mjs:40` 的既有约定（禁止 `recovery-${guide.slug}` 命名）冲突 |

选 A：`components/guides.tsx` 站内目录本来就用 `href="#recovery-heading"`（`GuideToc` 的 Recovery 项），跨页链接对齐同一 id，等于复用既有稳定锚点，不新增命名体系。

改动：`app/walkthrough/page.tsx` 的 `stuckEntries` 渲染，`#recovery-${slug}` → `#recovery-heading`。

### 10.2 SEO 影响评估（零风险）

- **URL 完全不变**：只改 hash 片段，`#` 之后不进索引、不参与 canonical、不产生新 URL，爬虫看到的仍是同一批 30 个地址
- **TDH 一字未动**：title / description / H1 没碰；发布后 `check` 的告警仍是原来那 14 条（`title_long` 3、`description_long` 9、`design_colors`、`icon_header_mismatch`），`/walkthrough` 没有新增告警
- **只动 1 页正文**：`dist/pages.json` 逐页 sha1 比对，仅 `/walkthrough` 变化，其余 29 页字节不变 → 引擎增量发布只重转这 1 页
- **跳转规则未动**：`redirect_put` 没有重写，50 条老网址结果不变（page 33 / redirect 17 / missing 0）
- **样式/脚本未动**：`dist/style.css` 与已发布版本逐字节一致（仅 CRLF 差异），不需要重传主题

顺带确认：`scroll-margin-top: 98px` 已作用于 `.guide-article h3[id]`（移动端），桌面端与站内目录同款跳转，不会顶到吸顶栏下面。

### 10.3 工具链修复（本轮顺带）

1. `scripts/engine-gate.mjs`
   - `GATE_MODE=redirects` 原来把 `/troubleshooting/:slug+` 换成假地址 `/troubleshooting/some-old-slug` 去探，必然 missing 1。改成与 `make-write-plan.mjs` 同一份 5 条真实子页清单 → 50 条 URL，missing 0（消除假告警）
   - `GATE_MODE=check` 读 `result.warnings`（数字 14）当数组用，崩在 `.slice`。改成读 `findings`，并输出按 code 分组计数
2. `scripts/test-engine-artifacts.mjs` 自包含
   - 8792 没有服务时自己起一个静态服务（`dist/preview`），不再要求先手动 `serve-preview`
   - 未设 `CHROME_PATH` 时自动挑已装的 chromium build（playwright 升级后 `chromium_headless_shell-1259` 缺失，原写死版本会 `Executable doesn't exist`）

### 10.4 验收

```bash
node --test                                     # 167/167 pass（新增 2 条锚点断言）
npx tsc --noEmit                                # 0 error
node scripts/build-engine-artifacts.mjs         # 30 页，missing images 0
node scripts/offline-link-audit.mjs             # problems: []
node scripts/test-engine-artifacts.mjs          # 18/18 交互
GATE_MODE=redirects node scripts/engine-gate.mjs # 50 URL → page 33 / redirect 17 / missing 0
GATE_MODE=check node scripts/engine-gate.mjs     # done/ok true, errors 0, checked 30, warn 14
```

引擎侧逐条核对（`.migrate/verify-anchors.mjs`，发布前后各跑一次）：

```
hub links: 18 total / 9 unique，全部 #recovery-heading
9 个目标页均 OK（id count 1），stale "#recovery-walkthrough-*" = 0，broken targets = 0
```

发布：`version: 2`，`changes: 改了 /walkthrough`，`domain_ready: true`（域名已生效，访客可直接访问）。
`sitemap.xml` 仍 30 条，`/walkthrough` 的 lastmod 更新为 2026-12-14。
IndexNow：本次引擎推了 30 个网址，yandex 回 202（密钥待验证，正常），bing / api.indexnow.org 回 429 被限流 → 引擎约 60 分钟后单独补推 Bing。

## 11. 联系邮箱开通 Cloudflare Email Routing（2026-12-15）

老站 zone 里从来没有 MX 记录，`contact@bigwalkwalkthrough.com`（联系页 / 法务页 / 广告审核要看的那一项）一直收不到信。切流后新 zone 干净，直接开通。

| 项 | 值 |
|---|---|
| 服务 | Cloudflare Email Routing（免费，入站不限量；每域名 200 条规则、每账号 200 个已验证收件地址、单封 25 MiB） |
| MX | `route1/2/3.mx.cloudflare.net`（Cloudflare 自动写入并锁定） |
| SPF | 根域名 `v=spf1 include:_spf.mx.cloudflare.net ~all`（原来没有 SPF，无需合并） |
| GSC TXT | `google-site-verification=dVRRWKqz...3Wm1vc` 原样保留 |
| 转发规则 | `contact@bigwalkwalkthrough.com` → `leontinasilva493@gmail.com`（destination 已在 Gmail 点确认） |
| 引擎状态 | `email_routing` → `state: ready, enabled: true, destination_verified: true` |
| 上线清单 | `email` 项已自动打勾（6/12 完成） |

注意边界：这条只负责**收信转发**，不含发信。Cloudflare 的 Email Sending（发信，Free 仅限已验证收件地址、Paid 每月 3000 封）与 Resend 都是另一条产品线，本次没开、不产生费用。

验收方式：从任意别的邮箱发一封到 `contact@bigwalkwalkthrough.com`，几秒内应落到 Gmail 收件箱。
