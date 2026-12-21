// 「更多」页:一块留白的功能盘。
//
// 需求原话里有一句是这一页的设计前提:「那个功能是给开源的人自己做的」。
// ⇒ **它不是一个塞满功能的抽屉。** 只把手头**真有**的挂上去,剩下的位子明摆着空在那儿,
//   并写清楚怎么填。摆一个点不动的假入口,比空着更糟。
//
// 雾蓝主题下它长得和首屏一样:四列磨砂方块,图标在上、中文名在下。
import { esc, escAttr } from './util.js';
import { state, ICONS } from './state.js';

// 功能位。**想加自己的功能,就在这个数组里加一行** —— 这一页只认这张表。
//
// ★ 只放**这一页独有**的去处。私聊/记忆库已经在首屏和底栏上了,
//   再在这儿摆一份是同一个地方两条路,盘子看着满、其实没多给用户任何东西。
//   ——「设置」是例外:首屏方块和底栏都有它,这里留一格只是让盘子不空得发慌。
// icon 取 state.js 里 ICONS 的键;没有对应图标时用「＋」兜底。
const SLOTS = [
  { key: 'settings', title: '设置', hint: '名字 · 头像 · 桥', icon: 'settings', action: 'tab', tab: 'settings' },
  { key: 'about',    title: '关于', hint: '版本 · 开源',       icon: 'about',    action: 'more-about' },
];

// 格数取「够摆下 SLOTS + 至少两个明摆的空位」,凑满整行(四列)。
function slotCount(n = SLOTS.length) {
  return Math.max(4, Math.ceil((n + 2) / 4) * 4);
}

function renderMore() {
  const s = state.settings || {};
  const total = slotCount();
  const cells = Array.from({ length: total }, (_, i) => {
    const slot = SLOTS[i];
    if (!slot) {
      // 空位。**不是 disabled 按钮**:disabled 的东西读屏会念出来又点不动,更迷惑。
      // 就是一段静态说明,写清楚这儿为什么空。
      return `<li><div class="tile tile-empty">
          <span class="tile-icon" aria-hidden="true">${ICONS.plus}</span>
          <span class="tile-label">空位</span>
        </div></li>`;
    }
    const attrs = slot.tab ? ` data-tab="${escAttr(slot.tab)}"` : '';
    const on = slot.key === 'about' && state.moreAbout ? ' on' : '';
    return `<li><button type="button" class="tile${on}" data-action="${escAttr(slot.action)}"${attrs}>
        <span class="tile-icon">${ICONS[slot.icon] || ICONS.plus}</span>
        <span class="tile-label">${esc(slot.title)}</span>
      </button></li>`;
  }).join('');

  return `
    <div class="more-view">
      <section class="glass-card more-card">
        <p class="meta-caps">Shortcuts</p>
        <ul class="tile-grid">${cells}</ul>
        <p class="more-note">空着的位子是留给你的：改 <code>public/js/more-view.js</code> 里的 <code>SLOTS</code>，加一行就多一格。</p>
      </section>
      ${state.moreAbout ? renderAbout(s) : ''}
    </div>`;
}

function renderAbout(s) {
  return `
    <section class="glass-card more-about" role="note">
      <p class="meta-caps">About</p>
      <h2 class="serif-title">${esc(s.appName || 'CC Companion')}</h2>
      ${state.appVersion ? `<p class="more-version">v${esc(state.appVersion)}</p>` : ''}
      <p>自己架的 AI 陪伴 App，数据都留在你自己的主机上。</p>
      <p class="more-sw">离线缓存：<code>${esc(state.swVersion || '查询中…')}</code></p>
    </section>`;
}

// 查「这台机器上**真的装着**的是哪一版离线缓存」。
//
// ★ 为什么不去读 /sw.js 里的版本号:那读到的是**服务器现在发的**那一版,
//   不是浏览器已经装上的那一版。两者在"发了新版但 install 还没跑完"的窗口里不一样,
//   而那个窗口恰恰就是要排查的东西 —— 拿服务器的版本去验客户端,等于问了个假问题。
//   caches.keys() 拿到的是**缓存桶的真名**,它就是装上的那一版。
// ★ 拿不到就如实说拿不到(浏览器不支持 / 没注册 SW),不填 "unknown" 冒充查过了。
async function loadSwVersion() {
  try {
    if (typeof caches === 'undefined') return '这个浏览器没有缓存 API';
    const keys = await caches.keys();
    const mine = keys.filter((k) => k.startsWith('cc-companion'));
    if (!mine.length) return keys.length ? `没有本 App 的桶（现有 ${keys.length} 个）` : '还没装上';
    return mine.join('、');
  } catch (err) {
    return `查不到（${err && err.name ? err.name : '未知错误'}）`;
  }
}

export { renderMore, SLOTS, slotCount, loadSwVersion };
