# 更新日志

本项目的版本变化记录在这里，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [未发布]

### 新增

- 新增一键部署脚本 `scripts/deploy.sh`（全新 Ubuntu 24.04 VPS，`claude -p` 接官方订阅）：装依赖、拉代码、生成访问密码、HTTPS、开机自启；装完提供 `cc-ode update / login / info / status / logs / restart`。说明见 `docs/DEPLOY-VPS.md`。
- 默认主题 `mist` 的视觉整体移植自 [InternalBeyond-Mobile](https://github.com/Sui-IB/InternalBeyond-Mobile)（© 2025-2026 Sui）：壁纸与白雾底、配色、字号字距、描边、高光、投影、圆角、白色浮雕图标及其 38–53px 自适应算法。与原版唯一的材质差别是白色底层更透（0.09）且不做磨砂模糊。
- 新增 Space 页：封面、头像、昵称、个人简介、三格作品集、自定义文字；图文动态的发布、时间线浏览和删除。数据走现有存储（JSON 整存 / SQLite 的 kv），头像与昵称和私聊、设置共用同一份。接口为 `/api/space`、`/api/space/profile`、`/api/space/posts`。
- 首页新增黑胶音乐组件：本地选歌、播放/暂停、上一首/下一首、列表循环/单曲循环/随机、拖动进度；切换页面保持播放。歌曲存在浏览器的 IndexedDB 里，不上传。
- 首页新增纪念日方块（「A & B」与「N Days」两行字），沿用设置里的纪念日。
- 底栏改为五格：首页、Space、私聊、记忆、设置。
- 自托管 Cormorant Garamond 400/600 与 Raleway 300 字体，均为 OFL 授权。
- 新增 `THIRD-PARTY-NOTICES.md` 与 `licenses/`：移植自 InternalBeyond-Mobile 的部分遵循 PolyForm Noncommercial 1.0.0 / CC BY-NC-SA 4.0，仅限非商业使用。

### 变更

- 聊天气泡、记忆页、设置页和「更多」页统一为同一套透明玻璃卡片样式；无自定义头像时显示首字母圆章。
- 悬浮底栏占的高度改为留在滚动区之外：底栏不再模糊，内容不从它下面穿过。
- 根字号由 17px 调为 16px，与移植来的字号体系一致。
- 主题白名单收敛为 `mist`；设置里存着旧主题值的实例会在首帧和读取设置时自动落到 `mist`。
- DSH worker 不再使用维护者机器上的默认仓库路径；启动前必须显式设置 `DSH_REPO` 和 `DSH_CWD`。

### 移除

- 设置页撤下「群聊名字」「群聊唤起词」「群聊里不提到唤起词也自动回复」三项，保存设置时也不再提交它们。库里已有的值和服务端对这三个字段的处理不变。
- 移除首页的「最近记忆」小组件和带头像、爱心的陪伴卡。
- 移除 Jost 与 Cormorant Garamond 500 / 500 斜体字体文件。
- 移除奶油白（light）、暖深色（dark）、星空（starry）、浮岛（island）四套主题及其全部素材、星空首屏、罗盘/星盘模块、主题轮换按钮、`theme_cycle` 接口字段和 `skyIcons` 设置。

## [0.2.1] - 2026-09-26

### 修复

- 修复 Service Worker 漏列运行时模块导致更新后混用旧缓存的问题。
- 统一主题白名单来源，首帧、设置页和主题切换使用同一份服务端名单。
- 移除 README 中仅适用于单一维护者的内部开发流程说明。

## [0.2.0] - 2026-09-03

### 新增

- 新增浮岛主题及移动端天空地图首屏、玻璃顶栏、聊天祥云和主题专属素材。
- 新增 DSH 极简模式、WSL 适配、会话轮换及跨 Session 原文摘要续接。
- 新增 OpenAI 兼容接口、Claude Code Bridge 与 DSH 的端到端回复和思考流式显示。
- 新增 Agent 文件交付、聊天附件、收藏列表以及图片、文件和链接检索。
- 新增可在记忆页查看与编辑 Hook、Skill、Markdown 和受支持配置文件的配置界面。
- 新增 Codex CLI 风格控制台、可展开工具调用以及编辑前后差异展示。

### 改进

- 统一移动端二级页面顶栏，压缩记忆、配置和消息操作界面的空间占用。
- 改进消息时间戳、思考框宽高、长内容滚动、文件卡片和软玻璃聊天气泡。
- 增加静态资源 ETag、Service Worker 热更新指纹和按会话隔离的 SSE 推送。
- 测试改为隔离真实数据运行，并覆盖 Windows 与 WSL 下的关键适配路径。
- 语法检查现在递归覆盖 `public/js` 等运行时代码子目录。

### 修复

- 修复前端缓存批量消息的时间戳重复、长按消息双重模糊和搜索弹层重叠。
- 修复群聊自动回复设置、DSH 上下文丢失、换窗 Prompt 泄漏到聊天记录等问题。
- 修复附件遮挡头像、流式消息重复落库、旧主题首帧闪烁和配置文件横向溢出。

## [0.1.0] - 2026-07-01

### 新增

- 首个开源基线版本，包含私聊、群聊、记忆、控制台、主题、PWA 与 Claude Code Bridge。

[0.2.0]: https://github.com/tjing9430/cc-companion-app/releases/tag/v0.2.0
[0.2.1]: https://github.com/tjing9430/cc-companion-app/releases/tag/v0.2.1
[0.1.0]: https://github.com/tjing9430/cc-companion-app/releases/tag/v0.1.0
