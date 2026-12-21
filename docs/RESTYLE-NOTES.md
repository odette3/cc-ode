# 换皮笔记：雾蓝（mist）主题

把原来的四套主题（light / dark / starry / island）换成一套「雾蓝」磨砂主题，并设为默认。
这份笔记记录进度、还剩什么，以及配色和字体用的具体值。每完成一块更新一次。

最后更新：2026-12-21 · 进度：全部完成并已推到 master（695fceb）；只剩 README 真机截图待重拍

## 进度

### 已完成

- **主题协议**（`lib/state.js`、`server.js`）
  - 白名单只剩 `THEMES = ['mist']`，新增 `DEFAULT_THEME = 'mist'`。
  - 新库默认 `mist`；旧库里存的 `light/dark/starry/island` 或任何未知值都回落到 `mist`（`normalizeSettings`、首帧注入 `<body data-theme>` 都走 `DEFAULT_THEME`）。
  - 删掉 `THEME_CYCLE` / `theme_cycle`（只服务于顶栏「换主题」按钮，一个主题时它是死按钮），以及星空专用的 `skyIcons` 设置。
- **删除旧主题代码和素材**
  - 模块：`js/starry.js`、`luopan.js`、`luopan-home.js`、`orrery.js`、`orrery-home.js`、`orbit-controller.js`、`river.js`、`isles.js`、`actions/theme.js`。
  - 素材：`public/assets/` 整个目录（badges / island / stars / galaxy-river / island-sky / chat-bg-starry）、手写体 `fonts/hangkai-ui.woff2`。
  - 只测这些模块的测试：`island-layout`、`river-layout`、`orrery-home`、`theme-action`。
- **字体**：自托管 Cormorant Garamond 和 Jost（拉丁子集，OFL，许可见 `public/fonts/OFL.txt`）；Service Worker 预缓存它们，`server.js` 的缓存版本哈希把 `fonts/` 也算进去。
- **JS 视图**
  - `state.js`：一套新的 24 格线稿图标（1.5 描边）：首页 / 私聊 / 记忆 / 设置 / 更多 / 关于 / 菜单 / 返回 / 时辰（日、夜）/ 心形。
  - `home-view.js` 重写：日期 + 大时钟（每秒只改文字，不整页重绘）→ 四列功能方块（私聊、记忆库、设置、更多）→「Together for N Days」陪伴卡 → 最近三条记忆卡（小金点标记）。
  - `more-view.js` 重写：同款四列方块，`SLOTS` 仍是唯一扩展点，空位明摆着；「关于」是一张卡片。
  - `memory-view.js`：记忆首屏的撕纸便签换成 2×2 磨砂卡（日记 / 资料库 / 全部条目 / 配置）。
  - `settings-view.js`：只有一个主题时不显示下拉框（用隐藏字段带值）；默认头像改成衬线首字母圆片。
  - `chat-view.js`：没设头像时显示首字母，不再引用星星图。
  - `app.js`：顶栏改成悬浮胶囊（左菜单 / 中间宽字距标题 / 右侧时辰小图，聊天页右侧是搜索和收藏）；新增底栏（首页、私聊、记忆、设置）和左侧菜单卡；去掉侧栏、换主题按钮和旧首屏的水合逻辑。
  - `index.html` / `manifest.json`：`theme-color`、`background_color` 改成 `#e8edf4`。
  - `util.js` 新增 `monogram()`：头像圆片只放名字的第一个字（参考图里的「S」），首屏、聊天、设置三处共用。
- **样式表 `public/styles.css`**（3911 → 3423 行）
  - 先用脚本按选择器删掉旧主题作用域规则（`body[data-theme="dark|light|starry|island"]`）、旧首屏/更多页/星盘/罗盘/浮岛/撕纸便签、侧栏，以及没人再用的 `@keyframes`；注释跟着它描述的规则一起走。通用组件（气泡、markdown、工具块、终端、工作流、文件预览、设置表单……）保留。
  - 文件头换成雾蓝的 `:root` 变量和 6 个 `@font-face`；文件尾追加「雾蓝层」：底色与光晕、磨砂卡片、顶栏胶囊、菜单卡、底栏、首屏、更多、记忆、聊天、设置、阅读层、加载页。
  - 全局 `button:hover` / `:active` 改成 `:where(...)`，优先级归零，组件类（方块、底栏按钮）不会被通用悬停色盖掉。
  - 输入胶囊原来就读 `--glass-bg / --glass-line / --glass-filter / --glass-highlight`，现在这四个变量有了值，旧组件一起变磨砂。
  - Cormorant 默认是旧式数字，单独的「1」像大写 I，衬线数字一律 `font-variant-numeric: lining-nums`。
- **测试**
  - `theme-whitelist` 重写：白名单只剩 `mist`、旧值和未知值回落、接口不再发 `theme_cycle`、旧模块和 `/assets/` 素材删干净且无人引用、`styles.css` 的每个 `url()` 和 `sw.js` 预缓存的每个文件都真实存在。顺带修掉它在仓库 `data/` 下生成 `app-data.json`、导致 posttest 的 data-guard 报红的问题（改为导入前设临时 `DATA_DIR`）。
  - `css-selectors`：关键选择器清单换成雾蓝骨架（`.glass-card`、`.topbar`、`.dock`、`.home-clock`、`.tile-grid` 等）；银河素材 / 星空比例 / 星星光晕那几条随首屏退役；新增悬浮底栏三条：fixed 且算底部安全区、只在 `.content` 一处让位且排在所有 padding 简写之后、输入时底栏让开。
  - `css-cascade-guards`：删掉两条守 `.sg-star` 占位圆的测试，状态点那三条保留。
  - `more-dial`：北斗换算的测试换成四列网格的测试（格数是 4 的倍数、至少两个空位、每格的图标和 action 都接得上）。
  - `doc-anchors`：README 代码示例的字段对账从 `GATES` 换成 `TILES`。
  - `theme-bootstrap-browser`：库里存着已退役的 `light`，浏览器首帧应落到 `mist`。没有 puppeteer 时跳过；本次用临时装的 puppeteer-core + 预装 Chromium 实跑通过。
  - `avatar`、`store-backend`、`store-sqlite`：夹具里的主题值改成 `mist`；`check-recursive` 的「至少 50 个文件」下限换成独立递归计数对账（删了旧模块后文件数变少）。
  - `scripts/ui-baseline.mjs`：种子主题改 `mist`，导航改点底栏 `.dock-btn`，记忆首屏改点 `.mem-stack`；实跑抓到 9 个页面/状态，零报错、零横向溢出。
- **文档**：`README.md`（简介、功能列表、目录结构里删掉已不存在的 `public/js/actions/`）、`README.en.md` 功能列表、`CHANGELOG.md`「未发布」下的新增 / 变更 / 移除；`styles.css` 和 `util.js` 里指向已删模块或素材的注释改掉。
- **截图自查（第一轮）**：390×844 下首页、菜单、聊天、聊天输入中（底栏让位）、记忆首屏、全部条目、阅读层、设置、更多都看过；无横向溢出、无控制台报错；库里存 `starry` 打开后正确落到 `mist`。1280×800 桌面宽度也正常（内容居中成 760px 一列）。

- **截图自查（终稿）**：390×844、2 倍图，13 个页面/状态（首页、菜单、私聊、私聊输入中、记忆首屏、全部条目、阅读层、日记、写日记、日记工具、资料库、设置、更多+关于），逐页检查元素右边界：零横向溢出、零浏览器报错、零 4xx。这一轮查出并修了两处：
  - 选中的钢蓝标签胶囊里，计数沿用了基础层的 `--accent-strong`，蓝压蓝读不出来 → 改白色 72% 不透明。顺手把三处暖白 `#fff8f0` 换成纯白。
  - 记忆首屏「资料库 0 份」而资料库里明明有 1 份：资料只在进资料库时才拉（旧版撕纸首屏同样如此，金点让它更显眼了）→ 回到记忆首屏时也拉一次资料列表。

- **验证与推送**：`npm test` 275 条里 274 过、0 失败、1 条跳过（浏览器首帧测试，缺 puppeteer 时跳过；单独用 puppeteer-core + Chromium 实跑通过）；posttest 的 data-guard 通过，`data/` 无改动；`scripts/check.mjs` 47 个文件全过。提交 `695fceb`，推到 `master` 和 `claude/pensive-bell-97cgbe`。

### 进行中

- 无。

### 还剩

- README 顶部那四张截图（`docs/screenshots/*.jpg`）是旧奶油白主题的**真机**截图（带手机状态栏），无头浏览器重截不出同样的东西，这次没动；需要用真机在新主题下重截。

## 配色

| 用途 | 变量 | 值 |
| --- | --- | --- |
| 页面底色（雾蓝灰） | `--bg` | `#e8edf4`，叠 `linear-gradient(180deg, #edf1f6, #e2e7ee)` + 顶部 `radial-gradient(120% 55% at 50% -8%, #f4f7fa, transparent 62%)` |
| 右下角光晕 | `body::before` | `radial-gradient(closest-side, rgba(76,88,112,.55), rgba(98,112,138,.28) 55%, transparent)`，`filter: blur(36px)`，固定定位 |
| 右侧中部淡光晕 | `body::after` | `radial-gradient(closest-side, rgba(120,132,156,.22), transparent)`，`filter: blur(30px)` |
| 卡片（磨砂近白） | `--glass-bg` | `rgba(255,255,255,.58)` |
| 磨砂模糊 | `--glass-filter` | `blur(22px) saturate(150%)` |
| 顶栏 / 输入栏 | `--glass-strong` | `rgba(255,255,255,.72)`；底栏 `rgba(255,255,255,.6)` |
| 卡片描边 | `--glass-line` | `rgba(255,255,255,.88)`，1px |
| 内高光 | `--glass-highlight` | `inset 0 1px 0 rgba(255,255,255,.95), inset 0 -1px 0 rgba(146,162,190,.16)` |
| 卡片阴影 | `--glass-shadow` | `0 22px 44px -22px rgba(48,66,100,.32), 0 3px 10px -2px rgba(48,66,100,.07)` + 内高光 |
| 卡片圆角 | `--card-radius` | `28px` |
| 正文（藏青） | `--text` | `#25375b` |
| 次要文字 | `--muted` | `#6e7c95` |
| 更淡的文字 | `--faint` | `#a0abbe` |
| 元信息小字 | `.meta-caps` | `#5c6a84` |
| 强调色（钢蓝） | `--accent` | `#4673ab`；按下 `--accent-strong: #355f94`；浅底 `--accent-soft: rgba(70,115,171,.14)` |
| 图标线条 | `.tile-icon` | `#3f5888`；方块底 `linear-gradient(150deg, rgba(255,255,255,.96), rgba(242,245,250,.8) 55%, rgba(226,233,243,.72))` |
| 方块阴影（微拟物） | `.tile-icon` | `0 10px 18px -10px rgba(52,72,110,.42), 0 2px 4px rgba(52,72,110,.06), inset 0 1px 0 #fff, inset 0 -2px 5px rgba(150,168,198,.22)` |
| 主按钮 / 发送键 | `button.primary` | `linear-gradient(180deg, #5d88bf, #4673ab)`，白字 |
| 小金点 | `--gold` | `#d6a33e`（`radial-gradient(circle at 35% 35%, #f1cf7f, #d6a33e 70%)`，外圈 `0 0 0 3px rgba(214,163,62,.14)`）；用在最近记忆条目、记忆首屏非空的那几叠 |
| 自己的气泡 | — | `linear-gradient(160deg, #6a93c8, #4673ab)`，白字，圆角 `20px 20px 7px 20px` |
| 对方的气泡 | `--them-bubble` | `rgba(255,255,255,.78)` + `blur(14px)`，藏青字，圆角 `20px 20px 20px 7px` |
| 危险操作 | `--danger` | `#c0584f` |

## 字体

| 用途 | 字体栈 | 细节 |
| --- | --- | --- |
| 英文标题（衬线） | `--font-serif`: `'Cormorant Garamond', "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", Georgia, serif` | 500 / 600 / 500 斜体；中文落到无衬线，不落宋体 |
| 日期等元信息 | `--font-meta`: `'Jost', "Avenir Next", "Helvetica Neue", sans-serif` | 300，大写，`letter-spacing: .3em` 左右 |
| 顶栏标题 | `--font-meta` | 300，`letter-spacing: .24em` |
| 大时钟 | `--font-clock`: `ui-rounded, "SF Pro Rounded", 'Jost', sans-serif` | 600，`5.1rem`（≤360px 屏 `4.3rem`），白字，浮雕阴影 `0 1px 0 rgba(255,255,255,.9), 0 2px 2px rgba(92,108,140,.28), 0 6px 14px rgba(78,96,130,.28), 0 16px 32px rgba(78,96,130,.18)` |
| 中文正文 | `--font-sans`: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif` | 常规字重，藏青色 |
| 头像首字母 | `--font-serif` | 64px 圆片里 1.7rem（首屏）/ 30px 圆片里 1.05rem（聊天） |

字体文件（`public/fonts/`）：`cormorant-garamond-500.woff2`、`-600.woff2`、`-500-italic.woff2`、`jost-300.woff2`、`jost-400.woff2`、`jost-600.woff2`，合计约 100 KB。

## 尺寸

- 功能方块：`52×52px`，圆角 `17px`，图标 `24px`，标签在下方，四列网格。
- 顶栏：高 `60px`，圆角 `24px`，左右外边距 `12px`。
- 底栏：高 `68px`，圆角 `30px`，最宽 `520px`，悬浮在安全区之上 `10px`；聊天输入框聚焦（键盘弹起）时隐藏。内容区底部留 `--dock-space`（底栏高 + 间距 + 安全区 + 10px）。
- 内容列：最宽 `760px` 居中（桌面上也是一列）；首屏、更多最宽 `520px`。
- 输入栏：整条一张磨砂胶囊，圆角 `26px`；`+` 是磨砂小圆，发送键是钢蓝渐变小圆。
