// 全局可变状态 + 常量 + 图标。所有视图模块都从这里拿 state。
// ★ 这是「碰 state 的那些函数」的落脚点:第一刀我把两个碰 state 的函数
//   当纯工具搬进 util.js,整站掉回登录页。有了这个模块,以后碰 state 的
//   东西 import 它就行,不用被迫留在 app.js。
// state 是**同一个对象引用**被所有模块共享 —— 谁改都生效,和拆分前的行为一致。

const CONSOLE_COMMANDS = [
  ['/forge', 'Forge'],
  ['/quota', 'Quota'],
  ['/list', 'List'],
  ['/switch ', 'Switch'],
  ['/current', 'Current'],
  ['/name ', 'Name'],
];

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const SMALL_IMAGE_BYTES = 280 * 1024;

const IMAGE_MAX_EDGE = 1440;

const IMAGE_QUALITY = 0.8;

const BOOTSTRAP_CACHE_KEY = 'cc_companion_bootstrap_snapshot_v1';

const DRAFT_KEY_PREFIX = 'cc_draft_';

const TEMP_ID_PREFIX = 'temp-';

// 线稿图标(24 格、1.5 描边、圆头圆角)。全站一套:底栏、首屏方块、菜单都从这里拿,
// 粗细和端点一致,换主题色只需要改 currentColor。
// 底栏、首屏 App、菜单和返回这几枚的路径取自 InternalBeyond-Mobile(见 THIRD-PARTY-NOTICES.md)。
const svg = (body, sw = 1.5) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICONS = {
  home:    svg('<rect x="4" y="4" width="7" height="7" rx="2.6"/><rect x="13" y="4" width="7" height="7" rx="2.6"/><rect x="4" y="13" width="7" height="7" rx="2.6"/><rect x="13" y="13" width="7" height="7" rx="2.6"/>'),
  chat:    svg('<path d="M12 3.9a7.7 7.7 0 0 1 7.7 7.7 7.7 7.7 0 0 1-7.7 7.7c-1.1 0-2.2-.2-3.1-.7L5 20.2l.8-3.7A7.7 7.7 0 0 1 4.3 11.6 7.7 7.7 0 0 1 12 3.9z"/><circle cx="8.7" cy="11.6" r=".45" stroke-width="1"/><circle cx="12" cy="11.6" r=".45" stroke-width="1"/><circle cx="15.3" cy="11.6" r=".45" stroke-width="1"/>'),
  group:   svg('<circle cx="9" cy="8.4" r="3.5"/><path d="M3.6 19.6a5.4 5.4 0 0 1 10.8 0"/><path d="M15.4 5.7a3.5 3.5 0 0 1 0 5.4"/><path d="M16.6 14.4a5.4 5.4 0 0 1 3.6 5.2"/>'),
  console: svg('<rect x="3.6" y="5" width="16.8" height="14" rx="3"/><path d="m7.4 9.8 2.6 2.2-2.6 2.2M12.6 14.6h4"/>'),
  memory:  svg('<g transform="rotate(30 12 12)"><path d="M10 4h4"/><path d="M10.6 4v2.6L8.3 9.9a3.4 3.4 0 0 0-.55 1.86v6.49c0 1 .8 1.75 1.75 1.75h5c.95 0 1.75-.76 1.75-1.75v-6.49c0-.66-.19-1.31-.55-1.86L13.4 6.6V4"/><path d="M12 12.2l.62 1.38 1.5.16-1.12 1 .32 1.47L12 15.45l-1.32.76.32-1.47-1.12-1 1.5-.16z"/></g>'),
  // Space:底栏那一格(一个人的半身像)。
  space:   svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
  // 底栏的「设置」用齿轮;首屏 App 的「设置」用上面那枚小太阳(和参考的桌面一致)。
  gear:    svg('<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>'),
  settings:svg('<circle cx="12" cy="12" r="3.1"/><path d="M12 3.6v2.2M12 18.2v2.2M3.6 12h2.2M18.2 12h2.2M6.1 6.1l1.55 1.55M16.35 16.35l1.55 1.55M17.9 6.1l-1.55 1.55M7.65 16.35L6.1 17.9"/>'),
  more:    svg('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><path d="M17 14v6M14 17h6"/>'),
  about:   svg('<circle cx="12" cy="12" r="8.2"/><path d="M12 11v5.2"/><path d="M12 7.9h.01" stroke-width="2.1"/>'),
  menu:    svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  back:    svg('<path d="M15 5l-7 7 7 7"/>'),
  // 顶栏右侧的时辰小图:白天「云后的太阳」,夜里「月牙」。只是装饰,不是按钮。
  day:     svg('<path d="M8.2 3.6v1.2M3.6 8.2h1.2M5 5l.85.85M11.4 5l-.85.85"/><path d="M5.6 10.6a3.1 3.1 0 1 1 5.6-2.8"/><path d="M9.4 19.6h8.2a3.4 3.4 0 0 0 .3-6.8 4.9 4.9 0 0 0-9.4 1.3 2.8 2.8 0 0 0 .9 5.5Z"/>'),
  night:   svg('<path d="M15.6 4.6a7.4 7.4 0 1 0 3.8 11.2 6 6 0 0 1-3.8-11.2Z"/><path d="M18.6 4.2v2.2M17.5 5.3h2.2" stroke-width="1.3"/>'),
  heart:   svg('<path d="M12 18.6s-6.6-4-6.6-8.8a3.6 3.6 0 0 1 6.6-2 3.6 3.6 0 0 1 6.6 2c0 4.8-6.6 8.8-6.6 8.8Z"/>', 1.3),
  plus:    svg('<path d="M12 5v14M5 12h14"/>', 1.6),
  send:    svg('<path d="M20.5 3.5L3.5 10.3l6.8 3.4 3.4 6.8z"/><path d="M20.5 3.5L10.3 13.7"/>', 1.6),
  sticker: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="6.7"/><circle class="sk-eye" cx="7.7" cy="8.5" r=".9" fill="currentColor" stroke="none"/><circle class="sk-eye sk-eye2" cx="12.3" cy="8.5" r=".9" fill="currentColor" stroke="none"/><path class="sk-mouth" d="M7.4 11.9c.7.9 1.6 1.4 2.6 1.4s1.9-.5 2.6-1.4"/></svg>',
};

// UI 档位偏好(localStorage)。读失败(隐私模式/配额满)按默认走,不挡启动。
function uiPref(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}

const state = {
  // 落地页。老用户下一次打开也会先看到它 —— 它是入口不是新功能,四个星直达原来的地方。
  tab: 'home',
  settings: null,
  // Filled by /api/bootstrap. The server owns the legal theme names; keeping
  // this empty until bootstrap avoids another browser-side whitelist.
  themes: [],
  chat: [],
  group: [],
  events: [],
  memories: [],
  session: null,
  // 「更多」页那颗「关于」是否展开。★ 只活在内存里,不入库:
  // 它是一次浏览的临时状态,存下来只会让下次进页面莫名其妙已经开着。
  moreAbout: false,
  // Space(个人主页 + 动态)。space 由 /api/space 送来;其余都是这一次浏览的临时状态。
  space: null,
  spaceLoaded: false,
  spaceDraft: { text: '', images: [] },   // 还没发出去的动态
  spaceEditing: false,                    // 编辑页开着没有
  spaceForm: null,                        // 编辑页里还没保存的字
  spaceMenu: null,                        // 哪条动态的「⋮」菜单开着
  spaceBusy: false,
  spaceStatus: '',
  // 顶栏左侧「菜单」展开的那张小卡。只活在内存里,任何一次导航都会把它收起。
  navMenuOpen: false,
  // 版本号由 /api/bootstrap 送来(服务端从 package.json 现读)。
  // ★ 默认空串:拿不到就**不显示版本那一行**,不摆一个写死的数字冒充。
  appVersion: '',
  // 这台机器上真正装着的离线缓存桶名(= Service Worker 版本)。
  // ★ 空串 = 还没查过,不是"没有"。展开「关于」时才去问一次。
  swVersion: '',
  // 桥的档位/用量快照。available:false = 这个部署没有桥,控制台不摆那块面板。
  bridge: { available: false },
  // 控制台档位。★ 这是**使用姿势**不是会话数据,落 localStorage:不落的话刷新必回
  // 工作流档,对住在终端档里的人等于「终端每次刷新就消失」(2026-08-13 原话)。
  consoleView: uiPref('cc_console_view', 'flow') === 'term' ? 'term' : 'flow',   // 'flow' 工作流卡片 | 'term' 终端
  // 真 console 的 live tail。★ **只活在内存里** —— 不落库、不进 localStorage、
  // 刷新即空。这是这条通道的验收项:用户的库不因为它多写一个字节。
  rawTail: [],                // 环形:只留最近 N 行
  // 原始流的显示档。默认**格式化** —— 实测 16 行里 8 行是 thinking_tokens(每涨一个
  // token 报一次),原样滚出来一半屏幕是废话。但原始档必须留着:格式化解错了的时候,
  // 唯一能自证的就是那行没被动过的 JSON。档位偏好和 consoleView 一样落 localStorage。
  rawFmt: uiPref('cc_raw_fmt', '1') !== '0',
  // 从原始流里顺出来的两个数(花费、额度重置)。桥的状态接口报不出它们,
  // 但 stream-json 的 result / rate_limit_event 行里本来就有。★ 和 rawTail 一样只在内存里。
  streamMeta: {},

  quota: { loading: false, data: null, error: '', fetched_at: '' },
  pending: { chat: [], group: [] },
  // Ephemeral assistant reply assembled from SSE deltas. Never cached or
  // persisted; the final ordinary message event replaces it after commit.
  streaming: { chat: null, group: null },
  composerParts: { chat: [], group: [] },
  replyTo: { chat: null, group: null },
  showFavorites: { chat: false, group: false },
  chatSearchOpen: { chat: false, group: false },
  chatSearch: { chat: '', group: '' },
  chatSearchMode: { chat: 'all', group: 'all' },
  searchPool: { chat: null, group: null },
  openMsgActions: null,   // 反馈#4:每条底下 5 个按钮太重 → 收进 ⋮,这里记展开的那条 id
  topbarMenuOpen: false,  // 反馈#1:顶栏挤成一坨 → 复制全部/清空 收进 ⋯
  renamingFile: null,     // 反馈#12:附件草稿只有「删除」没「编辑」→ {scope,index} 表示正在改名的那个
  openEvents: {},         // 日志页展开的条目 id→true(可同时展开多条,跟消息气泡的单开不同)
  memoryTab: 'home',
  documents: [],
  docContent: {},
  docOpen: {},
  docWriterOpen: false,
  configFiles: [],
  configFileEditing: null,
  configFileEditMode: false,
  configFileStatus: '',
  stickerOpen: { chat: false, group: false },
  attachMenuOpen: { chat: false, group: false },
  stickers: [],
  uploading: { chat: '', group: '' },
  memoryQuery: '',
  memoryEditing: null,
  memoryWriterOpen: false,
  memoryOpen: {},
  memoryReading: null,
  memoryView: 'cards',
  memoryTagFilter: '',
  memoryToolsOpen: false,
  stickToBottom: { chat: true, group: true, console: true, 'console-term': true },
  scrollTop: { chat: 0, group: 0, console: 0, 'console-term': 0 },
  busy: false,
  token: localStorage.getItem('cc_companion_token') || '',
  error: '',
  offline: false,
  streamStatus: 'idle',
};

// 读 state.settings 拿默认作者名 —— 它碰 state,所以不能放 util;
// 壳和记忆页都要用,放在 state 这层两边都够得着。
function memoryAuthor(memory) {
  return String(memory && memory.author || state.settings.assistantName || 'AI').trim();
}

// /uploads/ 在服务端也走鉴权(server.js 对 /api/ 和 /uploads/ 一并把门),裸 src 会 401。
// 它碰 state.token,所以住 state 这层。8/14 她报「上传头像有问题」——上传全程成功,
// 是头像三处渲染(聊天/设置/首页)在裸拼 src:开了口令的真机上图挂 401 → onerror
// 摘图退回首字母,看起来就是"传了没生效"。附件和贴纸一直包着走,头像漏了;
// 测试实例不开鉴权,所以这个洞在测试里永远不现形 —— 只有她的真机会炸。
function protectedAssetUrl(url) {
  const value = String(url || '');
  if (!state.token || !value.startsWith('/uploads/')) return value;
  const separator = value.includes('?') ? '&' : '?';
  return `${value}${separator}token=${encodeURIComponent(state.token)}`;
}

export {
  memoryAuthor,
  protectedAssetUrl,
  CONSOLE_COMMANDS,
  MAX_ATTACHMENT_BYTES,
  SMALL_IMAGE_BYTES,
  IMAGE_MAX_EDGE,
  IMAGE_QUALITY,
  BOOTSTRAP_CACHE_KEY,
  DRAFT_KEY_PREFIX,
  TEMP_ID_PREFIX,
  ICONS,
  state,
};
