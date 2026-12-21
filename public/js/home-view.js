// 首屏(雾蓝主题):日期 + 大时钟,下面一排功能方块,再往下两张小卡 ——
// 「一起多少天」和「最近的记忆」。
//
// ★ 这一页只读 state,不碰 DOM。时钟每秒走一格靠 tickHomeClock():
//   壳(app.js)开一个定时器调它,它只改两段文字,不触发整页重绘 ——
//   整页 render() 会重建输入框、打断滚动,为了一个秒针不值得。
// ★ 两张小卡用的都是**已有的真数据**(companion_since / memories),
//   没有就如实说没有,不摆样子货。
import { esc, escAttr, daysTogether, monogram, pad2, formatDateTime } from './util.js';
import { state, ICONS, protectedAssetUrl } from './state.js';

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

// 首屏方块。★ 想在首屏加一个入口,在这里加一行 —— 四列网格会自己换行。
const TILES = [
  { tab: 'chat',     label: '私聊',   icon: 'chat' },
  { tab: 'memory',   label: '记忆库', icon: 'memory' },
  { tab: 'settings', label: '设置',   icon: 'settings' },
  { tab: 'more',     label: '更多',   icon: 'more' },
];

function homeDateLabel(d = new Date()) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} / ${WEEKDAYS[d.getDay()]}`;
}

function clockText(d = new Date()) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 白天 6–18 点给「云后的太阳」,其余给月牙。顶栏右侧那枚小图用的也是它。
function isDaytime(d = new Date()) {
  const h = d.getHours();
  return h >= 6 && h < 18;
}

// 壳每秒调一次。只在文字真的变了时才写 DOM,省得每秒触发一次排版。
function tickHomeClock(root = globalThis.document) {
  if (!root) return;
  const now = new Date();
  const clock = root.querySelector('[data-home-clock]');
  if (clock && clock.textContent !== clockText(now)) clock.textContent = clockText(now);
  const date = root.querySelector('[data-home-date]');
  if (date && date.textContent !== homeDateLabel(now)) date.textContent = homeDateLabel(now);
}

function monoBadge(name, avatar, cls) {
  // 有头像就用头像;没有就是衬线首字母圆片(参考图里的「S」「IB」)。
  // 图挂了(比如口令过期 401)就摘掉 img,露出底下的首字母 —— 不留碎图标。
  const letter = esc(monogram(name));
  if (!avatar) return `<span class="mono ${cls}">${letter}</span>`;
  return `<span class="mono ${cls} has-img">${letter}<img src="${escAttr(protectedAssetUrl(avatar))}" alt="" onerror="this.remove();this.parentNode&&this.parentNode.classList.remove('has-img')"></span>`;
}

function renderCompanionCard(s) {
  const days = daysTogether(s.companion_since);
  const user = s.userName && s.userName !== '你' ? s.userName : '你';
  const ai = s.assistantName || 'AI';
  return `
    <section class="glass-card companion-card" aria-label="陪伴">
      <div class="cc-pair">
        ${monoBadge(user, s.user_avatar, 'mono-user')}
        <span class="cc-link" aria-hidden="true"><i></i>${ICONS.heart}<i></i></span>
        ${monoBadge(ai, s.assistant_avatar, 'mono-ai')}
      </div>
      <div class="cc-names"><span>${esc(user)}</span><em>&amp;</em><span>${esc(ai)}</span></div>
      <div class="meta-caps">Together for</div>
      ${days
        ? `<div class="cc-days"><b>${days}</b><i>${days === 1 ? 'Day' : 'Days'}</i></div>`
        : `<div class="cc-days cc-days-empty"><span class="cc-dash" aria-hidden="true"></span><i>Days</i></div>
           <button type="button" class="cc-norecord" data-action="tab" data-tab="settings">No record yet</button>`}
    </section>`;
}

function renderRecentCard() {
  const now = new Date();
  const all = Array.isArray(state.memories) ? state.memories : [];
  // 最近三条,按写入时间倒序。置顶的不插队 —— 这张卡回答的是「最近记了什么」。
  const recent = [...all]
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 3);
  return `
    <section class="glass-card recent-card" aria-label="最近的记忆">
      <header class="rc-head">
        <span class="rc-date"><b>${now.getDate()}</b><small>${MONTHS[now.getMonth()].slice(0, 3)}</small></span>
        <span class="rc-title"><strong>Memories</strong><small>${esc(WEEKDAYS[now.getDay()].charAt(0) + WEEKDAYS[now.getDay()].slice(1).toLowerCase())} · ${now.getFullYear()}</small></span>
        <button type="button" class="round-btn" data-action="tab" data-tab="memory" aria-label="打开记忆库">${ICONS.more}</button>
      </header>
      ${recent.length
        ? `<ul class="rc-list">${recent.map((m) => `
          <li><button type="button" data-action="open-memory-reader" data-id="${escAttr(String(m.id))}">
            <i class="gold-dot" aria-hidden="true"></i>
            <span class="rc-item"><b>${esc(m.title || String(m.content || '').slice(0, 24) || '无题')}</b><small>${esc(formatDateTime(m.updated_at || m.created_at))}</small></span>
          </button></li>`).join('')}</ul>`
        : '<p class="rc-empty">还没有记忆 —— 聊着聊着就会有了。</p>'}
    </section>`;
}

function renderHome() {
  const s = state.settings || {};
  const now = new Date();
  return `
    <div class="home-view">
      <header class="home-clock-block">
        <p class="meta-caps home-date" data-home-date>${esc(homeDateLabel(now))}</p>
        <p class="home-clock" data-home-clock>${clockText(now)}</p>
      </header>
      <ul class="tile-grid" aria-label="功能">
        ${TILES.map((t) => `
          <li><button type="button" class="tile" data-action="tab" data-tab="${t.tab}">
            <span class="tile-icon">${ICONS[t.icon] || ''}</span>
            <span class="tile-label">${esc(t.label)}</span>
          </button></li>`).join('')}
      </ul>
      ${renderCompanionCard(s)}
      ${renderRecentCard()}
    </div>`;
}

export { renderHome, tickHomeClock, homeDateLabel, clockText, isDaytime, TILES };
