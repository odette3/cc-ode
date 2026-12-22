# 换皮笔记：mist 主题（移植 InternalBeyond-Mobile 的视觉）

`mist` 是唯一的主题，也是默认主题。它的视觉从 [Sui-IB/InternalBeyond-Mobile](https://github.com/Sui-IB/InternalBeyond-Mobile)（下称 IB）移植而来；
CC 的架构、功能和业务逻辑不变。这份笔记记录进度、还剩什么，以及配色、字体和尺寸用的具体值。每完成一块更新一次。

最后更新：2026-12-23 · 进度：IB 视觉移植、首页组件行、Space、五格底栏全部完成并通过测试

> 移植来的部分遵循 IB 的许可（PolyForm Noncommercial 1.0.0 / CC BY-NC-SA 4.0，仅限非商业使用），
> 范围和版权声明见仓库根目录的 `THIRD-PARTY-NOTICES.md`。

## 进度

### 已完成

**第一阶段（2026-12-21）：四套旧主题换成一套**

- 主题协议收敛为 `THEMES = ['mist']`；旧主题名和未知值回落到 `mist`。
- 删除 light / dark / starry / island 四套主题的模块、素材和相关设置项。
- 悬浮顶栏和底栏、图标网格首页、「更多」页、记忆首页的四叠卡片。

**第二阶段（2026-12-23）：移植 IB 的视觉**

- **提取**：IB 是一个 7.6MB 的单文件应用。做法是把它在无头浏览器里跑起来，用 CDP 取每个界面命中的作者样式规则和最终计算值，
  再对照源码里的内联样式块；字体、壁纸从内嵌的 base64 里原样取出。
- **样式层**（`public/styles.css`）：`:root` 换成 IB 的变量；文件末尾的主题层整段重写为「IB 视觉层」，覆盖首页、Space、聊天、记忆、设置、更多、阅读页、口令页。
- **材质**：白色底层 0.09、不做模糊（见下）。
- **图标**（`public/js/state.js`）：底栏、首页 App、菜单、返回、加号、发送换成 IB 的路径；白色浮雕工艺。
- **首页**（`public/js/home-view.js`）：保留日期、时钟和四个 App；删掉最近记忆小组件和带头像的陪伴卡；底部一行等高组件。
- **音乐**（`public/js/music.js`）：IB 黑胶组件的版式 + 自己写的播放逻辑。
- **Space**（`public/js/space-view.js`、`lib/space.js`、`server.js`）：名片、发帖、时间线、删除、编辑页。
- **底栏**（`public/app.js`）：首页、Space、私聊、记忆、设置。
- **测试**：`css-selectors`（关键选择器、材质、图标工艺、首页尺寸）、`theme-whitelist`（素材清单）、新增 `space`、`home-widgets`。
- **验收**：390×844 和 430×932 两个视口渲染，与 IB 同视口并排对照；逐页检查横向溢出（无）；音乐和 Space 的端到端操作走了一遍。

### 进行中

- 无。

### 还剩

- README 顶部的四张截图（`docs/screenshots/*.jpg`）仍是更早主题的**真机**截图（带手机状态栏），无头浏览器截不出同样的东西，需要用真机重拍。
- 音乐组件暂不接音乐 MCP（按需求）。
- iOS 安全区（`env(safe-area-inset-*)`）在无头浏览器里恒为 0，只能靠测试钉住写法，没有真机截图验证。

## 与 IB 原版的差别

设计以 IB 为准，下面是全部有意为之的差别。

| 项 | IB 原版 | 这里 |
| --- | --- | --- |
| 卡片 / 顶栏 / 底栏 / 输入栏的白色底层 | `rgba(255,255,255,0.4)` | `rgba(255,255,255,0.09)` |
| 磨砂模糊 | `blur(20px) saturate(1.55)`（图标底座 `blur(24px)`） | 全部取消 |
| 对方气泡 | `rgba(245,250,255,0.55)` | `rgba(245,250,255,0.09)` |
| 自己气泡 | `rgba(102,150,226,0.14)` | `rgba(102,150,226,0.06)` |
| 图标底座 | `rgba(255,255,255,0.13)` | `linear-gradient(160deg,rgba(255,255,255,0.15),rgba(255,255,255,0.06))` |
| 底栏下方的内容 | 从底栏下面滚过（靠模糊遮住） | 底栏占的高度留在滚动区外，内容不到它下面 |
| 浮层（菜单、抽屉、整屏编辑页、阅读页） | 整屏子页是实底 + 壁纸 + 白雾 | 同样做法：不透明，否则下面的字会穿上来 |
| 黑胶播放器 | 整行宽、高约 165px | 与纪念日方块等高（112–126px），唱片和按钮等比缩小 |

描边、顶缘高光、内外阴影、浮雕投影均保持 IB 的原值。

## 配色

写在 `public/styles.css` 的 `:root` 上，名字和 IB 源码一致。

| 变量 | 值 | 用途 |
| --- | --- | --- |
| `--tx` | `#0a1e42` | 正文、标题 |
| `--tx2` | `#3d5788` | 次级文字、图标线 |
| `--tx3` | `#7d92b5` | 元信息、占位字 |
| `--acc` | `#2a6bb0` | 强调色（底栏当前项、主按钮描边、进度条） |
| `--glass` | `rgba(255,255,255,0.09)` | 卡片 / 顶栏 / 底栏 / 输入栏底层 |
| `--glass-line` | `rgba(255,255,255,0.74)` | 玻璃描边 |
| `--panel-line` | `rgba(255,255,255,0.7)` | 卡片描边 |
| `--glass-shadow` | `0 10px 36px rgba(90,120,170,0.14)` | 玻璃投影 |
| `--soft` | `rgba(255,255,255,0.32)` | 小圆钮、头像底、空格子 |
| `--line` | `rgba(140,170,220,0.32)` | 分隔线、输入框描边 |
| `--scrim` | `linear-gradient(180deg,rgba(245,250,255,0.22),rgba(240,247,255,0.5))` | 壁纸上的白雾 |
| `--danger` | `#c05555` | 删除 |
| `--b1`…`--b8` | `114,168,216` / `42,107,176` / `140,190,245` / `74,109,168` / `88,136,208` / `120,168,220` / `63,116,173` / `172,202,238` | RGB 三元组，配 `rgba(var(--bN),α)` 用 |

- 页面底色 `#dfe9f6`；壁纸 `public/assets/ib-wallpaper.jpg`（1440×810，`center/cover`，fixed）。
- 底栏未选中项 `#16325e`；头像圆片 `rgba(180,215,250,0.25)` + 描边 `rgba(120,170,220,0.3)` + 字 `#2a5080`。
- 发布按钮 `linear-gradient(180deg,#5c8ecb,#33619f)`，字 `#f4f8ff`。
- 气泡描边：对方 `rgba(185,220,250,0.35)`，自己 `rgba(88,136,208,0.4)`；投影 `0 4px 18px rgba(90,120,170,0.1)`；
  字的白晕 `0 0 8px rgba(255,255,255,0.4),0 0 18px rgba(255,255,255,0.25),0 0 32px rgba(255,255,255,0.1)`。
- 卡片顶缘高光：1px，`linear-gradient(90deg,transparent,rgba(255,255,255,0.62),transparent)`，不透明度 .85。
- 组件卡左上的光斑：`radial-gradient(closest-side,rgba(255,255,255,0.22),transparent 72%)`。

## 字体

| 变量 | 字体栈 | 用在哪 |
| --- | --- | --- |
| `--serif` | `'Cormorant Garamond',Georgia,'Noto Serif SC','Songti SC',serif` | 名字、歌名、卡片标题、自定义文字（斜体） |
| `--disp` | `'Raleway','Noto Sans SC','PingFang SC',sans-serif` | 顶栏标题、日期、分节标签等宽字距元信息 |
| `--sys` | `-apple-system,BlinkMacSystemFont,'SF Pro Display','SF Pro Text','Helvetica Neue','PingFang SC','Segoe UI',Roboto,sans-serif` | 时钟、App 标签、简介 |
| `--font-sans` | `'Noto Sans SC','PingFang SC','Microsoft YaHei',system-ui,-apple-system,sans-serif` | 正文 |

自托管文件（`public/fonts/`，拉丁子集，SIL OFL 1.1）：`cormorant-garamond-400.woff2`、`cormorant-garamond-600.woff2`、`raleway-300.woff2`。
根字号 16px（原来是 17px），IB 的 rem 值原样搬过来。

| 位置 | 字体 / 字重 | 字号 | 字距 |
| --- | --- | --- | --- |
| 顶栏标题 | Raleway 400 | `0.92rem` | `0.14em` |
| 聊天页顶栏的名字 | Cormorant 600 | `1.3rem` | `0.02em` |
| 首页日期 | Raleway 300，大写 | `clamp(0.5rem,2.7vw,0.6rem)` | `clamp(0.12em,1.5vw,0.26em)` |
| 时钟 | 系统字 700 | `min(clamp(3.2rem,12.4vw,4.3rem),行高×0.66)` | `-0.032em`，行高 0.96 |
| App 标签 | 系统字 500 | `0.68rem` | `0.02em` |
| 底栏标签 | 正文字 | `0.72rem` | `0.04em` |
| 分节标签 `.sec-label` | Raleway 300，大写 | `0.66rem` | `0.32em` |
| 歌名 / 副标题 | Cormorant 600 / Raleway 300 | `0.98rem` / `0.62rem` | — / `0.14em` |
| Space 名字 / 简介 / 自定义文字 | Cormorant 600 / 系统字 / Cormorant 斜体 | `1.34rem` / `0.88rem` / `0.95rem` | `0.02em` / `0.04em` / — |
| 气泡正文 | 正文字 | `0.92rem`，行高 1.6 | — |
| 动态正文 | 正文字 | `0.9rem`，行高 1.85 | — |

时钟是叠着的两层字：上层用 `background-clip:text` 填一道白到浅蓝的渐变
（`rgba(255,255,255,0.99)` → `rgba(248,252,255,0.9)` 44% → `rgba(210,229,250,0.58)`），
下层透明字只出投影（`0 1px 0 rgba(255,255,255,.55)`、`0 1.5px 3px` 38% 的 `--tx`、`0 6px 11px` 14% 的 `--tx`）。

## 尺寸

| 项 | 值 |
| --- | --- |
| 顶栏 | 高 50px，圆角 17px，外边距 `8px 10px 0`；图标 20px、描边 1.5 |
| 底栏 | 高 58px，圆角 20px，左右 12px，离底 `10px + 安全区`；图标 23px、描边 1.5；五格等分 |
| 卡片圆角 | 组件卡 24px；设置类卡片 20px；Space 名片和时间线 26px；发帖框 18px |
| 气泡 | 圆角 14px（靠头像那个角 4px），内边距 `12px 16px`；头像 30px |
| 输入栏 | 圆角 26px，内边距 5px；按钮 36px |
| 时钟到 App 行 | 44px |
| App 网格 | 四列，列距 9px，内边距 `4px 4px 2px` |
| 组件行 | 间距 11px，两个组件等高；纪念日边长 `clamp(112px,31vw,126px)`，音乐吃掉剩余宽度 |
| Space 头像 | `92px × 0.82`，上移 `92px × 0.46` 压在封面下缘 |
| 封面 | 比例默认 `16/6`，裁切位置默认 `42%`（可选 21/9、16/9、3/2、4/3、1/1；12% / 50% / 78%） |

### 图标的自适应算法

`public/js/home-view.js` 的 `homeGridMetrics()`，由 IB 桌面网格的 `_dkOsFlow` 改写（去掉分页和拖拽）：

```
格宽      cellW = (网格内宽 − 9×3) / 4
行距      rg    = round(clamp(cellW × 0.11, 8, 12))
理想行高  ROW   = clamp(round(cellW × 0.92), 76, 86)，半行 U0 = (ROW − rg) / 2
半行数    R     = max(行数×2, floor((可用高度 + rg) / (U0 + rg)))
半行高    uH    = max(16, floor((可用高度 − rg×(R−1)) / R))
行高      --dk-row = 2×uH + rg
```

样式里：底座 `--dk-ic = clamp(38px, 行高 − 28px, 53px)`，图案 = 底座 × 43%，圆角 = 底座 × 32%。
可用高度 = App 网格顶到组件行顶，再留 12px。实测：390×844 行高 75px、底座 47px；430×932 行高 92px、底座 53px。

图标工艺：底座 1px `rgba(255,255,255,0.42)` 描边、`inset 0 1px 0 rgba(255,255,255,0.4)` 顶缘高光、`0 10px 26px rgba(20,35,70,0.12)` 投影；
图案白线 1.6，两层投影 `drop-shadow(0 1px 1px rgba(44,74,128,0.62)) drop-shadow(0 2px 4px rgba(44,74,128,0.32))`。

## 功能说明

### 音乐组件

- 歌从本机选，存在浏览器的 IndexedDB（库名 `cc-ode-music`）里，**只在这台设备上**，不上传服务端。
- 播放器是模块里的一个 `Audio`，不在 `#app` 里，所以切换页面不会断。
- 五个键：循环方式（列表循环 / 单曲循环 / 随机）、上一首、播放/暂停、下一首、添加。进度条可点可拖。点黑胶打开歌单，可切歌和移除。
- 歌名取自文件名；「歌手 - 歌名.mp3」会拆成两行。

### Space

- 存储：`store.space = { profile, posts }`。JSON 后端整存；SQLite 后端作为 `kv` 表里的一个键，不改表结构，老库无需迁移。
- 昵称和头像不另存，就是设置里的 `userName` / `user_avatar`，三处（Space、私聊、设置）同步。
- 图片只接受已上传资源的引用（`/uploads/…`），与头像同一口径。
- 接口：`GET /api/space`、`POST /api/space/profile`、`POST /api/space/posts`、`DELETE /api/space/posts/:id`。
- 没有引入 IB 的好友、评论、可见范围、位置和「发给 AI」等逻辑。
