# 第三方声明 / Third-party notices

本仓库自己的代码以 MIT 许可发布(见 `LICENSE`)。下面这些部分来自别的项目,**继续遵循它们各自的许可**,
不随本仓库的 MIT 许可一起授权。

## InternalBeyond-Mobile(IB)

Required Notice: Copyright © 2025-2026 Sui (https://github.com/Sui-IB)

- 来源:<https://github.com/Sui-IB/InternalBeyond-Mobile>
- 代码许可:PolyForm Noncommercial License 1.0.0 —— 全文见
  `licenses/InternalBeyond-PolyForm-Noncommercial-1.0.0.txt`,官方文本
  <https://polyformproject.org/licenses/noncommercial/1.0.0>
- 视觉素材许可:CC BY-NC-SA 4.0 —— <https://creativecommons.org/licenses/by-nc-sa/4.0/>

本仓库的界面视觉移植自 IB。**这些部分只能用于非商业用途**;商业使用须事先取得 Sui 的书面授权。
本项目不是 IB 的官方版本,也未获 Sui 认可或背书;「Internal Beyond」「IB」的名称与标识归其作者所有。

### 取自 IB 的内容

| 本仓库中的位置 | 内容 | 适用许可 |
| --- | --- | --- |
| `public/assets/ib-wallpaper.jpg` | 壁纸,原样使用 | CC BY-NC-SA 4.0 |
| `public/styles.css` 的 `:root` 变量与文件末尾的「IB 视觉层」 | 配色、字号、字距、描边、高光、投影、圆角、图标工艺、黑胶播放器与 Space 名片的样式规则 | PolyForm NC 1.0.0(界面设计部分同时适用 CC BY-NC-SA 4.0) |
| `public/js/state.js` 的 `ICONS`(home / space / chat / group / memory / settings / gear / more / menu / back / plus / send) | 图标路径 | CC BY-NC-SA 4.0 |
| `public/js/space-view.js` 的 `SP_ICONS` 与页面结构 | Space 名片、发帖框、时间线、编辑页的版式 | PolyForm NC 1.0.0 / CC BY-NC-SA 4.0 |
| `public/js/home-view.js` 的 `homeGridMetrics()` | 桌面图标行的自适应尺寸算法(由 IB 的 `_dkOsFlow` 改写) | PolyForm NC 1.0.0 |
| `public/js/music.js` 的组件结构与图标 | 黑胶播放器的版式(播放逻辑为本仓库自行实现) | PolyForm NC 1.0.0 / CC BY-NC-SA 4.0 |

### 相对原版的修改(CC BY-NC-SA 要求注明)

- 材质:白色底层的不透明度由 0.4 改为 0.09(对方气泡 0.09、自己气泡 0.06、图标底座 0.15→0.06 渐变),
  并去掉所有磨砂模糊(`backdrop-filter`);描边、高光与投影保持原样。
- 黑胶播放器按首屏底部一行的高度重新排版(整体缩小,五个控制键保留)。
- 首屏、Space、聊天、记忆、设置各页的结构是本项目自己的;IB 的其他应用、Friends、Beyond、API、
  记忆系统和运行逻辑均未引入。
- 依 CC BY-NC-SA 4.0 的「相同方式共享」条款,上表中属于视觉素材的部分在本仓库内的改作同样以
  CC BY-NC-SA 4.0 提供。

## 字体

`public/fonts/` 下的 Cormorant Garamond 与 Raleway 为拉丁子集,SIL Open Font License 1.1,
版权行与许可全文见 `public/fonts/OFL.txt`。
